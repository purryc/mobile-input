import type {SceneEdit} from "../../../../packages/core/poster-scene";
import {
  featureRows,
  featureTrack,
  targetLabel,
  type Poster,
  type PosterTarget,
  type PosterSubject,
  type Track,
} from "../../../../packages/core/workbuddy-poster";
import {
  currentColor,
  defaultSize,
  originalSubtitle,
  paletteDefinition,
  posterColors,
  styleOf,
  type Property,
} from "../../../../packages/core/poster-adjustments";
import {
  isPrinted,
  printedObjects,
} from "../../../../packages/core/poster-print";

export type StepProperty = Property | "product" | "icon";
export type EditStep = {
  scene?:SceneEdit;
  id: string;
  target: PosterTarget;
  property: StepProperty;
  value: string;
  prompt: string;
  at: number;
  applied: boolean;
  affected: PosterTarget[];
  thumbnail?: string;
};
export const propertyNames: Record<StepProperty, string> = {
  color: "颜色",
  fill: "填色",
  stroke: "描边",
  size: "字号",
  font: "字体",
  palette: "配色",
  text: "文案",
  icon: "图标",
  product: "产品图",
};
export function englishTarget(target: PosterTarget) {
  const names: Record<PosterTarget, string> = {
    title: "Headline",
    subtitle: "Subtitle",
    product: "Product image",
    background: "Background",
    caption1: "Feature 1",
    caption2: "Feature 2",
    caption3: "Feature 3",
    icon1: "Icon 1",
    icon2: "Icon 2",
    icon3: "Icon 3",
    launch: "Launch label",
    brand: "Product name",
    tag1: "Tag 1",
    tag2: "Tag 2",
    tag3: "Tag 3",
    footer: "Footer",
    mark: "Watermark",
  };
  return names[target];
}
export function stepLabel(s: EditStep, en = false) {
  if(s.scene){
    if(s.scene.kind==="layout")return en?"Poster layout":"海报布局";
    if(s.scene.kind==="add")return en?"Added object":"新增对象";
    return en?"Delete object":"删除对象";
  }
  if (en) {
    if (s.property === "palette") return "Poster palette";
    const prop = {
      color: "color",
      fill: "fill",
      stroke: "stroke",
      size: "font size",
      font: "font",
      text: "",
      product: "",
      icon: "",
    }[s.property];
    return [englishTarget(s.target), prop].filter(Boolean).join(" ");
  }
  if (
    s.property === "product" ||
    s.property === "icon" ||
    s.property === "text"
  )
    return targetLabel(s.target);
  return s.property === "palette"
    ? "海报配色"
    : targetLabel(s.target) + propertyNames[s.property];
}
export function swatch(prop: StepProperty) {
  return prop === "color" || prop === "fill" || prop === "stroke";
}
export function displayValue(s: EditStep, en = false) {
  if (en && swatch(s.property)) return s.value;
  if (en && s.property === "product") return "Replacement image";
  if (en && s.property === "palette")
    return (
      paletteDefinition.options.find((o) => o.id === s.value)?.en ?? s.value
    );
  if (swatch(s.property))
    return (
      Object.keys(posterColors).find(
        (k) => posterColors[k].toLowerCase() === s.value.toLowerCase(),
      ) ?? s.value
    );
  if (s.property === "size") return s.value + " px";
  if (s.property === "palette")
    return (
      paletteDefinition.options.find((o) => o.id === s.value)?.zh ?? s.value
    );
  return s.value;
}
// Revisions already own the persistent before/after data. Project them into one timeline without duplicating image bytes.
export function posterSteps(p: Poster) {
  const steps: EditStep[] = [];
  function trackSteps(
    target: PosterTarget,
    property: StepProperty,
    track: Track<string> | Track<PosterSubject | null>,
  ) {
    track.entries.forEach((entry, i) => {
      if (!i || !entry.value) return;
      steps.push({
        id: entry.id ?? target + "-" + i + "-" + entry.at,
        target,
        property,
        value: typeof entry.value === "string" ? entry.value : "替换图",
        thumbnail:
          typeof entry.value === "object" ? entry.value.png : undefined,
        at: entry.at,
        prompt: entry.prompt,
        applied: i <= track.index,
        affected: [target],
      });
    });
  }
  trackSteps("title", "text", p.title);
  trackSteps("product", "product", p.product);
  for (const row of featureRows) {
    trackSteps(row.caption, "text", featureTrack(p, row.caption));
    trackSteps(row.icon, "icon", featureTrack(p, row.icon));
  }
  for (const a of p.adjustments ?? []) {
    const value =
      a.value ??
      (a.property === "palette"
        ? paletteDefinition.options.find(
            (o) => o.swatches?.[0] === a.changes.title?.color,
          )?.id
        : a.changes[a.target]?.[a.property]);
    if (value === undefined) continue;
    steps.push({
      id: a.id,
      target: a.target,
      property: a.property,
      value: String(value),
      prompt: a.prompt,
      at: a.at,
      applied: a.enabled,
      affected: Object.keys(a.changes) as PosterTarget[],
    });
  }
  for(const e of p.scene??[]){
    const target=e.target.startsWith("extra-")?"background":e.target as PosterTarget;
    steps.push({id:e.id,scene:e,target,property:e.kind==="add"?"product":"text",value:e.kind==="layout"?"重排布局":e.kind==="add"?"生成图像":e.target.startsWith("extra-")?"新增对象":targetLabel(target),
      prompt:e.prompt,at:e.at,applied:e.enabled,affected:e.kind==="layout"?Object.keys(e.boxes) as PosterTarget[]:[target],thumbnail:e.kind==="add"?e.subject.png:undefined});
  }
  return steps.sort((a, b) => a.at - b.at);
}
// Pick the most recent applied color channel even if a later edit changed the copy.
export function hoverAction(steps: EditStep[], target?: string): EditStep | undefined {
  if (!target) return;
  const matching = steps.filter(step => step.applied && (step.scene?.target ?? step.target) === target);
  const color = steps.filter(step => step.applied && (
    (step.target === target && swatch(step.property)) ||
    (step.property === "palette" && step.affected.some(id => id === target))
  )).at(-1);
  if (color?.property === "palette")
    return {...color, target:target as PosterTarget, property:"color"};
  return color ?? matching.at(-1);
}

export function currentStepValue(
  p: Poster,
  s: Pick<EditStep, "target" | "property">,
): string {
  const { target, property } = s,
    style = styleOf(p, target);
  if (property === "product")
    return p.product.entries[p.product.index].value?.png ?? "";
  if (property === "palette")
    return (
      posterSteps(p)
        .filter((a) => a.applied && a.property === "palette")
        .at(-1)?.value ?? ""
    );
  if (property === "font") return style.font ?? "";
  if (property === "size") return String(style.size ?? defaultSize(target, p));
  if (property === "color") return currentColor(p, target);
  if (property === "fill" || property === "stroke")
    return style[property] ?? "#FFFFFF";
  if (target === "title") return p.title.entries[p.title.index].value;
  if (isPrinted(target)) return style.text ?? printedObjects[target].text;
  if (target === "subtitle") return style.text ?? originalSubtitle;
  if (target === "background" || target === "product") return "";
  const track = featureTrack(p, target);
  return track.entries[track.index].value;
}
