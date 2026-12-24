import {
  featureRows,
  type Poster,
  type PosterTarget,
  type PosterSubject,
} from "./workbuddy-poster";
import { printedObjects, printedIds } from "./poster-print";

export type SceneId = PosterTarget | `extra-${string}`;
export type Box = { x: number; y: number; width: number; height: number };
export type Sketch = {
  mode: "add" | "layout";
  prompt: string;
  strokes: number[][][];
  box: Box;
  angle: number;
  objectId: SceneId;
};
export type SceneEdit = {
  id: string;
  target: SceneId;
  at: number;
  enabled: boolean;
  prompt: string;
} & (
  | { kind: "delete" }
  | { kind: "add"; sketch: Sketch; subject: PosterSubject; box: Box }
  | { kind: "layout"; sketch: Sketch; boxes: Partial<Record<SceneId, Box>> }
);
export const templateBoxes: Partial<Record<PosterTarget, Box>> = {
  title: { x: 40, y: 117, width: 437, height: 187 },
  subtitle: { x: 43, y: 315, width: 385, height: 42 },
  product: { x: 180, y: 414, width: 500, height: 321 },
};
for (const id of printedIds) {
  const { x, y, w, h } = printedObjects[id];
  templateBoxes[id] = { x, y, width: w, height: h };
}
for (const row of featureRows) {
  templateBoxes[row.caption] = {
    x: 25,
    y: row.baseline - 20,
    width: 141,
    height: 28,
  };
  templateBoxes[row.icon] = {
    x: 58,
    y: row.centerY - 36,
    width: 72,
    height: 72,
  };
}
export function sceneState(p: Poster) {
  const boxes = { ...templateBoxes } as Partial<Record<SceneId, Box>>;
  const hidden = new Set<SceneId>();
  const extras = new Map<SceneId, Extract<SceneEdit, { kind: "add" }>>();
  for (const e of p.scene ?? []) {
    if (!e.enabled) continue;
    if (e.kind === "delete") hidden.add(e.target);
    if (e.kind === "layout") Object.assign(boxes, e.boxes);
    if (e.kind === "add") {
      boxes[e.target] = e.box;
      extras.set(e.target, e);
      hidden.delete(e.target);
    }
  }
  return { boxes, hidden, extras };
}
export function sketchIntent(raw: string): Sketch["mode"] | undefined {
  raw = raw.replace(/[「『“"][^」』”"]*[」』”"]/gu, "");
  if (/不(?:用|要)|无需|don't|do not/i.test(raw)) return;
  if (
    /(?:重[做新排]|调整|改|换|规划|设计).{0,12}(?:布局|排版)|(?:布局|排版).{0,10}(?:重做|重排|调整|画)|rearrange|redesign.{0,12}layout|redo.{0,10}layout/i.test(
      raw,
    )
  )
    return "layout";
  if (
    /(?:加(?:入|上|个|一)?|增添|添加|增加|放(?:上|入)).{0,25}(?:人|物体|图案|元素|花|树|猫|狗|装饰|图形)|(?:这里|此处|这儿|这边).{0,6}(?:添加|增加|加个|加一)|\b(?:add|insert)\b.{1,40}/i.test(
      raw,
    )
  )
    return "add";
}
