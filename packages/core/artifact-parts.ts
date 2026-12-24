import { intentColors } from "./workbuddy-intents";
export const artifactPartNames = {
  title: ["主标题", "Title"],
  subtitle: ["副标题", "Subtitle"],
  heading: ["小标题", "Heading"],
  body: ["正文", "Body"],
  detail: ["说明", "Description"],
  listItem: ["列表项", "List item"],
  cell: ["单元格", "Table cell"],
  button: ["按钮", "Button"],
  input: ["输入框", "Input"],
  image: ["图片", "Image"],
  icon: ["图标", "Icon"],
  flow: ["流程图", "Flowchart"],
  background: ["背景", "Background"],
  header: ["页眉", "Header"],
  pageNumber: ["页码", "Page number"],
  note: ["注释", "Note"],
  number: ["数据", "Value"],
} as const;
export type ArtifactPart = keyof typeof artifactPartNames;

const fonts: Record<string, string> = {
  微软雅黑: "Microsoft YaHei",
  宋体: "SimSun",
  黑体: "SimHei",
  楷体: "KaiTi",
  仿宋: "FangSong",
  "Microsoft YaHei": "Microsoft YaHei",
  SimSun: "SimSun",
  SimHei: "SimHei",
  KaiTi: "KaiTi",
  FangSong: "FangSong",
  Arial: "Arial",
  Calibri: "Calibri",
  "Times New Roman": "Times New Roman",
  Georgia: "Georgia",
  Consolas: "Consolas",
};
export const fontLabel = (family?: string) =>
  Object.entries(fonts).find(([, id]) => id === family)?.[0] ??
  family ??
  "默认字体";
export function parseOrdinal(s: string): number {
  if (/^\d+$/.test(s)) return Number(s);
  const digit = (v: string) =>
    v === "两" ? 2 : "零一二三四五六七八九".indexOf(v);
  const [tens, units] = s.split("十");
  return units === undefined
    ? digit(s)
    : (tens ? digit(tens) : 1) * 10 + digit(units);
}
const colors: Record<string, string> = {
  ...intentColors,
  红色: "#C92A2A",
  红: "#C92A2A",
  蓝色: "#2878D4",
  蓝: "#2878D4",
  黑色: "#182431",
  黑: "#182431",
  白色: "#FFFFFF",
  白: "#FFFFFF",
  灰色: "#919191",
  绿色: "#228B22",
  粉色: "#D99DA6",
  紫色: "#7E57C2",
  橙色: "#E98236",
  黄色: "#E8B629",
  棕色: "#915B35",
  青色: "#008B8B",
  金色: "#D4AF37",
  green: "#228B22",
  purple: "#7E57C2",
  orange: "#E98236",
  pink: "#D99DA6",
  gray: "#919191",
  yellow: "#E8B629",
  red: "#C92A2A",
  blue: "#2878D4",
  black: "#182431",
  white: "#FFFFFF",
};
export const colorLabel = (v: string) =>
  Object.entries(colors).find(
    ([k, c]) => k.endsWith("色") && c.toLowerCase() === v.toLowerCase(),
  )?.[0] ?? v;

export const deleteAction =
  /删除|移除|删掉|去掉|删去|删了|拿掉|\b(?:delete|remove)\b/i;
const compact = (s: string) => s.toLowerCase().replace(/\s/g, "");
const componentNames = new Map<string, ArtifactPart>();
for (const [part, names] of Object.entries(artifactPartNames)) {
  for (const name of names)
    componentNames.set(compact(name), part as ArtifactPart);
}
componentNames.set("标题", "title");
componentNames.set("题目", "title");
for (const alias of ["资料注释", "来源说明", "脚注", "页脚注释", "footnote"])
  componentNames.set(alias, "note");

export function cleanScope(scope: string) {
  return scope
    .replace(deleteAction, "")
    .replace(
      /(?:请|帮我|把|将|当前页|这一页|这页|这条|这个|这张|这一行|那条|最下方|最下面|下面|下方|底部|页底|的|一下|吧|掉|了$|[，,。.!！]|\b(?:the|please)\b)/gi,
      "",
    )
    .trim();
}
export function implicitTarget(scope: string) {
  return /^(?:这|它|选中|所选|选中对象|所选对象|对象|this|it)?$/i.test(
    cleanScope(scope),
  );
}

export const implicitDeletion = implicitTarget;

// Isolate replacement copy before matching names: “主标题改成删除注释” edits the title.
export function splitInstruction(raw: string) {
  const text = raw.trim().replace(/[。.!！]+$/, "");
  const match =
    text.match(/^change\s+(.+?)\s+to\s+(.+)$/i) ??
    text.match(
      /^([\s\S]*?)(?:更改为|更改成|改写成|改写为|修改为|修改成|替换为|替换成|改为|改成|换成|换为|设为|改到|写成|写为|变成|调成|设置为)([\s\S]*)$/,
    ) ??
    text.match(
      /^(?:请|帮我|请帮我)?(?:修改|更改|更换|替换|设置|调整)(.+?)(?:为|成)(.+)$/,
    );
  const parameter = match?.[2].trim();
  return {
    operation: match?.[1] ?? text,
    literal: !!parameter && /^[「『“"']/.test(parameter),
    replacement: parameter?.replace(/^[「『“"']|[」』”"']$/g, "").trim(),
  };
}

export function parseComponentReference(scope: string) {
  const noun = compact(
    cleanScope(scope)
      .replace(
        /^(?:修改|更改|调整|更换|替换|换掉|改|换|设置|change\s+|set\s+|replace\s+)/i,
        "",
      )
      .replace(
        /(?:改一下|文字颜色|字体颜色|字体|字型|颜色|色彩|文本内容|文字内容|文字|文案|内容|改|换|设置|设为|调|用|变|重新扫描|重扫|截图|截屏|\b(?:font|colou?r)\b).*$/i,
        "",
      ),
  );
  const cell = noun.match(/^(?:单元格|tablecell)([a-z]{1,3}[1-9]\d*)$/);
  if (cell)
    return {
      part: "cell" as const,
      noun,
      address: cell[1].toUpperCase(),
      index: undefined,
      position: undefined,
    };
  const paragraph = noun.match(/^第([一二两三四五六七八九十\d]+)段$/);
  if (paragraph)
    return {
      part: "body" as const,
      noun,
      index: parseOrdinal(paragraph[1]) - 1,
      position: undefined,
    };
  const match = noun.match(
    /^(?:第([一二两三四五六七八九十\d]+)(?:个|段|条|项|行|张|幅|点|则|枚|组|条目)?|最后一(?:个|段|条|项|行|张|幅|点|枚)|左边|左侧|右边|右侧|中间)?(.+?)([一二两三四五六七八九十零\d]+)?$/,
  );
  if (!match) return;
  const part = componentNames.get(match[2]);
  if (!part) return;
  const ordinal = match[1] ?? match[3];
  const position = /^(左边|左侧)/.test(noun)
    ? "left"
    : /^(右边|右侧)/.test(noun)
      ? "right"
      : noun.startsWith("中间")
        ? "middle"
        : noun.startsWith("最后一")
          ? "last"
          : undefined;
  return {
    part,
    noun,
    index: ordinal ? parseOrdinal(ordinal) - 1 : undefined,
    position,
  };
}

export type ArtifactStyle = { color?: string; fontFamily?: string };
const fontMap = new Map(
  Object.entries(fonts).map(([name, id]) => [compact(name), id]),
);
export function readStyle(
  operation: string,
  replacement?: string,
  literal = false,
) {
  if (literal || /(?:文案|文字内容|文本内容|内容)$/.test(operation.trim()))
    return;
  const font =
    /字体|字型|\bfont\b/i.test(operation) && !/字体颜色/.test(operation);
  const color = /颜色|色彩|\bcolou?r\b/i.test(operation);
  const shorthand = operation.match(
    /(?:修改|更改|改|换|用|调|字体|颜色|设为|变|设置|为|成)\s*([^，。！]+)$/,
  )?.[1];
  const raw = replacement ?? shorthand ?? operation;
  const patch: ArtifactStyle = {};
  const tokens = raw.split(/[、，,；;]|以及|和|\band\b/i);
  for (const t of tokens) {
    const token = compact(t)
      .replace(/的$/, "")
      .replace(
        /^(?:字体颜色|文字颜色|字体|颜色|用|为|调成|改成|改为|设置为|换成|换为|设为|变成|改|换)+/,
        "",
      );
    if (!token) continue;
    const family = fontMap.get(token);
    if (family) patch.fontFamily = family;
    else if (Object.hasOwn(colors, token)) patch.color = colors[token];
    else if (Object.hasOwn(colors, token + "色"))
      patch.color = colors[token + "色"];
    else if (/^#[0-9a-f]{6}$/i.test(token)) patch.color = token.toUpperCase();
    else if (!font && !color) return;
  }
  if (!font && !color && !patch.color && !patch.fontFamily) return;
  const kind =
    patch.color && patch.fontFamily
      ? "style"
      : patch.fontFamily || (font && !patch.color)
        ? "font"
        : "color";
  return { kind, patch } as const;
}

// Shared by the result composer and the slide editor. The caller decides which
// operations a selected component can actually perform.
export function guardedOperation(operation: string) {
  return (
    /不要|不用|别删|别移除|别改|别换|取消|怎么|如何|[?？]|\b(?:don't|not|how)\b/i.test(
      operation,
    ) ||
    (deleteAction.test(operation) &&
      /颜色|字体|色彩|字号|全部|所有|以及|和|、|同时|都|\band\b/i.test(
        operation,
      ))
  );
}
export function parseComponentEdit(raw: string, pointedPart?: ArtifactPart) {
  const { operation, replacement, literal } = splitInstruction(raw);
  const ref =
    parseComponentReference(operation) ??
    (pointedPart && implicitTarget(operation)
      ? { part: pointedPart, noun: "", index: undefined, position: undefined }
      : undefined);
  if (!ref || guardedOperation(operation)) return;
  if (deleteAction.test(operation)) return { ...ref, kind: "delete" as const };
  const style = readStyle(operation, replacement, literal);
  if (style) return { ...ref, ...style };
  if (replacement) return { ...ref, kind: "text" as const, value: replacement };
  if (/换|修改|更改|调整|replace/i.test(operation))
    return { ...ref, kind: "replace" as const };
}
