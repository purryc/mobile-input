import { useCallback, useEffect, useRef, useState } from "react";
import type { SceneId } from "../../../../packages/core/poster-scene";

type Point = { x: number; y: number };
type Position = {
  point: Point;
  left: number;
  top: number;
  target?: SceneId;
  expanded: boolean;
};

function place(point: Point, width: number, bounds: DOMRect, object?: DOMRect) {
  const gap = 14;
  const left =
    point.x + gap + width <= bounds.right
      ? point.x + gap
      : point.x - gap - width;
  const top =
    point.y + gap + 48 <= bounds.bottom ? point.y + gap : point.y - gap - 48;
  const preferred = {
    left: Math.max(bounds.left, left),
    top: Math.max(bounds.top, top),
  };
  if (
    !object ||
    preferred.left >= object.right ||
    preferred.left + width <= object.left ||
    preferred.top >= object.bottom ||
    preferred.top + 48 <= object.top
  )
    return preferred;
  const alternatives = [
    { ...preferred, top: object.bottom + gap },
    { ...preferred, top: object.top - gap - 48 },
    { ...preferred, left: object.right + gap },
    { ...preferred, left: object.left - gap - width },
  ].filter(
    (p) =>
      p.left >= bounds.left &&
      p.left + width <= bounds.right &&
      p.top >= bounds.top &&
      p.top + 48 <= bounds.bottom,
  );
  const distance = (p: typeof preferred) =>
    Math.hypot(
      Math.max(p.left - point.x, 0, point.x - p.left - width),
      Math.max(p.top - point.y, 0, point.y - p.top - 48),
    );
  return alternatives.sort((a, b) => distance(a) - distance(b))[0] ?? preferred;
}

export function usePointerDock(enabled = true) {
  const paper = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<Position>();
  const current = useRef<Position | undefined>(undefined);
  const origin = useRef<Point | undefined>(undefined);
  const settled = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const composing = useRef(false);
  const update = useCallback((next?: Position) => {
    current.current = next;
    setPosition(next);
  }, []);
  const park = useCallback(() => {
    clearTimeout(timer.current);
    settled.current = false;
    origin.current = undefined;
    if (current.current) update();
  }, [update]);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!enabled) return;
      if (e.pointerType !== "mouse" || !paper.current || !dock.current) return;
      const el = e.target;
      if (!(el instanceof Element)) return;
      if (dock.current.contains(el)) {
        if (!current.current) origin.current = { x: e.clientX, y: e.clientY };
        return;
      }
      if (paper.current.dataset.sketching==="true") {park(); return;}
      if (el.closest(".pe-bubble,.pe-widget-pair,.pe-parked-bar")) return;
      const last = current.current;
      const x = e.clientX,
        y = e.clientY;
      if (!paper.current.contains(el)) {
        park();
        origin.current = { x, y };
        return;
      }
      // The short path to either end of a parked bar belongs to the bar as well.
      if (last && settled.current) {
        const r = dock.current.getBoundingClientRect();
        if (
          x >= Math.min(last.point.x, r.left) - 3 &&
          x <= Math.max(last.point.x, r.right) + 3 &&
          y >= Math.min(last.point.y, r.top) - 3 &&
          y <= Math.max(last.point.y, r.bottom) + 3
        )
          return;
      }
      if (last?.expanded || composing.current || e.buttons) return;
      const point = { x, y };
      if (!origin.current) {
        origin.current = point;
        return;
      }
      if (!last && Math.hypot(x - origin.current.x, y - origin.current.y) <= 8)
        return;
      const bounds = paper.current
        .closest(".pe-stage")!
        .getBoundingClientRect();
      let object = el.closest<SVGElement>("[data-target]");
      if (object?.dataset.target === "background" || !object) {
        let closest = 11;
        for (const item of paper.current.querySelectorAll<SVGElement>(
          '[data-target]:not([data-target="background"])',
        )) {
          const r = item.getBoundingClientRect();
          const distance = Math.hypot(
            Math.max(r.left - x, x - r.right, 0),
            Math.max(r.top - y, y - r.bottom, 0),
          );
          if (distance > 0 && distance < closest) {
            object = item;
            closest = distance;
          }
        }
      }
      const target = (el.closest<SVGElement>("[data-scene-id]")?.dataset.sceneId ??
        object?.dataset.target) as SceneId | undefined;
      clearTimeout(timer.current);
      settled.current = false;
      update({
        point,
        ...place(point, 28, bounds),
        target,
        expanded: false,
      });
      timer.current = setTimeout(() => {
        settled.current = true;
      }, 250);
    };
    const key = (e: KeyboardEvent) => {
      if (
        e.isComposing ||
        composing.current ||
        e.keyCode === 229 ||
        e.defaultPrevented
      )
        return;
      if (e.key === "Tab" || e.key === "Escape") park();
    };
    const exit = (e: PointerEvent) => {
      if (!e.relatedTarget) park();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerout", exit);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", park);
    window.addEventListener("blur", park);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerout", exit);
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", park);
      window.removeEventListener("blur", park);
    };
  }, [park, update]);

  function expand(target?: SceneId) {
    let last = current.current;
    if (target && paper.current && (!last || last.target !== target)) {
      const r = paper.current.querySelector(`[data-target="${target}"],[data-scene-id="${target}"]`)?.getBoundingClientRect();
      if (r) {
        const point = {x:r.left+r.width/2,y:r.top+r.height/2};
        last = {point, ...place(point,318,paper.current.closest(".pe-stage")!.getBoundingClientRect()),target,expanded:false};
      }
    }
    if (!last || last.expanded) return;
    expandAt(last.point, last.target);
  }
  function expandAt(point: Point, target?: SceneId) {
    if (!paper.current) return;
    const bounds = paper.current.closest(".pe-stage")!.getBoundingClientRect();
    const width = Math.min(318, window.innerWidth * 0.9);
    settled.current = true;
    update({point, ...place(point, width, bounds), target, expanded:true});
  }
  function collapse() {
    const last = current.current;
    if (last?.expanded) update({ ...last, expanded: false });
  }
  return {
    paper,
    dock,
    position,
    positionRef: current,
    park,
    expand,
    expandAt,
    collapse,
    composing,
  };
}
