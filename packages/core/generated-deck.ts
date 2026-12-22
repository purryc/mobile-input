import { validateDeck, type DeckPage, type WebDeck } from "./web-deck.js";
import type {
  LiveDeck,
  LiveSlide,
  SlideObject,
  SlideValue,
  SlideRole,
} from "./live-deck.js";

type PhotoSource = { asset: { id: string; mime: string }; base64: string };
const box = (x: number, y: number, width: number, height: number) => ({
  x,
  y,
  width,
  height,
});
const bullet = /^\s*[-*•·]\s+/u;

function generatedPage(
  page: DeckPage,
  photos: Map<string, string>,
  index: number,
): LiveSlide {
  const objects: SlideObject[] = [];
  function add(
    id: string,
    role: SlideRole,
    label: string,
    type: SlideObject["type"],
    value: SlideValue,
    options: Partial<
      Pick<SlideObject, "size" | "style" | "aliases" | "tag">
    > = {},
  ) {
    objects.push({
      id,
      role,
      label,
      type,
      size: 0,
      ...options,
      index: 0,
      version: 0,
      entries: [
        {
          id: "initial",
          at: 0,
          kind: type === "background" ? "color" : type,
          prompt: "",
          value,
        },
      ],
    });
  }
  add("background", "background", "背景", "background", {
    color: page.background,
    box: box(0, 0, 1280, 720),
  });
  const lines = page.body
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const images = page.photoIds;
  const stack =
    images.length > 0 &&
    lines.length <= 4 &&
    (page.layout === "stack" ||
      page.layout === "full-image" ||
      page.layout === "cards");
  const narrow = images.length > 0 && !stack;
  const cover = page.layout === "cover";
  const left = narrow && page.layout === "image-left";
  const x = left ? 660 : 72,
    width = narrow ? 548 : 1136;
  const subtitle = page.subtitle?.trim();
  const header = page.label.trim();
  const size = cover ? 76 : narrow ? 48 : 56;
  let y = cover && !stack && lines.length <= 2 ? 140 : 52;
  if (header && header !== page.title.trim()) {
    add(
      "label",
      "eyebrow",
      "章节名",
      "text",
      { box: box(x, y, width, 36), color: page.primary, text: header },
      {
        tag: "p",
        size: 22,
        aliases: ["章节名", "章节标题", "页眉", "栏目名", "章节标签"],
        style: { weight: 650, lineHeight: 1.3, tracking: 1 },
      },
    );
    y += 50;
  }
  const units = Array.from(page.title).reduce(
    (sum, c) => sum + (c.charCodeAt(0) < 256 ? 0.56 : 1),
    0,
  );
  const twoLines = units * size > width;
  const titleHeight =
    cover && !stack ? (twoLines ? 178 : 106) : narrow && twoLines ? 124 : 90;
  add(
    "title",
    "title",
    "主标题",
    "text",
    {
      box: box(x, y, width, titleHeight),
      color: page.textColor,
      text: page.title,
    },
    { tag: "h1", size, style: { weight: 750, lineHeight: 1.14 } },
  );
  y += titleHeight + 10;
  if (subtitle) {
    add(
      "subtitle",
      "subtitle",
      "副标题",
      "text",
      { box: box(x, y, width, 66), color: page.textColor, text: subtitle },
      { tag: "h2", size: 32, style: { weight: 550, lineHeight: 1.25 } },
    );
    y += 80;
  }
  const end = stack ? y + Math.min(248, lines.length * 78) : 664;
  const cards =
    page.layout === "cards" &&
    !narrow &&
    !stack &&
    lines.length >= 2 &&
    lines.length <= 4;
  const rowHeight = (end - y) / Math.max(1, lines.length);
  lines.forEach((line, i) => {
    const list = bullet.test(line),
      n = i + 1;
    const b = cards
      ? box(
          x + (i * width) / lines.length,
          y + 42,
          width / lines.length - 30,
          Math.max(50, end - y - 48),
        )
      : box(
          x,
          y + i * rowHeight,
          width,
          Math.max(1, rowHeight - Math.min(12, rowHeight * 0.1)),
        );
    add(
      i ? "body-" + n : "body",
      "body",
      "第" + n + "段正文",
      "text",
      { box: b, text: line.replace(bullet, ""), color: page.textColor },
      {
        tag: list ? "li" : "p",
        size: cards ? 32 : cover ? 30 : 28,
        style: { lineHeight: 1.42, weight: 450 },
      },
    );
  });
  const px = stack || left ? 72 : 660,
    py = stack ? end + 14 : 56;
  const columns = stack ? images.length : images.length > 2 ? 2 : 1;
  const rows = Math.ceil(images.length / columns);
  images.forEach((id, i) => {
    const src = photos.get(id);
    if (!src) throw Error("幻灯片图片无法读取，请检查原始附件后重试");
    const w = ((stack ? 1136 : 548) + 16) / columns,
      h = (664 - py + 16) / rows;
    add(
      i ? "product-" + (i + 1) : "product",
      "product",
      images.length === 1 ? "图片" : "第" + (i + 1) + "张图片",
      "image",
      {
        color: page.primary,
        src,
        imageFit: page.photoFits?.[id] ?? page.imageFit,
        box: box(
          px + (i % columns) * w,
          py + Math.floor(i / columns) * h,
          w - 16,
          h - 16,
        ),
      },
      {
        aliases:
          columns > 1 && rows === 1
            ? [
                ...(i === 0 ? ["左图", "左边的图片"] : []),
                ...(i === columns - 1 ? ["右图", "右边的图片"] : []),
              ]
            : [],
      },
    );
  });
  if (page.notes.trim())
    add(
      "notes",
      "note",
      "讲稿",
      "text",
      { text: page.notes, color: page.textColor, box: box(0, 0, 0, 0) },
      { aliases: ["讲稿", "演讲备注", "演讲稿", "备注", "speaker notes"] },
    );
  // Keep model strings out of selectors and the page/object key separator.
  return {
    id: "slide-" + (index + 1),
    name: page.title || header,
    theme: "generated",
    objects,
  };
}

/** Materialize once per response. All later revisions belong to the saved Live deck. */
export function createGeneratedDeck(
  deck: WebDeck,
  prompt: string,
  sources: PhotoSource[],
): LiveDeck {
  if (!validateDeck(deck)) throw Error("演示内容不完整，请重试生成");
  const photos = new Map(
    sources
      .filter((s) => /^image\/(?:png|jpeg|webp)$/.test(s.asset.mime))
      .map((s) => [s.asset.id, "data:" + s.asset.mime + ";base64," + s.base64]),
  );
  const pages = deck.pages.map((page, i) => generatedPage(page, photos, i));
  return {
    version: 1,
    source: "generated",
    id: deck.id,
    pages,
    currentPageId: pages[0].id,
    drafts: {},
    messages: [
      { id: "prompt", role: "user", text: prompt },
      {
        id: "generated",
        role: "assistant",
        text: "已生成《" + deck.title + "》，共 " + pages.length + " 页。",
      },
    ],
  };
}
