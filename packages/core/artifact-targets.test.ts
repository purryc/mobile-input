import { test } from "node:test";
import assert from "node:assert/strict";
import { artifactTargets } from "./artifact-targets";
import { parseComponentReference } from "./artifact-parts";

test("a model-only adapter resolves cell addresses and repeated buttons without DOM or PPT roles", () => {
  const sheet = artifactTargets("sheet", [
    { id: "line-a", part: "cell", address: "B3", value: 120 },
    { id: "line-b", part: "cell", address: "B4", value: 90 },
  ]);
  const page = artifactTargets("form", [
    { id: "apply", part: "button", value: "申请" },
    { id: "save", part: "button", value: "保存" },
    { id: "name", part: "input", value: "姓名" },
  ]);
  assert.equal(sheet.label("line-a"), "单元格 B3");
  assert.equal(page.label("save"), "按钮 2");
  for (const registry of [sheet, page]) {
    for (const item of registry.items) {
      for (const english of [false, true]) {
        const label = registry.label(item.id, english)!;
        assert.equal(
          registry.resolve(parseComponentReference(label)!)?.id,
          item.id,
        );
      }
    }
  }
  assert.equal(page.resolve(parseComponentReference("按钮")!), undefined);
  assert.equal(
    page.resolve(parseComponentReference("按钮 3")!, "apply"),
    undefined,
  );
  assert.equal(
    sheet.resolve(parseComponentReference("单元格 B5")!, "line-b"),
    undefined,
  );
});
