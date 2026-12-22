import {
  changeSlideObject,
  groupSlideChanges,
  ownerKey,
  slideValue,
  type ActionStamp,
  type LiveDeck,
  type LiveSlide,
  type SlideObject,
  type SlideBox,
} from "./live-deck";

export type Ink = number[][][];
export const columnIds = ["step-picture1", "step-picture2", "step-picture3"];
export const columnNames = ["会前准备", "现场修改", "会后交付"];

export function inkBounds(strokes: Ink) {
  let left = 1,
    right = 0,
    top = 1,
    bottom = 0;
  for (const stroke of strokes)
    for (const [x, y] of stroke) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  return { left, right, top, bottom };
}

// The controls package stores normalized points with optional ink metadata.
export function scaleInk(strokes: Ink, factor: number) {
  if (!strokes.length || factor === 1) return strokes;
  const { left, right, top, bottom } = inkBounds(strokes);
  const axis = (min: number, max: number) => {
    const width = (max - min) * factor;
    const origin = Math.max(0, Math.min(1 - width, (min + max - width) / 2));
    return (value: number) => Math.max(0, Math.min(1, origin + (value - min) * factor));
  };
  const x = axis(left, right),
    y = axis(top, bottom);
  return strokes.map((stroke) => stroke.map(([a, b, ...ink]) => [x(a), y(b), ...ink]));
}

// Recognize three adjacent picture areas, even when each edge was drawn
// separately. Horizontal text marks underneath need not be equally long.
export function threeColumnSketch(strokes: Ink) {
  const { left, right, top, bottom } = inkBounds(strokes);
  const width = right - left,
    height = bottom - top;
  if (width < 0.15 || height < 0.06) return false;
  const boxes = strokes.filter((s) => s.length > 1).map((s) => inkBounds([s]));
  const bands = boxes
    .filter((b) => b.right - b.left >= width * 0.085 && b.right - b.left <= width * 0.57)
    .sort((a, b) => a.left - b.left);
  for (let i = 0; i < bands.length; i++) {
    const row = [bands[i]];
    for (const b of bands.slice(i + 1)) {
      const last = row[row.length - 1];
      if (Math.abs(b.top - row[0].top) > height * 0.34 || b.left < last.right - width * 0.055) continue;
      row.push(b);
      if (row.length === 3 && b.right - row[0].left > width * 0.62) return true;
    }
  }
  // A connected grid may be drawn in one stroke or with two vertical dividers.
  const crossings: number[] = [];
  const mid = top + height * 0.35;
  for (const s of strokes)
    for (let i = 1; i < s.length; i++) {
      const [x, y] = s[i - 1],
        [u, v] = s[i];
      if (y < mid === v < mid || Math.abs(u - x) > Math.abs(v - y)) continue;
      const at = (x + ((u - x) * (mid - y)) / (v - y) - left) / width;
      if (!crossings.some((n) => Math.abs(n - at) < 0.08)) crossings.push(at);
    }
  const joined = boxes.some((b) => b.right - b.left >= width * 0.72);
  return (
    (joined || crossings.length >= 5) &&
    crossings.length >= 4 &&
    crossings.some((n) => n > 0.16 && n < 0.48) &&
    crossings.some((n) => n > 0.52 && n < 0.84)
  );
}

export function isRowSample(page: LiveSlide) {
  return (
    page.id === "closing" &&
    page.theme === "dark-product" &&
    columnIds.every((_, i) => page.objects.some((o) => o.id === "step-title" + (i + 1)))
  );
}

function slot(id: string, i: number): SlideObject {
  const box = { x: 64 + i * 392, y: 274, width: 368, height: 160 };
  return {
    id,
    role: "product",
    type: "image",
    label: columnNames[i] + "配图",
    size: 0,
    groupId: "step" + (i + 1),
    aliases: [columnNames[i] + "配图", "第" + "一二三"[i] + "张图"],
    index: 0,
    version: 0,
    entries: [
      {
        id: "initial",
        kind: "image",
        prompt: "",
        at: 0,
        value: { box, hidden: true, color: "#F4F1EC", imageFit: "cover" },
      },
    ],
  };
}

export function arrangeColumns(deck: LiveDeck, page: LiveSlide, prompt: string, stamp: ActionStamp) {
  if (deck.source === "generated" || !isRowSample(page)) return deck;
  // Retain the hidden base for undo and reuse IDs after a redraw.
  const missing = columnIds.map(slot).filter((s) => !page.objects.some((o) => o.id === s.id));
  const base = {
    ...deck,
    pages: deck.pages.map((p) => (p.id === page.id ? { ...p, objects: [...p.objects, ...missing] } : p)),
  };
  let next = base;
  function move(id: string, box: SlideBox) {
    next = changeSlideObject(next, ownerKey(page.id, id), { box }, prompt, "layout");
  }
  for (const [i, id] of columnIds.entries()) {
    const n = i + 1,
      x = 64 + i * 392;
    next = changeSlideObject(
      next,
      ownerKey(page.id, id),
      { hidden: false, box: slot(id, i).entries[0].value.box },
      prompt,
      "layout",
    );
    move("step-number" + n, { x, y: 445, width: 65, height: 60 });
    move("step-title" + n, { x: x + 70, y: 450, width: 297, height: 51 });
    move("step-detail" + n, { x, y: 505, width: 368, height: 73 });
    move("step-output" + n, { x, y: 578, width: 368, height: 30 });
  }
  return groupSlideChanges(base, next, page.id, stamp, "layout");
}

export function fillColumnPictures(deck: LiveDeck, page: LiveSlide, urls: string[], stamp: ActionStamp) {
  if (
    deck.source === "generated" ||
    !isRowSample(page) ||
    urls.length !== 3 ||
    !urls.every(Boolean) ||
    !columnIds.every((id) => page.objects.some((o) => o.id === id && !slideValue(o).hidden))
  )
    return deck;
  let next = deck;
  for (const [i, id] of columnIds.entries()) {
    next = changeSlideObject(
      next,
      ownerKey(page.id, id),
      {
        src: urls[i],
        imageFit: i === 2 ? "contain" : "cover",
        outline: undefined,
        imageViewport: undefined,
        imageWidth: undefined,
        imageHeight: undefined,
      },
      "确认三列配图",
      "image",
    );
  }
  return groupSlideChanges(deck, next, page.id, stamp, "pictures", "三列配图", columnIds);
}
