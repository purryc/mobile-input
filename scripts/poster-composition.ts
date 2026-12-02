import type { Box } from "../packages/core/poster-scene";
import type { DemoModels } from "../packages/core/workbuddy-demo-generation";

function validBox(b: unknown): b is Box {
  if (!b || typeof b !== "object") return false;
  const a = b as Box;
  return (
    [a.x, a.y, a.width, a.height].every(Number.isFinite) &&
    a.width >= 4 &&
    a.height >= 4 &&
    a.x >= 0 &&
    a.y >= 0 &&
    a.x + a.width <= 721 &&
    a.y + a.height <= 961
  );
}

export async function composePoster(
  input: unknown,
  models: DemoModels,
  signal: AbortSignal,
) {
  const data = input as {
    mode: string;
    prompt: string;
    reference: string;
    marked: string;
    objects: Record<string, Box>;
  };
  if (
    !data ||
    !["add", "layout"].includes(data.mode) ||
    typeof data.prompt !== "string" ||
    !data.prompt.trim() ||
    data.prompt.length > 2000 ||
    ![data.reference, data.marked].every(
      (v) =>
        typeof v === "string" &&
        v.length < 2_000_000 &&
        /^\/9j\/[A-Za-z0-9+/=]+$/.test(v),
    ) ||
    !data.objects ||
    typeof data.objects !== "object" ||
    Object.keys(data.objects).length > 100 ||
    !Object.entries(data.objects).every(
      ([id, b]) => /^[a-z][\w-]{0,85}$/i.test(id) && validBox(b),
    )
  )
    throw Error("海报或草图无效，请重新摆放后重试。");
  const parts = [data.reference, data.marked].map((data) => ({
    inlineData: { mimeType: "image/jpeg", data },
  }));
  if (data.mode === "add") {
    const image = await models.image(
      [
        ...parts,
        {
          text: [
            "The first image is the current poster. The second has the user's purple sketch at the intended position, scale and orientation.",
            "Produce a single photoreal isolated foreground subject for compositing at that location. Match the sketch pose, poster lighting, perspective and color temperature.",
            "Create a separate square studio photograph of the ENTIRE requested subject including head, feet and both arms, with generous white margin on EVERY side, facing the computer. Frame the whole subject much smaller than the output canvas. Never crop a body part at an image boundary. Exclude all existing poster content, computer, typography and purple guide marks.",
            "User art direction: " + data.prompt,
          ].join(" "),
        },
      ],
      signal,
    );
    return { image };
  }
  const response = (await models.text(
    [
      ...parts,
      {
        text: [
          "Rearrange only existing poster layers according to the sketch over the second image. The original poster is 720 x 960. Keep all text editable, legible, within bounds and avoid unintended overlaps.",
          "Return a list of moved objects using the given IDs and absolute destination rectangles in original pixel units. Preserve each aspect ratio. Do not change copy or add objects.",
          JSON.stringify({
            instruction: data.prompt,
            currentBoxes: data.objects,
          }),
        ].join(" "),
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
  )) as { moves?: Array<Box & { id: string }> };
  const boxes: Record<string, Box> = {};
  for (const m of response.moves ?? []) {
    if (!m || !Object.hasOwn(data.objects, m.id) || !validBox(m))
      throw Error("生成布局超出画布，请调整草图后重试。");
    const { x, y, width, height } = m,
      old = data.objects[m.id];
    if (
      Math.max(
        Math.abs(x - old.x),
        Math.abs(y - old.y),
        Math.abs(width - old.width),
        Math.abs(height - old.height),
      ) >= 1
    )
      boxes[m.id] = { x, y, width, height };
  }
  if (!Object.keys(boxes).length)
    throw Error("没有生成布局变化，请在草图中标示新的位置。");
  return { boxes };
}
