import {
  isPrinted,
  printedIds,
  printedObjects,
  type PrintedTarget,
} from "./poster-print";
export const featureRows = [
  {
    caption: "caption1",
    icon: "icon1",
    text: "展开即巨幕",
    centerY: 461,
    baseline: 523,
  },
  {
    caption: "caption2",
    icon: "icon2",
    text: "折起即平板",
    centerY: 591,
    baseline: 653,
  },
  {
    caption: "caption3",
    icon: "icon3",
    text: "轻薄随身带",
    centerY: 719,
    baseline: 781,
  },
] as const;
export type FeatureTarget = (typeof featureRows)[number]["caption" | "icon"];
export type PosterTarget =
  | "title"
  | "subtitle"
  | "background"
  | "product"
  | FeatureTarget
  | PrintedTarget;
export const iconNames = [
  "羽毛",
  "手提包",
  "平板",
  "显示器",
  "电池",
  "星形",
] as const;
export function targetLabel(target: PosterTarget) {
  if (isPrinted(target)) return printedObjects[target].label;
  if (target === "subtitle") return "副标题";
  if (target === "background") return "背景";
  if (target === "title") return "标题";
  if (target === "product") return "产品图";
  return (
    "第" +
    "一二三"[Number(target.slice(-1)) - 1] +
    (target.startsWith("icon") ? "枚图标" : "行卖点")
  );
}

export interface PosterSubject {
  png: string;
  width: number;
  height: number;
  outline: string;
}
export interface Revision<T> {
  id?: string;
  value: T;
  prompt: string;
  at: number;
}
export interface Track<T> {
  entries: Revision<T>[];
  index: number;
}
export interface Poster {
  scene?: import("./poster-scene").SceneEdit[];
  prompt: string;
  title: Track<string>;
  product: Track<PosterSubject | null>;
  features?: Partial<Record<FeatureTarget, Track<string>>>;
  adjustments?: import("./poster-adjustments").Adjustment[];
  log: string[];
  conversation?: { generationReply?: string; legacyCount: number; turns: PosterTurn[] };
}
export interface PosterTurn {
  id: string;
  prompt: string;
  reply: string;
  kind: "edit" | "question";
  status: "ready" | "pending" | "failed";
}
export const posterTaskName = "华为折叠PC海报宣传";
export const originalTitle = "一台，顶三台\n巨幕生产力";

export function isFoldPoster(input: string) {
  return (
    /(?:折叠屏?\s*(?:pc|电脑)|matebook\s*fold|foldable\s*pc)/i.test(input) &&
    /海报|poster/i.test(input) &&
    !/(?:PPT|幻灯片|演示文稿|报告|文档)/i.test(
      input.replace(/[「『“"][^」』”"]+[」』”"]/gu, ""),
    ) &&
    !/(?:不要|无需|不用)(?:制作|生成|做)?(?:[^，。；]{0,8})海报|(?:关于|介绍|分析).{0,14}海报的(?:文档|报告|PPT)|(?:文档|演示文稿|PPT).{0,18}(?:插入|参考|附上).{0,15}海报/i.test(
      input,
    )
  );
}

export function titleValue(input: string) {
  const value = input
    .match(
      /(?:主?标题\s*(?:请|也)?\s*(?:改成|改为|改作|换成|换为|写成|写为|设为|用|叫|为|是|写)?|(?:还是|不对[，,]?|重新|改口[，,]?|^)\s*(?:改成|换成|用))\s*[：:]?\s*(.+)/u,
    )?.[1]
    ?.trim();
  if (!value) return "";
  const quote = value.match(/^[「『“"《]([\s\S]+?)[」』”"》]/u);
  if (quote) return quote[1];
  if (
    /^[「『“"《]/u.test(value) ||
    /^(?:改|换|改一下|改成|改为|也换掉|一下)[。！]?$/u.test(value)
  )
    return "";
  return value.replace(/[。；;！!]+$/u, "").trim();
}

export function createPoster(prompt: string): Poster {
  const title =
    editClauses(prompt).map(titleValue).find(Boolean) || originalTitle;
  return {
    prompt,
    title: { index: 0, entries: [{ value: title, prompt, at: 0 }] },
    product: { index: 0, entries: [{ value: null, prompt, at: 0 }] },
    log: [],
    conversation: {
      generationReply: "已生成折叠 PC 宣传海报。可以直接告诉我要改哪里，也可以指向海报上的文字或产品图。",
      legacyCount: 0,
      turns: [],
    },
  };
}

export function featureTrack(
  poster: Poster,
  target: FeatureTarget,
): Track<string> {
  const row = featureRows.find((row) => row.caption === target);
  return (
    poster.features?.[target] ?? {
      index: 0,
      entries: [{ value: row?.text ?? "", prompt: poster.prompt, at: 0 }],
    }
  );
}

export function replacementValue(text: string) {
  const match = text.match(
    /(?:改成|改为|换成|换为|替换为|写成|写为|改作|设为)\s*(.*)/u,
  );
  const tail = match?.[1]?.trim() ?? "";
  if (/^[「『“"]/u.test(tail))
    return tail.match(/^[「『“"](.+?)[」』”"]/u)?.[1] ?? "";
  return tail.replace(/[。！；;!?]+$/u, "").trim();
}

/** A new edit branches only the targeted object's timeline, across text and style operations. */
export function branchPosterHistory(p: Poster, target: PosterTarget): Poster {
  const adjustments = p.adjustments?.some(a => a.target === target && !a.enabled)
    ? p.adjustments.filter(a => a.target !== target || a.enabled) : p.adjustments;
  const scene = p.scene?.some(e => e.target === target && !e.enabled) ? p.scene.filter(e => e.target !== target || e.enabled) : p.scene;
  const next = adjustments === p.adjustments && scene === p.scene ? p : {...p, adjustments, scene};
  if (target === "background" || target === "subtitle" || isPrinted(target)) return next;
  const track = target === "title" || target === "product" ? p[target] : featureTrack(p,target);
  if (track.index === track.entries.length-1) return next;
  const trimmed = {...track,entries:track.entries.slice(0,track.index+1)};
  return target === "title" || target === "product" ? {...next,[target]:trimmed}
    : {...next,features:{...next.features,[target]:trimmed}};
}

export function recordEdit<T>(
  track: Track<T>,
  value: T,
  prompt: string,
): Track<T> {
  if (Object.is(track.entries[track.index]?.value, value)) return track;
  const entries = [
    ...track.entries.slice(0, track.index + 1),
    { value, prompt, at: Date.now(), id: crypto.randomUUID() },
  ];
  return { entries, index: entries.length - 1 };
}

export function editClauses(text: string): string[] {
  // A comma inside a title or before “我来截一张” belongs to that object.
  const tokens =
    text.match(
      /「[^」]*(?:」|$)|『[^』]*(?:』|$)|“[^”]*(?:”|$)|"[^"]*(?:"|$)|[^「『“"。！？；;!?\n]+|[。！？；;!?\n]/gu,
    ) || [];
  const clauses: string[] = [];
  let current = "";
  const flush = () => {
    if (current.trim()) clauses.push(current.trim());
    current = "";
  };
  for (const token of tokens) {
    if (/^[。！？；;!?\n]$/u.test(token)) {
      current += token;
      flush();
      continue;
    }
    if (/^[「『“"]/u.test(token)) {
      current += token;
      continue;
    }
    let offset = 0;
    const starts = token.matchAll(
      /(?:中间)?这台(?:电脑|产品)(?=.{0,3}(?:换|替换))|把(?:主)?标题(?:改成|改为)|[，,]\s*(?=(?:再|然后)?(?:把|让)?(?:主标题|副标题|标题|背景|产品图|大图|主图|图片|hero image|(?:左侧|左边)?第[一二三123][行枚个](?:图标|icon|卖点)?)(?:的?(?:颜色|字号|字体)|改|换|调|变|用|设|不|别|放错|保持|小一?点|大一?点))/giu,
    );
    for (const match of starts) {
      current += token.slice(offset, match.index);
      // A self-correction within a clause belongs to the same edit.
      if (/(?:不对|改口|我是说|我指的是)[，,\s]*$/u.test(current)) {
        current += match[0];
        offset = match.index! + match[0].length;
        continue;
      }
      flush();
      current = /^[，,]/.test(match[0]) ? "" : match[0];
      offset = match.index! + match[0].length;
    }
    current += token.slice(offset);
  }
  flush();
  return clauses;
}
// Each match refers to an object already present on this poster. Keep potential
// replacement copy out of the target search, even when it names another object.
export function posterTargets(text: string, poster?: Poster): PosterTarget[] {
  const correction =
    text.split(/(?:不对|改口|我是说|我指的是)[，,\s]*/u).at(-1) ?? "";
  const description = (
    correction !== text &&
    /标题|背景|底色|卖点|图标|大图|产品图|图片|icon/i.test(correction)
      ? correction
      : text
  )
    .replace(/[『「“"][^』」”"]*[』」”"]/gu, "")
    .split(/改成|改为|换成|换为|替换为|写成|设为|\b(?:to|with)\s/i)[0];
  const subject = description.replace(
    /^.*?(?:标题|大图|主图|产品图|图片)(?:上面|下面|旁边|下方|上方|左侧|右侧)的?(?=大图|主图|产品图|图片|主标题|副标题|标题|图标|卖点)/,
    "",
  );
  // Include quoted references before the editing verb, excluding the replacement value.
  const reference = text.split(/改成|改为|换成|换为|写成|设为/)[0];
  for (const id of printedIds) {
    const item = printedObjects[id];
    const current = poster?.adjustments
      ?.filter((a) => a.enabled && a.changes[id]?.text)
      .at(-1)?.changes[id]?.text;
    if (
      item.alias.test(subject) ||
      reference
        .toLowerCase()
        .includes(item.text.replace(/^#/, "").toLowerCase()) ||
      (current && reference.includes(current))
    )
      return [id];
  }
  if (/标签|话题/.test(subject)) return ["tag1", "tag2", "tag3"];
  if (/左边的字|左侧的字/.test(subject))
    return featureRows.map((r) => r.caption);
  const icon = /图标|图案|小图标|\bicons?\b/i.test(subject);
  const caption =
    /卖点|文案|说明文字|\b(?:captions?|selling points?|benefits?)\b/i.test(
      subject,
    );
  const ordinal = subject.match(
    /第\s*([一二三123])\s*(?:行|个|枚|组|条|项|排|颗)?/,
  );
  const named = featureRows.find((r) => {
    const track = poster && featureTrack(poster, r.caption);
    const current = track?.entries[track.index].value;
    return subject.includes(r.text) || (!!current && subject.includes(current));
  });
  const location = subject.replace(
    /(?:图标|icon)(?:下面|下方|旁边)的?(?:文字|文案|字)/i,
    "",
  );
  const position = /左上|最上|上面|上边|顶部|上方|top|first/i.test(location)
    ? 0
    : /中间|正中|中部|middle|second/i.test(location)
      ? 1
      : /左下|最下|下面|下边|底部|下方|bottom|last|third/i.test(location)
        ? 2
        : -1;
  // “图标下面的文字” names the caption, “卖点的图标” names the icon.
  const kind =
    icon &&
    !/(?:图标|icon).*(?:的字|文字|文案|说明文字)|caption of/i.test(subject)
      ? "icon"
      : "caption";
  if (named || ordinal || icon || caption) {
    const i = ordinal
      ? "一二三".includes(ordinal[1])
        ? "一二三".indexOf(ordinal[1])
        : Number(ordinal[1]) - 1
      : position;
    if (named || featureRows[i]) return [(named ?? featureRows[i])[kind]];
    if (!/副标题|主标题|标题|headline|title/i.test(subject))
      return featureRows.map((r) => r[kind]);
  }
  if (/副标题|subtitle/i.test(subject)) return ["subtitle"];
  if (/背景|底色|background/i.test(subject)) return ["background"];
  if (/标题|headline|title/i.test(subject)) return ["title"];
  if (
    /电脑|笔记本|大图|主图|主视觉|产品图|产品照|图片|配图|海报中间的图|错(?:了)?产品|产品.{0,4}(?:放错|不对)|\b(?:hero[ -]?(?:image|photo|shot|visual)?|product (?:image|photo|shot|picture)|image|photo|laptop|computer)\b/i.test(
      subject,
    )
  )
    return ["product"];
  return [];
}
export function featureReply(
  text: string,
  candidates: PosterTarget[],
  poster: Poster,
) {
  const family = candidates.every((t) => t.startsWith("icon"))
    ? "图标"
    : candidates.every((t) => t.startsWith("tag"))
      ? "标签"
      : candidates.every((t) => t.startsWith("caption"))
        ? "卖点"
        : undefined;
  if (
    !family ||
    !/^(?:就|选|用)?(?:第[一二三123](?:个|行|枚|条)?|上面|中间|下面)(?:那个)?[。！]?$/u.test(
      text.trim(),
    )
  )
    return undefined;
  const [choice] = posterTargets(text + " " + family, poster);
  return candidates.includes(choice) ? choice : undefined;
}
export const posterScreenshot =
  /截(?:一|个|张|屏|图|取|给|下来)|屏幕截图|screen\s*(?:shot|capture)|screen[- ]?grab/i;
export function editTarget(
  text: string,
  pointed?: PosterTarget,
  poster?: Poster,
): PosterTarget | undefined {
  const matches = posterTargets(text, poster);
  if (matches.length === 1) return matches[0];
  if (!matches.length || (pointed && matches.includes(pointed))) return pointed;
  return undefined;
}
