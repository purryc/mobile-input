import { parameterPresets, type ParameterKind } from "@mobile-input/controls/parameter-presets";
import { resizeParameter, snapParameter, wrapAngle, type SizeValue } from "@mobile-input/controls/parameter-math";
import type { SlideObject, SlideValue } from "./live-deck";

export type ParameterValue = number | SizeValue;
export const isParameter = (kind: string): kind is ParameterKind => Object.hasOwn(parameterPresets, kind);
export const parameterName = (kind: ParameterKind) => parameterPresets[kind].zh;
export function parametersFor(object: SlideObject): ParameterKind[] {
  if (object.id === "notes") return [];
  if (object.type === "background") return ["opacity"];
  if (object.component === "input" || object.component === "button") return ["font-size","spacing","opacity","angle","size","corner-radius","stroke-width"];
  if (object.type === "text") return ["font-size", "spacing", "opacity", "angle", "size"];
  if (object.role === "flow" && object.entries[object.index].value.flowNodes)
    return ["stroke-width", "opacity", "angle", "size"];
  return ["size", "corner-radius", "opacity", "angle", "stroke-width"];
}

export function currentParameter(object: SlideObject, kind: ParameterKind, v = object.entries[object.index].value): ParameterValue {
  const {width, height} = v.box;
  if (kind === "size") return {width: Math.round(width), height: Math.round(height), locked: v.sizeLocked ?? true};
  if (v[kind] !== undefined) return v[kind];
  switch (kind) {
    case "font-size": return object.size;
    case "opacity": return 100;
    case "angle": return 0;
    case "spacing": return object.style?.tracking ?? 0;
    case "corner-radius": return object.type === "icon" ? Math.round(Math.min(width,height)*.2) : 0;
    case "stroke-width": return object.type === "icon" ? 1.5 : v.flowNodes ? 3.5 : 0;
  }
}
export function parameterLabel(kind: ParameterKind, value: ParameterValue) {
  return typeof value === "number" ? value + parameterPresets[kind].unit : value.width + "×" + value.height;
}

// Sizes are in slide coordinates. Keep the old origin unless a larger box would run off the slide.
export function parameterPatch(object: SlideObject, kind: ParameterKind, value: ParameterValue): Partial<SlideValue> {
  if (JSON.stringify(currentParameter(object,kind)) === JSON.stringify(value)) return {};
  if (typeof value === "number") return {[kind]: value};
  const {box} = object.entries[object.index].value;
  const canvasWidth=object.canvasWidth??1280;
  const scale = Math.min(1,canvasWidth/value.width,720/value.height);
  const width = Math.max(1,Math.round(value.width*scale)), height = Math.max(1,Math.round(value.height*scale));
  return {sizeLocked:value.locked, box:{width, height, x:Math.min(box.x,canvasWidth-width), y:Math.min(box.y,720-height)}};
}

const patterns: [ParameterKind,RegExp][] = [
  ["opacity", /不?透明度|半透明|透明(?=\s*(?:一?点|一?些|一?丢丢|些许|$))|(?<!颜色|色彩|色调)(?:淡|透)(?=一?点|一?些)|opacity|transparen(?:t|cy)/i],
  ["corner-radius", /圆角(?:半径)?|(?:边角|四角|角|边缘)?圆(?:润)?(?:一?点|一?些)|corner[ -]?radius/i],
  ["angle", /旋转(?:角度)?|角度|(?:向左|向右|顺时针|逆时针)转|angle|rotate/i],
  ["font-size", /字号|字体大小|文字大小|(?:文字|字体|字)(?=(?:再|稍微|变|调|放|缩)*[大小]一?点)|font[ -]?size/i],
  ["spacing", /字间距|字(?:符|与字|和字)?(?:之间)?(?:太挤|挤在一起|贴得太紧|靠得太近|离得太远|分开一?点)|字符间距|字距|文字间距|间距|(?:letter[ -]?)?spacing/i],
  ["stroke-width", /(?:描边|边框|线条|轮廓)(?:宽度?|(?:再|稍微|调|变|加)*[粗细])|线宽|粗细|stroke[ -]?width/i],
  ["size", /(?<!展开|半折)尺寸|大小|宽高|宽度|高度|[宽高](?=改|调|设|为|\d)|\b(?:width|height|size)\b/i],
];
export function readParameter(operation: string) {
  for (const [kind, pattern] of patterns) {
    const match = pattern.exec(operation);
    if (!match) continue;
    const prefix = operation.slice(0,match.index);
    // Keep component ordinals, but never interpret a size as the component number.
    const scope = prefix.replace(/(?:向左|向右|逆时针|顺时针|调整|调节|设置|修改|打开|改变|稍微|有点|再|更|改|调|变|的|\s)+$/u,"");
    return {kind, scope, argument:operation.slice(match.index)};
  }
}

function numeric(text: string) {
  if (/^\d/.test(text)) return Number(text);
  let sum = 0, digit = 0;
  for (const c of text) {
    const unit = c === "千" ? 1000 : c === "百" ? 100 : c === "十" ? 10 : 0;
    if (unit) { sum += (digit || 1)*unit; digit = 0; }
    else digit = "零一二三四五六七八九".indexOf(c === "两" ? "二" : c);
  }
  return sum + digit;
}
export function spokenParameter(object: SlideObject, kind: ParameterKind, argument: string, raw: string): ParameterValue | undefined {
  const text = argument.replace(/百分之/g, "").replace(/一下|一点(?:点)?(?![零一二三四五六七八九\d])|一些|一丢丢|一起/g, "")
    .replace(/([零一二两三四五六七八九十百千\d]+)点([零一二三四五六七八九\d])/g,
      (_,whole,fraction) => numeric(whole)+"."+numeric(fraction));
  const numbers = [...text.matchAll(/\d+(?:\.\d+)?|[零一二两三四五六七八九十百千]+/g)].map(m=>numeric(m[0]));
  if (kind === "font-size" && !numbers.length && /[大小]一?点/.test(argument))
    return spokenParameter(object, kind, "2", /小一?点/.test(argument) ? "调小" : "调大");
  if (!numbers.length) return kind === "opacity" && /半透明/.test(argument) ? 50 : undefined;
  const current = currentParameter(object,kind);
  const preset = parameterPresets[kind];
  if (typeof current !== "number") {
    const heightFirst = /^(?:尺寸|大小)?(?:改成|设为)?(?:高|height)/i.test(text);
    const [a,b] = numbers.map(n=>snapParameter(n,1,1280,1));
    if (b !== undefined) return {width:heightFirst?b:a, height:heightFirst?a:b, locked:false};
    return resizeParameter(current,heightFirst?"height":"width",a,current.width/current.height,
      {...parameterPresets.size,max:1280});
  }
  const n = numbers[0];
  if (kind === "angle") {
    const sign = /逆时针|向左|负|-\s*\d/.test(raw) ? -1 : 1;
    return wrapAngle((/旋转|向左转|向右转|rotate/i.test(raw) && !/到|为|成/.test(raw) ? current : 0) + sign*n);
  }
  const next = /增加|加大|增大|调大/.test(raw) ? current+n : /减少|减小|调小/.test(raw) ? current-n : n;
  return snapParameter(next, kind==="stroke-width" ? 0 : preset.min, preset.max, preset.step);
}
