import { splitSlideActions, resolveSlideIntent, slideTargetMention } from "../../tests/fixtures/legacy-edit-fixture";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createLiveDeck, upgradeLiveDeck } from "../../apps/web/src/presentation/seed";
import {
  arrangeColumns,
  columnIds,
  fillColumnPictures,
  inkBounds,
  scaleInk,
  threeColumnSketch,
} from "./slide-sketch";
import {
  changeSlideObject,
  deckSteps,
  findOwner,
  slideValue,
  undoSlideObject,
} from "./live-deck";

test("an explicit sketch wins over image count or direction without taking over copy or workflow scanning", () => {
  const d = createLiveDeck();
  const intent = (text: string) => resolveSlideIntent(text, d, "closing/step-title2");
  for (const text of [
    "我来画一下",
    "这个布局变成纵向的排列，我来画下布局",
    "我来画一下布局，上面加三张图片，下面是说明",
  ]) {
    assert.deepEqual(splitSlideActions(text), [text]);
    assert.equal(intent(text).kind, "sketch");
    assert.equal(intent(text).key, "closing/background");
  }
  assert.equal(intent("主标题改成我来画一下").kind, "text");
  assert.equal(intent("第五页加上我的手写流程").kind, "scan");
  assert.notEqual(intent("不要打开画笔").kind, "sketch");
});

test("uneven boxes and grids survive resizing, but incomplete sketches stay editable", () => {
  const marks = [
    [0.03, 0.21],
    [0.26, 0.58],
    [0.66, 0.94],
  ].map(([x, r]) => [
    [x, 0.2, 0xff0000],
    [r, 0.19],
    [r, 0.5],
    [x, 0.55],
    [x, 0.2],
  ]);
  assert.ok(threeColumnSketch(marks));
  assert.ok(!threeColumnSketch(marks.slice(0, 2)));
  assert.ok(!threeColumnSketch([marks[0], marks[2]]));
  assert.ok(
    !threeColumnSketch([
      [
        [0.1, 0.2],
        [0.8, 0.7],
      ],
    ]),
  );
  const small = scaleInk(marks, 0.5);
  assert.equal(small[0][0][2], 0xff0000);
  assert.ok(threeColumnSketch(small));
  const b = inkBounds(small);
  assert.ok(Math.abs(b.right - b.left - 0.455) < 1e-6);
  assert.ok(
    threeColumnSketch([
      [
        [0.1, 0.3],
        [0.9, 0.3],
        [0.9, 0.8],
        [0.1, 0.8],
        [0.1, 0.3],
      ],
      [
        [0.34, 0.3],
        [0.34, 0.8],
      ],
      [
        [0.6, 0.3],
        [0.6, 0.8],
      ],
    ]),
  );
});

test("upgrade preserves edited P4, then layout, pictures and individual edits remain independent", () => {
  const old = createLiveDeck();
  old.templateRevision = 2;
  const key = "closing/step-title2";
  slideValue(findOwner(old, key).object!).box.x = 511;
  assert.equal(slideValue(findOwner(upgradeLiveDeck(old), key).object!).box.x, 190);
  const edited = changeSlideObject(old, key, { text: "现场讨论" }, "修改", "text");
  const d = upgradeLiveDeck(edited);
  assert.deepEqual(d.pages[3], edited.pages[3]);
  const column = arrangeColumns(d, d.pages[3], "重排", { id: "grid", at: Date.now() + 1 });
  assert.equal(slideValue(findOwner(column, key).object!).text, "现场讨论");
  assert.equal(column.pages.length, 5);
  assert.deepEqual(column.pages[0], d.pages[0]);
  assert.equal(fillColumnPictures(column, column.pages[3], ["a", "b"], { id: "bad", at: 3 }), column);
  const done = fillColumnPictures(column, column.pages[3], ["a", "b", "c"], {
    id: "photos",
    at: Date.now() + 2,
  });
  assert.equal(deckSteps(done).length, 3);
  const targets = columnIds.map((id) => "closing/" + id);
  for (const [i, target] of targets.entries()) {
    assert.equal(resolveSlideIntent("图片" + (i + 1) + "旋转30度", done, "closing/").key, target);
    assert.equal(slideValue(findOwner(done, target).object!).src, "abc"[i]);
  }
  const slots = undoSlideObject(done, targets[1], -1);
  assert.ok(targets.every((k) => !slideValue(findOwner(slots, k).object!).src));
  const original = undoSlideObject(slots, key, -1);
  assert.equal(slideValue(findOwner(original, key).object!).box.x, 511);
  assert.ok(targets.every((k) => slideValue(findOwner(original, k).object!).hidden));
});
