import { test } from "node:test";
import assert from "node:assert/strict";
import {
  editResultByName,
  markdownPart,
  documentTargets,
  updateMarkdown,
} from "./artifact-result-edit";
import { markdownUnits } from "./markdown-selection";
import { artifactPartNames } from "./artifact-parts";
import type { DemoOutput } from "./workbuddy-demo-generation";

const doc = {
  kind: "document" as const,
  markdown:
    "# 主\n## 副\n### 小\n段落甲\n段落乙\n|名称|内容|\n|---|---|\n|标题|数据|",
};
function edit(input: DemoOutput, prompt: string) {
  const result = editResultByName(input, prompt);
  assert.ok(
    result && "next" in result && result.next.kind === "document",
    prompt,
  );
  return result.next;
}

test("document component ordinals address content and style and preserve table structure", () => {
  const units = markdownUnits(doc.markdown);
  for (const [i, unit] of units.entries()) {
    const part = markdownPart(unit);
    const group = units.filter((u) => markdownPart(u) === part);
    const name =
      artifactPartNames[part][0] +
      (group.length === 1 ? "" : " " + (1 + group.indexOf(unit)));
    const styled = edit(doc, name + "改为蓝色、微软雅黑");
    assert.deepEqual(styled.styles, {
      [i]: { color: "#2878D4", fontFamily: "Microsoft YaHei" },
    });
    const changed = edit(styled, "把" + name + "改成新的内容");
    assert.equal(markdownUnits(changed.markdown)[i].text, "新的内容");
    assert.deepEqual(changed.styles, styled.styles);
    const removed = edit(changed, "删除" + name);
    const values = units.map((u) => u.text);
    if (part === "cell") values[i] = "";
    else values.splice(i, 1);
    assert.deepEqual(
      markdownUnits(removed.markdown).map((u) => u.text),
      values,
    );
    assert.deepEqual(removed.styles, {});
  }
});
test("ambiguous or absent names cannot edit an unrelated document block", () => {
  for (const text of [
    "删除正文",
    "修改单元格为数据",
    "正文 4 改为红色",
    "删除注释",
  ])
    assert.ok("error" in editResultByName(doc, text)!, text);
  for (const text of [
    "帮我生成一份报告",
    "如何删除正文",
    "不要删除主标题",
    "请根据正文写一篇演讲稿",
  ])
    assert.equal(editResultByName(doc, text), undefined, text);
});

test("all displayed document labels round-trip, including list items and cells", () => {
  const value = { ...doc, markdown: doc.markdown + "\n- 甲\n2. 乙" };
  const registry = documentTargets(value);
  for (const item of registry.items) {
    for (const english of [true, false]) {
      const label = registry.label(item.id, english)!;
      assert.deepEqual(editResultByName(value, label), { locate: item.id });
      const edited = edit(
        value,
        english ? "Change " + label + " to blue" : label + "改成蓝色",
      );
      assert.equal(
        edited.blockIds![Number(Object.keys(edited.styles!)[0])],
        item.id,
        label,
      );
    }
  }
  assert.equal(registry.peers("listItem").length, 2);
  assert.equal(
    edit(value, "第二段改成更新").markdown.includes("段落甲\n更新"),
    true,
  );
});

test("a pending instruction follows its stable block through reorder but rejects deletion, edits or another scope", () => {
  const base = {
    kind: "document" as const,
    markdown: "甲\n乙\n丙",
    id: "doc-a",
  };
  const targets = documentTargets(base);
  const second = targets.items[1].id;
  const binding = { targets, pointedId: targets.items[0].id };
  const moved = { ...updateMarkdown(base, "丙\n甲\n新增\n乙"), id: base.id };
  const result = editResultByName(moved, "正文 2 改成蓝色", binding);
  assert.ok(result && "next" in result && result.next.kind === "document");
  assert.deepEqual(result.next.styles, { 3: { color: "#2878D4" } });
  assert.equal(result.next.blockIds?.[3], second);
  assert.deepEqual(editResultByName(moved, "正文 2"), {
    locate: targets.items[0].id,
  });
  for (const changed of [
    { ...moved, id: "other" },
    { ...updateMarkdown(base, "甲\n丙"), id: base.id },
    { ...updateMarkdown(base, "甲\n变更\n丙"), id: base.id },
    { ...result.next, id: base.id },
  ])
    assert.ok("error" in editResultByName(changed, "删除正文 2", binding)!);
});

test("deleting one duplicate preserves sibling identity, style and explicit pointing", () => {
  const base = { kind: "document" as const, markdown: "相同\n相同\n其他" };
  const before = edit(base, "正文 2 改成红色");
  const updated = edit(before, "删除正文 1");
  assert.equal(updated.blockIds![0], before.blockIds![1]);
  assert.equal(updated.styles![0].color, "#C92A2A");
  const binding = {
    targets: documentTargets(updated),
    pointedId: updated.blockIds![0],
  };
  const change = editResultByName(updated, "把这个改成新的文字", binding);
  assert.ok(change && "next" in change && change.next.kind === "document");
  assert.equal(change.next.markdown, "新的文字\n其他");
  assert.deepEqual(change.next.blockIds, updated.blockIds);
});
