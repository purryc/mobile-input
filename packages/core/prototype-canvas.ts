import { illustration } from "./prototype-illustration";
import type {
  SlideBox,
  LiveDeck,
  LiveSlide,
  SlideObject,
  SlideRole,
} from "./live-deck";
import { readPrototype, type Prototype } from "./workbuddy-prototype";

// One model for editing, thumbnails, and interactive preview. Geometry is in
// design pixels, with the same 720-unit height as the presentation canvas.
export function createPrototypeDeck(
  input: Prototype,
  prompt: string,
): LiveDeck {
  const { brand, accent, screens, platform, art } = readPrototype(input);
  const mini = platform === "mini",
    width = mini ? 360 : 1280,
    edge = mini ? 22 : 58;
  const palette = art?.theme ?? "mist";
  const dark = palette === "ink";
  const paper = dark ? "#131A24" : palette === "linen" ? "#F9F5EB" : "#F7F9F8";
  const ink = dark ? "#FBF8F1" : palette === "linen" ? "#292520" : "#132725";
  const muted = dark ? "#B7C2D0" : palette === "linen" ? "#655D51" : "#516461";
  const match =
    typeof input.photo === "string" &&
    input.photo.match(
      /^data:(image\/(?:png|webp|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/,
    );
  const photo = match && match[2].length <= 5_000_000 ? input.photo : undefined;
  const pages: LiveSlide[] = screens.map((screen, i) => {
    const objects: SlideObject[] = [];
    const media = i === 0 && art?.medium !== "none";
    const inner = (mini ? 360 : media ? 658 : 1280) - edge * 2;
    function add(
      id: string,
      role: SlideRole,
      label: string,
      text: string,
      x: number,
      y: number,
      w: number,
      h: number,
      size: number,
      color = ink,
      weight = 500,
      component?: SlideObject["component"],
    ) {
      const type =
        role === "background"
          ? "background"
          : role === "product"
            ? "image"
            : role.startsWith("icon")
              ? "icon"
              : "text";
      const control = component === "input" || component === "button";
      objects.push({
        canvasWidth: width,
        id,
        role,
        label,
        type,
        component,
        size,
        index: 0,
        version: 0,
        tag:
          type === "text"
            ? role === "title"
              ? "h1"
              : component === "heading"
                ? "h2"
                : "p"
            : undefined,
        style: {
          weight,
          lineHeight: 1.3,
          align: component === "button" ? "center" : "left",
        },
        entries: [
          {
            id: crypto.randomUUID(),
            kind:
              type === "icon" || type === "image"
                ? type
                : type === "background"
                  ? "color"
                  : "text",
            prompt: "",
            at: 0,
            value: {
              text,
              color,
              box: { x, y, width: w, height: h },
              ...(control
                ? {
                    "corner-radius": mini ? 13 : 16,
                    "stroke-width": component === "button" ? 0 : 1,
                  }
                : {}),
            },
          },
        ],
      });
    }
    add("background", "background", "背景", "", 0, 0, width, 720, 0, paper);
    const form = screen.layout === "form";
    const choice = screen.layout === "cards";
    const split = !mini && !media;
    const lead = split ? 484 : inner;
    const markSize = mini ? 26 : 38;
    add(
      "brand-mark",
      "icon1",
      "品牌标志",
      "品牌标志",
      edge,
      mini ? 16 : 35,
      markSize,
      markSize,
      0,
      accent,
    );
    const lockup = objects.at(-1)!;
    lockup.aliases = ["品牌标志", "logo", "标志"];
    add(
      "brand",
      "eyebrow",
      "品牌",
      brand,
      edge + markSize + (mini ? 7 : 12),
      mini ? 14 : 31,
      lead - markSize - 14,
      mini ? 30 : 46,
      mini ? 16 : 23,
      ink,
      700,
    );
    if (media) {
      add(
        "product",
        "product",
        "图片",
        "",
        mini ? 0 : 658,
        mini ? 58 : 0,
        mini ? 360 : 622,
        mini ? 190 : 720,
        0,
        accent,
      );
      const hero = objects.at(-1)!;
      hero.aliases = ["主图", "配图", "头图", "封面图", "插画", "大图"];
      const value = hero.entries[0].value;
      value.src = photo ?? illustration(art?.motif ?? "orbit", accent);
      value.imageFit = "cover";
    }
    const titleY = mini ? (media ? 265 : 85) : split ? 205 : 111;
    const titleH = mini ? 42 : split ? 145 : 78;
    add(
      "title",
      "title",
      "主标题",
      screen.title,
      edge,
      titleY,
      lead,
      titleH,
      mini ? 27 : split ? 53 : 50,
      ink,
      750,
    );
    add(
      "subtitle",
      "subtitle",
      "副标题",
      screen.subtitle,
      edge,
      titleY + titleH + (mini ? 1 : 5),
      lead,
      mini ? 38 : split ? 92 : 58,
      mini ? 14 : 20,
      muted,
      400,
    );
    const panels: SlideBox[] = [];
    const n = screen.items.length;
    const x = split ? 650 : edge;
    const w = split ? width - x - edge : inner;
    const top = mini ? (media ? 360 : 208) : split ? 136 : 274;
    const bottom = mini ? 602 : split ? 536 : 566;
    const rowHeight = Math.min(
      (bottom - top) / n,
      mini ? (form ? 125 : 96) : form ? 145 : 116,
    );
    screen.items.forEach(({ label, detail, icon, binding }, j) => {
      const key = j + 1,
        y = top + j * rowHeight;
      panels.push({ x, y, width: w, height: rowHeight });
      const center = y + rowHeight / 2;
      const iconSize = mini ? 25 : 32;
      if (!form)
        add(
          "symbol-" + key,
          ("icon" + key) as SlideRole,
          "图标 " + (key + 1),
          icon,
          x + (mini ? 1 : 4),
          center - iconSize / 2,
          iconSize,
          iconSize,
          0,
          accent,
        );
      const tx = form ? x : x + (mini ? 40 : 60);
      const tw = w - (tx - x) - (choice && binding ? (mini ? 28 : 42) : 0);
      add(
        "heading-" + key,
        "detail",
        "小标题 " + key,
        label,
        tx,
        form ? y + 2 : center - (mini ? 24 : 34),
        tw,
        mini ? 24 : 34,
        mini ? 16 : 23,
        ink,
        650,
        "heading",
      );
      if (choice) objects.at(-1)!.binding = binding;
      add(
        "detail-" + key,
        "detail",
        form ? "输入框 " + key : "说明 " + key,
        detail,
        tx,
        form ? y + (mini ? 31 : 45) : center + 1,
        tw,
        form
          ? Math.min(rowHeight - (mini ? 37 : 54), mini ? 52 : 64)
          : mini
            ? 26
            : 32,
        mini ? 13 : 17,
        muted,
        400,
        form ? "input" : "detail",
      );
      if (!choice) objects.at(-1)!.binding = binding;
    });
    add(
      "action",
      "detail",
      "按钮",
      screen.action,
      split ? x : edge,
      mini ? 630 : split ? 566 : 605,
      w,
      mini ? 56 : 66,
      mini ? 17 : 21,
      accent,
      650,
      "button",
    );
    objects.at(-1)!.entries[0].value["corner-radius"] = mini ? 28 : 33;
    return {
      id: "screen-" + (i + 1),
      name: screen.title,
      theme: "generated",
      objects,
      prototype: {
        panels,
        palette,
        mark: art?.mark,
        platform,
        layout: screen.layout,
        destination: screen.destination,
        accent,
      },
    };
  });
  return {
    id: crypto.randomUUID(),
    source: "generated",
    version: 1,
    pages,
    currentPageId: pages[0].id,
    drafts: {},
    messages: [{ id: crypto.randomUUID(), role: "user", text: prompt }],
  };
}
