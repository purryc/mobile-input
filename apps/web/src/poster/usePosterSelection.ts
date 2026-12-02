import { useRef, useState, type PointerEvent, type RefObject } from "react";
import type { Box, SceneId } from "../../../../packages/core/poster-scene";

type Point = { x: number; y: number };
export type SelectionOwner = `selection:${string}`;
export type PosterSelection = { id: SelectionOwner; box: Box; targets: SceneId[] };

export function usePosterSelection(
  paper: RefObject<HTMLDivElement | null>,
  canStart: () => boolean,
  start: () => void,
  adopt: (selection: PosterSelection, point: Point) => void,
) {
  const gesture = useRef<{ pointer: number; start: Point; captured: boolean }>(undefined);
  const dragged = useRef(false);
  const [marquee, setMarquee] = useState<Box>();

  function boxBetween(first: Point, last: Point): Box {
    return { x: Math.min(first.x, last.x), y: Math.min(first.y, last.y),
      width: Math.abs(last.x - first.x), height: Math.abs(last.y - first.y) };
  }
  function localBox(box: Box, bounds: DOMRect): Box {
    return {
      x: (box.x - bounds.x) / bounds.width * 720,
      y: (box.y - bounds.y) / bounds.height * 960,
      width: box.width / bounds.width * 720,
      height: box.height / bounds.height * 960,
    };
  }
  function position(event: PointerEvent<HTMLDivElement>, bounds: DOMRect) {
    return { x: Math.max(bounds.left, Math.min(bounds.right, event.clientX)),
      y: Math.max(bounds.top, Math.min(bounds.bottom, event.clientY)) };
  }
  function cancel() {
    if (!gesture.current) return;
    gesture.current = undefined;
    setMarquee(undefined);
  }
  function down(event: PointerEvent<HTMLDivElement>) {
    dragged.current = false;
    if (event.button !== 0 || event.pointerType !== "mouse" || !canStart() ||
        !(event.target as Element).closest(".pe-paint")) return;
    gesture.current = { pointer: event.pointerId, start: { x: event.clientX, y: event.clientY }, captured: false };
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (!active || active.pointer !== event.pointerId) return false;
    if (!(event.buttons & 1)) { cancel(); return false; }
    const bounds = event.currentTarget.getBoundingClientRect();
    const point = position(event, bounds);
    if (!active.captured) {
      if (Math.hypot(point.x - active.start.x, point.y - active.start.y) < 8) return false;
      dragged.current = true;
      active.captured = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      start();
    }
    setMarquee(localBox(boxBetween(active.start, point), bounds));
    return true;
  }
  function finish(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (active?.pointer !== event.pointerId) return;
    cancel();
    if (!active.captured || !paper.current) return;
    const bounds = paper.current.getBoundingClientRect();
    const point = position(event, bounds);
    const box = boxBetween(active.start, point);
    if (box.width < 3 || box.height < 3) return;
    const targets = new Set<SceneId>();
    for (const node of paper.current.querySelectorAll<SVGGraphicsElement>(
      '.pe-paint [data-target]:not([data-target="background"]), .pe-paint [data-scene-id]',
    )) {
      const id = (node.dataset.sceneId ?? node.dataset.target) as SceneId;
      const rect = node.getBoundingClientRect();
      const overlapX = Math.min(rect.right, box.x + box.width) - Math.max(rect.left, box.x);
      const overlapY = Math.min(rect.bottom, box.y + box.height) - Math.max(rect.top, box.y);
      if (overlapX > 0 && overlapY > 0 && overlapX * overlapY >= rect.width * rect.height * 0.25) targets.add(id);
    }
    const area = localBox(box, bounds);
    const identities = [...targets].sort();
    const key = identities.length ? identities.join(",") : [area.x, area.y, area.width, area.height].map(Math.round).join(",");
    adopt({ id: `selection:${key}`, targets: identities, box: area }, point);
  }
  return { marquee, dragged, down, move, finish, cancel };
}
