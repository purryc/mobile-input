import test from "node:test";
import assert from "node:assert/strict";
import {
  editClauses,
  editTarget,
  replacementValue,
  featureTrack,
  titleValue,
  isFoldPoster,
  recordEdit,
  createPoster,
} from "./workbuddy-poster";
test("poster routing preserves ordinary deliverables and title punctuation", () => {
  assert.equal(isFoldPoster("帮我做一张华为折叠 PC 的宣传海报"), true);
  for (const text of [
    "写一份折叠PC宣传海报的报告",
    "做一张风景图",
    "介绍折叠电脑，不用生成海报",
  ])
    assert.equal(isFoldPoster(text), false);
  const text =
    "把标题改成『展开，电脑也能这样用！』中间这台电脑也换掉我来截一张";
  const parts = editClauses(text);
  assert.equal(parts.length, 2);
  assert.deepEqual(editClauses("标题用蓝色，副标题小一点，产品图保持不变。"), [
    "标题用蓝色",
    "副标题小一点",
    "产品图保持不变。",
  ]);
  assert.deepEqual(editClauses("中间这台电脑也换掉，我来截一张。"), [
    "中间这台电脑也换掉，我来截一张。",
  ]);
  assert.equal(titleValue(parts[0]), "展开，电脑也能这样用！");
  assert.equal(titleValue("把标题改成『展开"), "");
  assert.equal(titleValue("把标题改成"), "");
});
test("a new edit after undo branches only that object's history", () => {
  const p = createPoster("华为折叠PC海报，标题是「展开」。");
  const t = recordEdit(p.title, "旧版", "改标题");
  const alternate = recordEdit({ ...t, index: 0 }, "新版", "再改标题");
  assert.deepEqual(
    alternate.entries.map((r) => r.value),
    ["展开", "新版"],
  );
  assert.equal(p.product.index, 0);
});

test("explicit rows override pointing without interpreting the new copy as an object", () => {
  assert.equal(editTarget("把第二行卖点改成『主标题』", "icon3"), "caption2");
  assert.equal(editTarget("把第三枚图标换成羽毛", "caption2"), "icon3");
  assert.equal(editTarget("把这行改成『折叠随行』", "caption2"), "caption2");
  assert.equal(replacementValue("把这行改成『折叠随行』"), "折叠随行");
  assert.equal(replacementValue("把这行改成『折叠"), "");
});
test("old poster records expose independent original features without a migration", () => {
  const legacy = createPoster("旧海报");
  assert.equal(legacy.features, undefined);
  assert.equal(featureTrack(legacy, "caption2").entries[0].value, "折起即平板");
  const icon = recordEdit(featureTrack(legacy, "icon3"), "羽毛", "换成羽毛");
  const edited = { ...legacy, features: { icon3: icon } };
  assert.equal(featureTrack(edited, "caption3").entries[0].value, "轻薄随身带");
  assert.equal(featureTrack(legacy, "icon3").index, 0);
});
