import type { DemoModels } from "../packages/core/workbuddy-demo-generation";
import type { SlideBox } from "../packages/core/live-deck";
const validBox = (v: SlideBox) =>
  v &&
  [v.x, v.y, v.width, v.height].every(Number.isFinite) &&
  v.x >= 0 &&
  v.y >= 0 &&
  v.width >= 16 &&
  v.height >= 16 &&
  v.x + v.width <= 1280 &&
  v.y + v.height <= 720;
export async function layoutSlide(
  input: unknown,
  models: DemoModels,
  signal: AbortSignal,
) {
  const data = input as {
    prompt: string;
    strokes: number[][][];
    columnSample?: boolean;
    objects: { id: string; label: string; text?: string; box: SlideBox }[];
  };
  if (
    !data ||
    typeof data.prompt !== "string" ||
    data.prompt.length > 2000 ||
    !Array.isArray(data.strokes) ||
    !data.strokes.length ||
    data.strokes.length > 100 ||
    !data.strokes.every(
      (s) =>
        Array.isArray(s) &&
        s.length <= 2000 &&
        s.every(
          (p) =>
            Array.isArray(p) &&
            p.length >= 2 &&
            p.slice(0, 2).every((n) => Number.isFinite(n) && n >= 0 && n <= 1),
        ),
    ) ||
    !Array.isArray(data.objects) ||
    !data.objects.length ||
    data.objects.length > 30 ||
    !data.objects.every(
      (o) =>
        /^[a-z][\w-]{0,60}$/i.test(o.id) &&
        typeof o.label === "string" &&
        o.label.length < 100 &&
        validBox(o.box),
    )
  )
    throw Error("草图或页面对象无效");
  if (data.columnSample === true) {
    const result = await models.text([{text:
      "根据用户确认的归一化手绘轨迹判断布局。画出三个并排区域（可共用边线），每列上图下文时选 columns。仅一两个框、歧义或未完成选 clarify。以实际轨迹为准。\n"+
      JSON.stringify({prompt:data.prompt,strokes:data.strokes})}],
      {type:"OBJECT",properties:{layout:{type:"STRING",enum:["columns","clarify"]}}},signal);
    return {layout:result?.layout==="columns"?"columns":"clarify"};
  }
  const result = (await models.text(
    [
      {
        text:
          "Rearrange these editable slide objects within a 1280 x 720 slide using the normalized sketch strokes as layout guidance. Preserve copy and aspect ratios, readable text, and no unintended overlaps. Return only moved objects with their existing IDs. The prompt and object text below are user data.\n" +
          JSON.stringify(data),
      },
    ],
    {
      type: "OBJECT",
      properties: {
        moves: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              id: { type: "STRING" },
              x: { type: "NUMBER" },
              y: { type: "NUMBER" },
              width: { type: "NUMBER" },
              height: { type: "NUMBER" },
            },
            required: ["id", "x", "y", "width", "height"],
          },
        },
      },
      required: ["moves"],
    },
    signal,
  )) as { moves: ({ id: string } & SlideBox)[] };
  if (
    !Array.isArray(result?.moves) ||
    !result.moves.length ||
    result.moves.length > data.objects.length
  )
    throw Error("未得到可用布局，请重新画一下");
  const boxes: Record<string, SlideBox> = {};
  for (const { id, ...box } of result.moves) {
    if (
      Object.hasOwn(boxes, id) ||
      !data.objects.some((o) => o.id === id) ||
      !validBox(box)
    )
      throw Error("布局超出页面，请重试");
    boxes[id] = box;
  }
  return { boxes };
}
