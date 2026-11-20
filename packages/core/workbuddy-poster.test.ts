import test from "node:test";
import assert from "node:assert/strict";
import {
  editClauses,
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
