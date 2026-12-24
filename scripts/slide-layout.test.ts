import { test } from "node:test";
import assert from "node:assert/strict";
import { layoutSlide } from "./slide-layout";
import type { DemoModels } from "../packages/core/workbuddy-demo-generation";
const input = {
  prompt: "标题在上，图片在下",
  strokes: [
    [
      [0.1, 0.1],
      [0.6, 0.4],
    ],
  ],
  objects: [
    {
      id: "title",
      label: "标题",
      text: "展开工作台",
      box: { x: 80, y: 80, width: 600, height: 160 },
    },
    {
      id: "product",
      label: "产品图",
      box: { x: 600, y: 200, width: 600, height: 400 },
    },
  ],
};
const models = (moves: unknown) =>
  ({ text: async () => ({ moves }) }) as unknown as DemoModels;
test("layout uses a scoped model request and returns only validated positions", async () => {
  const result = await layoutSlide(
    input,
    {
      text: async (parts, schema, signal) => {
        assert.match(JSON.stringify(parts), /展开工作台/);
        assert.match(JSON.stringify(schema), /moves/);
        assert.equal(signal.aborted, false);
        return {
          moves: [{ id: "title", x: 100, y: 70, width: 900, height: 150 }],
        };
      },
    } as DemoModels,
    new AbortController().signal,
  );
  assert.deepEqual(result.boxes, {
    title: { x: 100, y: 70, width: 900, height: 150 },
  });
});
test("layout rejects unknown, duplicated and out-of-frame model output", async () => {
  for (const moves of [
    [{ id: "unknown", x: 0, y: 0, width: 100, height: 100 }],
    [
      { id: "title", x: 0, y: 0, width: 100, height: 100 },
      { id: "title", x: 0, y: 0, width: 100, height: 100 },
    ],
    [{ id: "title", x: 1200, y: 0, width: 100, height: 100 }],
    [],
  ])
    await assert.rejects(() =>
      layoutSlide(input, models(moves), new AbortController().signal),
    );
});
test("invalid sketch input never invokes model and service failures are not converted into success", async () => {
  let calls = 0;
  const model = {
    text: async () => {
      calls++;
      throw Error("network unavailable");
    },
  } as unknown as DemoModels;
  await assert.rejects(
    () =>
      layoutSlide(
        { ...input, strokes: [[[2, 0]]] },
        model,
        new AbortController().signal,
      ),
    /无效/,
  );
  assert.equal(calls, 0);
  await assert.rejects(
    () => layoutSlide(input, model, new AbortController().signal),
    /network unavailable/,
  );
  assert.equal(calls, 1);
});
