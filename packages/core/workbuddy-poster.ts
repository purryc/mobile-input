export type PosterTarget = "title" | "product";
export interface PosterSubject {
  png: string;
  width: number;
  height: number;
  outline: string;
}
export interface Revision<T> {
  value: T;
  prompt: string;
  at: number;
}
export interface Track<T> {
  entries: Revision<T>[];
  index: number;
}
export interface Poster {
  prompt: string;
  title: Track<string>;
  product: Track<PosterSubject | null>;
  log: string[];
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
  };
}

export function recordEdit<T>(
  track: Track<T>,
  value: T,
  prompt: string,
): Track<T> {
  const entries = [
    ...track.entries.slice(0, track.index + 1),
    { value, prompt, at: Date.now() },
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
      /(?:中间)?这台(?:电脑|产品)(?=.{0,3}(?:换|替换))|把(?:主)?标题(?:改成|改为)/gu,
    );
    for (const match of starts) {
      current += token.slice(offset, match.index);
      flush();
      current = match[0];
      offset = match.index! + match[0].length;
    }
    current += token.slice(offset);
  }
  flush();
  return clauses;
}
export function editTarget(
  text: string,
  pointed?: PosterTarget,
): PosterTarget | undefined {
  if (/标题|改口|还是改成|不对[，,]?改成/.test(text)) return "title";
  if (/电脑|产品图|截图|截一张/.test(text)) return "product";
  return pointed;
}
