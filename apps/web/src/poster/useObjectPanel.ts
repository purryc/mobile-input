import { useState, useLayoutEffect, type RefObject } from "react";
import { contentBounds, contentRects, placeMouseChip } from "./canvasPlacement";

type Bounds = Pick<DOMRect, "left" | "top" | "right" | "bottom">;

type Point = { x: number; y: number };

function placeBesideObject(area: DOMRect, box: Bounds, width: number, height: number, steps?: DOMRect, point?: Point, nearbyText: Bounds[] = []) {
  const gap = 6;
  const x = (left: number) => Math.max(area.left + 8, Math.min(left, area.right - width - 8));
  const y = (top: number) => Math.max(area.top + 8, Math.min(top, area.bottom - height - 8));
  // Only use the activation point if it belongs to the resolved object.
  const pointed = point && point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
  const at = pointed ? point : { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
  const mid = x(at.x - width / 2);
  const side = y(at.y - Math.min(height / 2, 18));
  const choices = [
    { left: x(box.right + gap), top: side },
    { left: x(box.left - width - gap), top: side },
    { left: mid, top: y(box.bottom + gap) },
    { left: mid, top: y(box.top - height - gap) },
  ];
  if (steps) {
    for (const left of [x(box.right + gap), x(box.left - width - gap)]) {
      choices.push({left, top:y(steps.bottom + gap)});
    }
  }
  const distance = ({left, top}: typeof choices[number]) =>
    Math.hypot(Math.max(left-at.x,at.x-left-width,0),Math.max(top-at.y,at.y-top-height,0));
  function overlap({left, top}: typeof choices[number], rect: Bounds) {
    return Math.max(0, Math.min(left + width, rect.right + gap) - Math.max(left, rect.left - gap))
      * Math.max(0, Math.min(top + height, rect.bottom + gap) - Math.max(top, rect.top - gap));
  }
  const best = choices.reduce((a, b) => {
    const difference = overlap(a, box) - overlap(b, box);
    if (difference !== 0) return difference > 0 ? b : a;
    if (steps && overlap(a, steps) !== overlap(b, steps))
      return overlap(a, steps) > overlap(b, steps) ? b : a;
    if (nearbyText.length) {
      const obstructs = (choice: typeof a) => nearbyText.some(rect => overlap(choice, rect) > 0);
      if (obstructs(a) !== obstructs(b)) return obstructs(a) ? b : a;
    }
    // Named targets have no pointer origin. Prefer a free side in that case.
    if (!pointed) {
      const onSide = ({left}: typeof a) => left + width <= box.left || left >= box.right;
      if (onSide(a) !== onSide(b)) return onSide(a) ? a : b;
    }
    return distance(a) > distance(b) + 0.5 ? b : a;
  });
  // In a narrow split view, keep the object visible and scroll the controls
  // inside the larger vertical space instead of covering the object.
  if (overlap(best, box) > 0) {
    const above = box.top - area.top - 8 - gap;
    const below = area.bottom - box.bottom - 8 - gap;
    if (Math.max(above, below) >= 140) {
      const top = below >= above ? box.bottom + gap : area.top + 8;
      return { left: mid, top, maxHeight: Math.max(above, below) };
    }
  }
  return { ...best, alignEnd: best.left + width <= box.left, maxHeight: area.bottom - gap - best.top };
}

// The panel and target share stage coordinates, including when the sidebar changes.
export function useObjectPanel(
  target: string,
  paper: RefObject<HTMLDivElement | null>,
  panel: RefObject<HTMLDivElement | null>,
  preferredWidth: number,
  layoutKey?: string,
  fitPanel = false,
  centered = false,
  pinAnchor = false,
  historyAnchor?: HTMLButtonElement,
  groupTargets?: string[],
  spot?: Point,
) {
  const [pos, setPos] = useState<{
    left: number; top: number; width: number; maxHeight: number; compact?: boolean; alignEnd?: boolean;
    transform?: string; flexDirection?: "column-reverse"; offset?: number;
  }>({
    left: 8,
    top: 8,
    maxHeight: 400,
    width: 320,
  });
  useLayoutEffect(() => {
    const host = paper.current,
      popup = panel.current;
    if (!host || !popup) return;
    const stage = host.closest(".pe-stage")!,
      anchor =
        host.querySelector(
          '[data-scene-id="' + target + '"],[data-target="' + target + '"]',
        ) ?? host;
    const workspace = stage.closest(".ld-workspace");
    const steps = workspace?.querySelector(".ld-steps");
    // While dragging a size slider the layer itself moves. Anchor to its
    // opening bounds relative to the slide so the slider stays under the pointer.
    const members = groupTargets?.length ? Array.from(host.querySelectorAll<HTMLElement>("[data-slide-object]"))
      .filter(node => groupTargets.some(key => key.endsWith("/" + node.dataset.slideObject))) : [];
    const mouseRow = workspace && fitPanel && !centered && !historyAnchor && target !== "background"
      && window.matchMedia("(any-pointer: fine)").matches && popup.querySelector(".pe-object-chip-anchor")
      ? popup.querySelector<HTMLElement>(".pe-object-chip-row") : null;
    const bounds = () => mouseRow ? contentBounds([anchor,...members]) : members.reduce<Bounds>((box,node) => {
      const rect = node.getBoundingClientRect();
      return {left:Math.min(box.left,rect.left), top:Math.min(box.top,rect.top),
        right:Math.max(box.right,rect.right), bottom:Math.max(box.bottom,rect.bottom)};
    },anchor.getBoundingClientRect());
    const initial = bounds(), base = host.getBoundingClientRect();
    function layout() {
      if (historyAnchor) {
        // Reopening a material from compact history replaces its value with
        // the new waiting step. Keep the widget below that single visible row.
        const origin = historyAnchor.isConnected ? historyAnchor :
          workspace?.querySelector(".ld-steps[data-collapsed] .ld-step-line");
        if (!origin) return;
        const trigger = origin.getBoundingClientRect();
        const width = Math.min(preferredWidth, window.innerWidth - 16);
        const left = Math.max(8, Math.min(trigger.left + (trigger.width - width) / 2, window.innerWidth - width - 8));
        const top = trigger.bottom + 8;
        setPos({left, top, width, maxHeight: window.innerHeight - top - 8});
        return;
      }
      const canvas = host!.getBoundingClientRect(), area = stage.getBoundingClientRect();
      const box = pinAnchor && base.width && base.height ? {
        left:canvas.left+(initial.left-base.left)*canvas.width/base.width,
        right:canvas.left+(initial.right-base.left)*canvas.width/base.width,
        top:canvas.top+(initial.top-base.top)*canvas.height/base.height,
        bottom:canvas.top+(initial.bottom-base.top)*canvas.height/base.height,
      } : bounds();
      const right = target === "background" ? canvas.right : box.right;
      const rightSpace = Math.floor(area.right - right - 16);
      if (mouseRow && area.width > 16 && area.height > 16) {
        const point = spot && {x: canvas.left + spot.x * canvas.width, y: canvas.top + spot.y * canvas.height};
        const lines = Array.from(host!.querySelectorAll<HTMLElement>(".ld-text[data-slide-object]"))
          .filter(node => node !== anchor && !members.includes(node) && !node.hasAttribute("data-transparent"))
          .flatMap(contentRects);
        const body = popup!.querySelector(".pe-widget-body");
        setPos(placeMouseChip(area, box, Math.min(preferredWidth, area.width - 16),
          mouseRow.getBoundingClientRect(), body?.scrollHeight ?? 0, lines, steps?.getBoundingClientRect(), point));
        return;
      }
      // A closed chip can be much narrower than its panel. Measure the visible
      // row so placing it on the left does not reserve an entire widget width.
      const row = fitPanel && layoutKey==="false" && !centered
        ? popup!.querySelector<HTMLElement>(".pe-object-chip-row") : null;
      const chipWidth = row && row.childElementCount===1 && row.firstElementChild?.classList.contains("pe-object-chip-anchor")
        ? Math.ceil(Math.max(row.scrollWidth, row.getBoundingClientRect().width)) : 0;
      const width = Math.min(
        chipWidth || preferredWidth,
        area.width - 16,
        target === "product" && rightSpace >= 248 ? rightSpace : preferredWidth,
      );
      if (centered) {
        // Keep the page heading visible when presenting an in-canvas scanner.
        const heading = host!.querySelector('[data-role="title"]')?.getBoundingClientRect();
        const half = Math.min(popup!.offsetHeight, area.height - 16) / 2;
        const middle = area.top + area.height / 2;
        const top = heading
          ? Math.min(area.bottom - 8 - half, Math.max(middle, heading.bottom + 8 + half))
          : middle;
        setPos({left: area.left + (area.width - width) / 2, top,
          width, maxHeight: Math.max(100, area.height - 16)});
        return;
      }
      const floor = area.bottom - 8;
      const body = popup!.querySelector(".pe-widget-body");
      const height = Math.min(
        fitPanel
          ? Math.max(
              popup!.scrollHeight,
              body ? body.scrollHeight + (popup!.firstElementChild?.getBoundingClientRect().height ?? 0) + 8 : 0,
            )
          : popup!.scrollHeight || 240,
        floor - area.top - 12,
      );
      // The page map and history occupy opposite sides of a mini-program canvas.
      // Dock the color widget in the free gutter, leaving the page visible.
      if (target === "background" && host!.querySelector('[data-platform="mini"]') &&
          body?.querySelector(".ic-agent-color-body")) {
        const gutter = Math.floor(canvas.left - area.left - 20);
        if (gutter >= 240) {
          const w = Math.min(width, gutter);
          const top = Math.max(area.top + 8, Math.min(floor - height, canvas.top + (canvas.height - height) / 2));
          setPos({left:canvas.left - w - 12, top, width:w, alignEnd:true, maxHeight:floor - top});
          return;
        }
      }
      if (fitPanel && target !== "background") {
        const point = spot && {x: canvas.left + spot.x * canvas.width, y: canvas.top + spot.y * canvas.height};
        // A full-width heading leaves no room on either side. Keep the next
        // line available for pointing when the chip fits above the heading.
        const nearbyText = row ? Array.from(host!.querySelectorAll<HTMLElement>(".ld-text[data-slide-object]"))
          .filter(node => node !== anchor && !members.includes(node))
          .map(node => node.getBoundingClientRect()) : [];
        const placement = placeBesideObject(area, box, width, height, steps?.getBoundingClientRect(), point, nearbyText);
        // Parameter panels repeat the name and value in their own controls.
        // Drop the redundant chip before clipping the actual controls.
        const compact = pinAnchor && height > placement.maxHeight;
        setPos({ ...placement, width, compact });
        return;
      }
      const beside = right + width + 16 <= area.right;
      const left =
        target === "background"
          ? Math.max(
              area.left + 8,
              Math.min(canvas.right - 56, area.right - width - 8),
            )
          : beside
            ? right + 8
            : Math.min(
                area.right - width - 8,
                Math.max(area.left + 8, box.left),
              );
      const top = Math.max(
        area.top + 8,
        Math.min(
          floor - (fitPanel || beside ? height : Math.min(height, 160)),
          target === "background"
            ? canvas.top + 12
            : beside
              ? box.top
              : box.bottom + 8,
        ),
      );
      setPos({ left, top, width, maxHeight: Math.max(100, floor - top) });
    }
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(stage);
    observer.observe(popup);
    if (popup.firstElementChild) observer.observe(popup.firstElementChild);
    observer.observe(host);
    observer.observe(anchor!);
    members.forEach(node => observer.observe(node));
    if (historyAnchor) observer.observe(historyAnchor);
    if (steps) observer.observe(steps);
    window.addEventListener("resize", layout);
    window.addEventListener("scroll", layout, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", layout);
      window.removeEventListener("scroll", layout, true);
    };
  }, [target, preferredWidth, layoutKey, paper, panel, fitPanel, centered, pinAnchor, historyAnchor, groupTargets, spot]);
  return pos;
}
