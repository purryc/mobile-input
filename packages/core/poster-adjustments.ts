import { isPrinted, printedIds, printedObjects } from "./poster-print";
import { intentColors } from "./workbuddy-intents";
import { liveColors } from "./live-workbuddy";
import { controlDefinitions } from "./workbuddy-demo-controls";
import {
  branchPosterHistory,
  posterTargets,
  posterScreenshot,
  featureRows,
  type Poster,
  type PosterTarget,
} from "./workbuddy-poster";

export const posterColors = { ...intentColors, ...liveColors };
const colorNames = Object.keys(posterColors).sort(
  (a, b) => b.length - a.length,
);
export type Property =
  "color" | "size" | "font" | "palette" | "text" | "fill" | "stroke";
type Props = {
  image?: string;
  fill?: string;
  stroke?: string;
  color?: string;
  size?: number;
  font?: string;
  text?: string;
};
type Changes = Partial<Record<PosterTarget, Props>>;
export interface Adjustment {
  value?: string | number;
  id: string;
  target: PosterTarget;
  property: Property;
  prompt: string;
  at: number;
  enabled: boolean;
  changes: Changes;
}
export interface Refinement {
  id: string;
  target: PosterTarget;
  property: Property;
  prompt: string;
}
export const paletteDefinition = controlDefinitions.find(
  (d) => d.kind === "palette",
)!;
const captions = featureRows.map((r) => r.caption);
export const textTargets: PosterTarget[] = [
  "title",
  "subtitle",
  ...captions,
  ...printedIds,
];
export const originalSubtitle = "18英寸巨幕 折起来只有A4纸大小";
export function styleOf(p: Poster, target: PosterTarget): Props {
  return Object.assign(
    {},
    ...(p.adjustments ?? [])
      .filter((a) => a.enabled)
      .map((a) => a.changes[target]),
  );
}
export function defaultSize(target: PosterTarget, p?: Poster) {
  if (isPrinted(target)) return printedObjects[target].size;
  if (target === "title") {
    const title = p?.title.entries[p.title.index].value;
    if (title && !title.includes("\n")) {
      const comma = title.search(/[，,：:]/);
      const length = Array.from(title).length;
      const longest =
        comma > 0
          ? Math.max(comma + 1, length - comma - 1)
          : length > 6
            ? Math.ceil(length / 2)
            : length;
      return Math.min(80, 430 / Math.max(1, longest));
    }
    return 80;
  }
  return target === "subtitle" ? 26 : 18;
}
function defaultFeatureInk(background?: string) {
  const channels = background?.match(/[0-9a-f]{2}/gi)?.map(value => parseInt(value, 16));
  if (!channels) return "#FFF8EF";
  const [r, g, b] = channels;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 162 ? "#34323B" : "#FFF8EF";
}
export function currentColor(p: Poster, target: PosterTarget) {
  return (
    styleOf(p, target).color ??
    (target === "title"
      ? "#3D3536"
      : target === "background"
        ? "#F5E7E3"
        : target.startsWith("icon")
          ? defaultFeatureInk(styleOf(p, "background").color)
          : "#493E38")
  );
}
export function applyAdjustment(
  p: Poster,
  s: Refinement,
  value: string | number,
  image?: string,
): Poster {
  let changes: Changes;
  if (s.property === "palette") {
    const colors = paletteDefinition.options.find(
      (o) => o.id === value,
    )?.swatches;
    if (!colors) return p;
    const [accent, secondary, bg, text] = colors;
    changes = {
      background: { color: bg },
      title: { color: accent },
      subtitle: { color: text },
    };
    for (const r of featureRows) {
      changes[r.icon] = { color: secondary };
      changes[r.caption] = { color: text };
    }
  } else {
    changes = { [s.target]: { [s.property]: value } };
  }
  if (image && changes.background) changes.background.image = image;
  const entries = p.adjustments ?? [];
  const existing = entries.find((a) => a.id === s.id);
  if (existing && JSON.stringify(existing.changes) === JSON.stringify(changes))
    return p;
  const adjustment: Adjustment = {
    ...s,
    value,
    changes,
    at: existing?.at ?? Date.now(),
    enabled: true,
  };
  return {
    ...branchPosterHistory(p,s.target),
    adjustments: existing
      ? entries.map((a) => (a.id === s.id ? adjustment : a))
      : [
          ...entries.filter((a) => a.target !== s.target || a.enabled),
          adjustment,
        ],
    log: existing ? p.log : [...p.log, s.prompt],
  };
}
export function adjustmentForHistory(
  p: Poster,
  target: PosterTarget,
  redo: boolean,
  paletteOnly = false,
  colorOnly = false,
) {
  const edits = (p.adjustments ?? []).filter(
    (a) =>
      a.target === target &&
      (!paletteOnly || a.property === "palette") &&
      (!colorOnly || a.property === "color"),
  );
  return redo
    ? edits.find((a) => !a.enabled)
    : edits.filter((a) => a.enabled).at(-1);
}
export function toggleAdjustment(p: Poster, id: string, redo: boolean) {
  return {
    ...p,
    adjustments: p.adjustments?.map((a) =>
      a.id === id ? { ...a, enabled: redo } : a,
    ),
    log: [
      ...p.log,
      (redo ? "重做" : "撤销") +
        (p.adjustments?.find((a) => a.id === id)?.prompt ?? ""),
    ],
  };
}

export type Plan =
  | { kind: "legacy"; target?: PosterTarget }
  | { kind: "product"; target: "product"; capture: boolean }
  | { kind: "message"; message: string }
  | { kind: "choose"; targets: PosterTarget[] }
  | {
      kind: "style";
      target: PosterTarget;
      property: Property;
      value?: number | string;
      open: boolean;
    }
  | {
      kind: "history";
      target: PosterTarget;
      redo: boolean;
      paletteOnly: boolean;
      colorOnly?: boolean;
    }
  | { kind: "pick"; index: number };

const colorAliases: Record<string, string> = {
  red: "红色",
  blue: "蓝色",
  green: "绿色",
  black: "黑色",
  white: "白色",
  yellow: "黄色",
  purple: "紫色",
  gray: "灰色",
  orange: "橙色",
};
function blend(a: string, b: string, t: number) {
  const channels = [1, 3, 5].map((i) =>
    Math.round(
      parseInt(a.slice(i, i + 2), 16) * (1 - t) +
        parseInt(b.slice(i, i + 2), 16) * t,
    ),
  );
  return (
    "#" +
    channels
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}
export const fontFamilies: Record<string, string> = {
  微软雅黑: "Microsoft YaHei",
  宋体: "SimSun",
  黑体: "SimHei",
  楷体: "KaiTi",
  仿宋: "FangSong",
  Arial: "Arial",
  Calibri: "Calibri",
  "Times New Roman": "Times New Roman",
  Georgia: "Georgia",
  Consolas: "Consolas",
};
export function displayFont(font: string) {
  const fallback: Record<string, string> = {
    SimSun: "Songti SC",
    KaiTi: "Kaiti SC",
    FangSong: "STFangsong",
    SimHei: "Heiti SC",
    "Microsoft YaHei": "PingFang SC",
  };
  return (
    [font, fallback[font]]
      .filter(Boolean)
      .map((f) => '"' + f + '"')
      .join(",") + (font === "Consolas" ? ", monospace" : ", sans-serif")
  );
}
// Local deterministic adapter. No JEV service or network dependency.
export function interpret(
  p: Poster,
  raw: string,
  point?: PosterTarget,
  last?: PosterTarget,
  forced?: PosterTarget,
  lastProperty?: Property,
): Plan {
  const s = raw
    .trim()
    .replace(/‘/g, "『")
    .replace(/’/g, "』")
    .replace(/[。！!；;]+$/, "");
  const command = s.replace(/[『「“"][^』」”"]*[』」”"]/gu, "");
  const screenshot =
    posterScreenshot.test(command) &&
    !/(?:不用|无需|别|先不|暂不|不必)(?:再)?截/.test(command);
  const matches = posterTargets(s, p);
  const explicit =
    matches.length === 1
      ? matches[0]
      : point && matches.includes(point)
        ? point
        : undefined;
  const deictic =
    /这个|这里|这台|这行|这枚|这块|这个字|\bthis\b|\bhere\b/i.test(s);
  const target =
    forced ??
    explicit ??
    (deictic ? point : undefined) ??
    last ??
    point ??
    (screenshot ? "product" : undefined);
  if (!forced && matches.length > 1 && !explicit)
    return { kind: "choose", targets: matches };
  const palette = /配色|色系|palette/i.test(command);
  if (
    /^(?:撤销|撤回|回退|回到上一步|恢复上一步|重做|undo|redo|go back|回到上一个|回到上一次|恢复上一个)/i.test(
      s,
    )
  )
    return target || palette
      ? {
          kind: "history",
          target: palette ? "background" : target!,
          redo: /重做|redo/i.test(s),
          paletteOnly: palette,
          ...(target === "background" && !palette && /色|color/i.test(command)
            ? { colorOnly: true }
            : {}),
        }
      : { kind: "message", message: "要撤销哪一处修改？" };
  if (/不要|不改|保持原|保持不变|别改|不用改|leave .* unchanged/i.test(command))
    return { kind: "message", message: "已保留当前效果。" };
  const pick = s.match(
    /^(?:用|选|选择|采用)(?:第)([一二三四五六七八九1-9])(?:个|种|项|款|色)/,
  );
  if (pick)
    return {
      kind: "pick",
      index: /\d/.test(pick[1])
        ? Number(pick[1]) - 1
        : "一二三四五六七八九".indexOf(pick[1]),
    };
  const ordinal = s.match(
    /^(?:use|choose|select) (?:the )?(first|second|third|fourth|fifth)(?: (?:one|colou?r|option))?[.!]?$/i,
  );
  if (ordinal)
    return {
      kind: "pick",
      index: ["first", "second", "third", "fourth", "fifth"].indexOf(
        ordinal[1].toLowerCase(),
      ),
    };
  if (!forced && /天空|\bsky\b/i.test(command))
    return { kind: "choose", targets: ["background"] };
  if (
    target === "product" &&
    (screenshot ||
      /放错|错了|不对|换|替换|wrong|replace|swap|change.*(?:image|photo)/i.test(
        command,
      ))
  )
    return { kind: "product", target, capture: screenshot };
  const literal = s.match(
    /(?:改成|换成|改为|换为|设为|写成|写为|写作|用|叫)\s*[『「“"]([\s\S]+?)[』」”"]/,
  );
  const textCommand = Boolean(literal) || /写成|写为|文案改成/.test(s);
  const scope = s.split(/[『「“"]/)[0];
  // Explicit property wins even when its value was quoted.
  if (textCommand && !/颜色|字号|字体|配色|图标|描边|填色|底色/.test(scope)) {
    if (!target) return { kind: "choose", targets: textTargets };
    if (target === "subtitle" || isPrinted(target))
      return {
        kind: "style",
        target,
        property: "text",
        value: literal?.[1] ?? s.split(/写成|写为|改成|改为/).at(-1)!,
        open: false,
      };
    return { kind: "legacy", target };
  }
  if (/对齐|居中|加粗|粗体|旋转|倾斜|透明度|加阴影/.test(s))
    return { kind: "message", message: "当前可改文案、颜色、字号和字体。" };
  if (
    target &&
    lastProperty &&
    /^(?:再|继续)?(?:调一下|微调|调整一下)$/.test(s) &&
    lastProperty !== "text"
  )
    return { kind: "style", target, property: lastProperty, open: true };
  if (palette) {
    const exact = paletteDefinition.options.find((o) => s.includes(o.zh));
    return {
      kind: "style",
      target: "background",
      property: "palette",
      value: exact?.id,
      open: !exact,
    };
  }
  // A speaker may correct the value within the same utterance.
  const colorPhrase =
    s
      .split(
        /(?:不对|还是|改口|不，|不,|[.…]{2,}|actually)[，,\s]*(?:改成|改为|用)?/i,
      )
      .filter(Boolean)
      .at(-1) ?? s;
  const hex = colorPhrase.match(/#[0-9a-f]{6}\b/i)?.[0]?.toUpperCase();
  const named = /曜石黑|炭黑/.test(colorPhrase)
    ? "黑色"
    : colorNames.find((k) => colorPhrase.includes(k));
  const english = colorPhrase
    .toLowerCase()
    .match(/\b(red|blue|green|black|white|yellow|purple|gray|orange)\b/)?.[1];
  const hue = s.match(
    /([红蓝绿黄紫橙灰黑白])(?:一?点|一些|一点儿)|(?:更|偏)([红蓝绿黄紫橙灰黑白])|\b(redder|bluer)\b/i,
  );
  const dark = /深一点|深点|更深|暗一点|暗点|darker/i.test(s),
    light = /浅一点|浅点|更浅|亮一点|亮点|lighter/i.test(s);
  const size =
    s.match(/(\d+(?:\.\d+)?)\s*(?:个?像素|px|号字)/i) ??
    s.match(/字号\D{0,5}(\d+(?:\.\d+)?)/);
  const smaller = /改小|变小|小一些|小一?点|更小|小一?号|缩小|smaller/i.test(s),
    larger = /改大|变大|大一些|大一?点|更大|大一?号|放大|bigger|larger/i.test(
      s,
    );
  const font = Object.keys(fontFamilies).find(
    (k) =>
      s.toLowerCase().includes(k.toLowerCase()) ||
      s.toLowerCase().includes(fontFamilies[k].toLowerCase()),
  );
  const property =
    size || smaller || larger || /字号|font size/i.test(s)
      ? "size"
      : hex ||
          named ||
          english ||
          hue ||
          dark ||
          light ||
          /颜色|字色|底色|填色|填充|描边|边框|调色|换个色|color|colour/i.test(s)
        ? "color"
        : font || /字体|字型|字形|typeface|font/i.test(s)
          ? "font"
          : undefined;
  if (
    target === "background" &&
    !property &&
    /氛围|纹理|光照|高光|光影|质感|渐变|材质|重新生成/.test(s)
  )
    return {
      kind: "style",
      target,
      property: "color",
      value: currentColor(p, target),
      open: true,
    };
  if (!property) {
    if (target === "subtitle" || isPrinted(target)) {
      const val = s.match(/(?:改成|换成|改为|写成|设为)\s*(.+)$/)?.[1];
      return val
        ? { kind: "style", target, property: "text", value: val, open: false }
        : {
            kind: "message",
            message: "想改文字、颜色、字体，还是字号？",
          };
    }
    if (target === "background")
      return {
        kind: "message",
        message: "背景可以调色，也可以为海报选择配色。",
      };
    if (target === "product" && explicit)
      return { kind: "product", target, capture: false };
    return { kind: "legacy", target };
  }
  if (!target)
    return {
      kind: "choose",
      targets:
        property === "color"
          ? [...textTargets, "background", ...featureRows.map((r) => r.icon)]
          : textTargets,
    };
  if (
    target === "product" ||
    (property !== "color" && !textTargets.includes(target))
  )
    return { kind: "message", message: "这个对象不支持这项修改。" };
  if (property === "size") {
    const old = styleOf(p, target).size ?? defaultSize(target, p);
    const value = size
      ? +size[1]
      : smaller || larger
        ? Math.round(old * (smaller ? 0.9 : 1.1))
        : undefined;
    if (value !== undefined && (value < 8 || value > 160))
      return { kind: "message", message: "字号可在 8 到 160 像素之间调整。" };
    return { kind: "style", target, property, value, open: !size };
  }
  if (property === "font")
    return {
      kind: "style",
      target,
      property,
      value: font ? fontFamilies[font] : undefined,
      open: !font,
    };
  const old = currentColor(p, target);
  const hueName =
    hue?.[1] ?? hue?.[2] ?? (hue?.[3]?.toLowerCase() === "bluer" ? "蓝" : "红");
  const relative = dark || light || !!hue;
  const saturated: Record<string, string> = {
    红: "#FF0000",
    蓝: "#0055FF",
    绿: "#00C050",
    黄: "#FFCC00",
    紫: "#AA33FF",
    橙: "#FF8000",
    灰: "#888888",
    白: "#FFFFFF",
    黑: "#000000",
  };
  const value = relative
    ? blend(
        old,
        dark
          ? "#000000"
          : light
            ? "#FFFFFF"
            : (saturated[hueName] ?? "#FF0000"),
        0.25,
      )
    : (hex ?? posterColors[named ?? colorAliases[english ?? ""]]);
  return {
    kind: "style",
    target,
    property:
      target.startsWith("tag") && /描边|边框/.test(s)
        ? "stroke"
        : target.startsWith("tag") && /填色|填充|底色|背景/.test(s)
          ? "fill"
          : property,
    value,
    open: true,
  };
}

// External IMEs deliver regular text events. Only complete requests may auto-submit.
export function completePosterClause(
  p: Poster,
  raw: string,
  point?: PosterTarget,
  last?: PosterTarget,
  lastProperty?: Property,
) {
  const text = raw.trim().replace(/[，,。；;！!？?]+$/u, "");
  if (
    !text ||
    /#[0-9a-f]{0,5}$/i.test(text) ||
    /(?:改成|改为|换成|设为|换为|写成|颜色用|改口|不对|还是|(?:title|color) to)$/i.test(
      text,
    ) ||
    /[『「“][^』」”]*$/.test(text) ||
    (text.match(/"/g)?.length ?? 0) % 2
  )
    return false;
  const plan = interpret(p, text, point, last, undefined, lastProperty);
  if (plan.kind === "style")
    return (
      plan.value !== undefined ||
      /(?:改|换|调|选|change|choose|adjust)/i.test(text)
    );
  if (plan.kind === "product") return true;
  if (plan.kind === "choose" || plan.kind === "pick" || plan.kind === "history")
    return true;
  if (plan.kind === "legacy")
    return (
      !!plan.target &&
      (/(?:改成|改为|写成|换成|替换为)\s*\S+/u.test(text) ||
        (plan.target === "product" && /换掉|替换|截一张|截图/u.test(text)))
    );
  return false;
}
