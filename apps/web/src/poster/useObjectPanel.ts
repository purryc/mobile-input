import { useState, useLayoutEffect, type RefObject } from "react";
import type { PosterTarget } from "../../../../packages/core/workbuddy-poster";

// The panel and target share stage coordinates, including when the sidebar changes.
export function useObjectPanel(
  target: string,
  paper: RefObject<HTMLDivElement | null>,
  panel: RefObject<HTMLDivElement | null>,
  preferredWidth: number,
  layoutKey?: string,
  fitPanel = false,
  centered = false,
) {
  const [pos, setPos] = useState({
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
    function layout() {
      const box = anchor!.getBoundingClientRect(),
        canvas = host!.getBoundingClientRect(),
        area = stage.getBoundingClientRect();
      const right = target === "background" ? canvas.right : box.right;
      const rightSpace = Math.floor(area.right - right - 16);
      const width = Math.min(
        preferredWidth,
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
      const height = Math.min(
        fitPanel
          ? Math.max(
              popup!.scrollHeight,
              (popup!.querySelector(".pe-widget-body")?.scrollHeight ?? 0) +
                (popup!.firstElementChild?.getBoundingClientRect().height ??
                  0) +
                8,
            )
          : popup!.scrollHeight || 240,
        floor - area.top - 12,
      );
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
    observer.observe(host);
    observer.observe(anchor!);
    window.addEventListener("resize", layout);
    window.addEventListener("scroll", layout, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", layout);
      window.removeEventListener("scroll", layout, true);
    };
  }, [target, preferredWidth, layoutKey, paper, panel, fitPanel, centered]);
  return pos;
}
