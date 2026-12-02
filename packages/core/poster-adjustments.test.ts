import test from "node:test";
import assert from "node:assert/strict";
import { createPoster, editClauses, type Poster } from "./workbuddy-poster";
import {
  adjustmentForHistory,
  applyAdjustment,
  interpret,
  currentColor,
  styleOf,
  toggleAdjustment,
  type Refinement,
} from "./poster-adjustments";
const p = createPoster("华为折叠电脑海报");
test("copy, colour, separate font properties and target disambiguation", () => {
  for (const [input, expected] of [
    ["标题写成『红色』", "legacy"],
    ["标题写成『不要放弃』", "legacy"],
    ["标题写成『天空之城』", "legacy"],
    ["标题改成红色", "style"],
    ["把这个改大一点", "choose"],
    ["天空更蓝一点", "choose"],
  ]) {
    assert.equal(interpret(p, input).kind, expected, input);
  }
  assert.deepEqual(interpret(p, "副标题用24像素", "title"), {
    kind: "style",
    target: "subtitle",
    property: "size",
    value: 24,
    open: false,
  });
  assert.deepEqual(interpret(p, "标题颜色用#C92A2A", "icon1"), {
    kind: "style",
    target: "title",
    property: "color",
    value: "#C92A2A",
    open: true,
  });
  assert.equal(interpret(p, "副标题小一点").kind, "style");
  assert.deepEqual(interpret(p, "调一下第二行卖点的颜色"), {
    kind: "style",
    target: "caption2",
    property: "color",
    value: undefined,
    open: true,
  });
  assert.deepEqual(interpret(p, "Use the second color."), {
    kind: "pick",
    index: 1,
  });
  assert.deepEqual(interpret(p, "用第二个"), { kind: "pick", index: 1 });
});
test("grouped local refinements and selective palette undo preserve later overrides", () => {
  const action = (
    id: string,
    target: Refinement["target"],
    property: Refinement["property"],
  ) => ({ id, target, property, prompt: id });
  let q: Poster = applyAdjustment(
    p,
    action("palette", "background", "palette"),
    "warm",
  );
  q = applyAdjustment(q, action("title", "title", "color"), "#123456");
  q = applyAdjustment(q, action("title", "title", "color"), "#223344");
  assert.equal(q.adjustments?.length, 2);
  q = toggleAdjustment(q, "palette", false);
  assert.equal(currentColor(q, "title"), "#223344");
  assert.deepEqual(styleOf(q, "icon1"), {});
  assert.deepEqual(styleOf(q, "product"), {});
  assert.equal(q.title.entries[0].value, p.title.entries[0].value);
  const next = interpret(q, "再深一点", undefined, "title");
  assert.ok(
    next.kind === "style" &&
      next.open &&
      next.value !== currentColor(q, "title") &&
      next.target === "title",
  );
});

test("poster nouns and positional feature references override a previous title", () => {
  for (const prompt of [
    "大图放错产品了，我截图给你",
    "这张图片不对，我来截一张",
    "hero image is the wrong product, I'll send a screenshot",
  ]) {
    assert.deepEqual(
      interpret(p, prompt, "title", "title"),
      { kind: "product", target: "product", capture: true },
      prompt,
    );
  }
  for (const name of ["hero image", "图片", "主图", "product photo"])
    assert.deepEqual(interpret(p, name, undefined, "title"), {
      kind: "product",
      target: "product",
      capture: false,
    });
  assert.deepEqual(interpret(p, "左边的icon换成羽毛", undefined, "title"), {
    kind: "choose",
    targets: ["icon1", "icon2", "icon3"],
  });
  assert.deepEqual(
    interpret(p, "左边的卖点改成『hero image』", undefined, "title"),
    { kind: "choose", targets: ["caption1", "caption2", "caption3"] },
  );
  for (const [raw, target] of [
    ["左边中间的icon换成羽毛", "icon2"],
    ["第三行卖点改成『轻装出发』", "caption3"],
    ["把折起即平板的图标换成电池", "icon2"],
    ["左上角的图标换成星形", "icon1"],
  ]) {
    assert.deepEqual(
      interpret(p, raw, undefined, "title"),
      { kind: "legacy", target },
      raw,
    );
  }
  assert.equal(
    interpret(p, "主标题写成『大图放错产品了，我截图给你』").kind,
    "legacy",
  );
});

test("landmarks, replacement copy and capture exclusions keep their own scope", () => {
  assert.deepEqual(
    interpret(p, "标题下方的大图放错了，我截图给你", undefined, "title"),
    { kind: "product", target: "product", capture: true },
  );
  assert.deepEqual(interpret(p, "大图放错产品，暂不截图", undefined, "title"), {
    kind: "product",
    target: "product",
    capture: false,
  });
  assert.deepEqual(
    interpret(p, "左边图标下面的文字换成『主图』", undefined, "title"),
    { kind: "choose", targets: ["caption1", "caption2", "caption3"] },
  );
});

test("specific background colour and independent undo across palette changes", () => {
  const command = "把海报背景改成浅蓝色";
  assert.deepEqual(interpret(p, command, "title"), {
    kind: "style",
    target: "background",
    property: "color",
    value: "#A5D8FF",
    open: true,
  });
  assert.deepEqual(
    interpret(p, "背景，不对，标题改成红色", undefined, "background"),
    {
      kind: "style",
      target: "title",
      property: "color",
      value: "#C92A2A",
      open: true,
    },
  );
  const q = applyAdjustment(
    applyAdjustment(
      p,
      { id: "bg", target: "background", property: "color", prompt: command },
      "#A5D8FF",
    ),
    {
      id: "scheme",
      target: "background",
      property: "palette",
      prompt: "换配色",
    },
    "warm",
  );
  assert.equal(
    adjustmentForHistory(q, "background", false, false, true)?.id,
    "bg",
  );
  assert.equal(
    adjustmentForHistory(q, "background", false, true)?.id,
    "scheme",
  );
});

test("a same-clause target correction does not apply the abandoned colour", () => {
  const text = "把背景改成浅蓝色，不对，把标题改成红色";
  assert.deepEqual(editClauses(text), [text]);
  assert.deepEqual(interpret(p, text), {
    kind: "style",
    target: "title",
    property: "color",
    value: "#C92A2A",
    open: true,
  });
});

test("printed copy, badge colour roles, material and background have distinct edit routes", () => {
  for (const [raw, target, property, value] of [
    [
      "把最下面的‘点击主页了解更多’改成‘预约体验’",
      "footer",
      "text",
      "预约体验",
    ],
    ["把第二个标签的底色换成蓝色", "tag2", "fill", "#356FE4"],
    ["把第二个标签的描边换成红色", "tag2", "stroke", "#C92A2A"],
    ["顶部产品名改成『MateBook Fold』", "brand", "text", "MateBook Fold"],
    ["右下角标换成『概念稿』", "mark", "text", "概念稿"],
    ["背景换成曜石黑，保留柔和高光", "background", "color", "#182431"],
  ]) {
    const result = interpret(p, raw, "product");
    assert.ok(result.kind === "style", raw);
    assert.deepEqual(
      [result.target, result.property, result.value],
      [target, property, value],
      raw,
    );
  }
});
