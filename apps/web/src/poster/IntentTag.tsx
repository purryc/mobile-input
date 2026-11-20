import { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { PosterTarget } from "../../../../packages/core/workbuddy-poster";
export interface IntentFlight {
  id: number;
  target: PosterTarget;
  label: string;
  prompt: string;
  point?: { x: number; y: number };
}
export const tagTravelMs = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 420;

export function IntentTag({
  flight,
  style,
  finish,
}: {
  flight: IntentFlight;
  style?: CSSProperties;
  finish: (id: number) => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const onFinish = useRef(finish);
  onFinish.current = finish;
  useLayoutEffect(() => {
    const tag = ref.current;
    if (!tag) return;
    const marker = tag
      .closest(".pe-editor")
      ?.querySelector('[data-inline-id="' + flight.id + '"]');
    const source = flight.point || marker?.getBoundingClientRect();
    if (!source) {
      onFinish.current(flight.id);
      return;
    }
    const destination = tag.getBoundingClientRect();
    const origin =
      "translate(" +
      (source.x - destination.x) +
      "px," +
      (source.y - destination.y) +
      "px)";
    const animation = tag.animate(
      [
        { transform: origin, opacity: 0 },
        { transform: origin, opacity: 1, offset: 0.25 },
        { transform: "translate(0,0)", opacity: 1 },
      ],
      { duration: tagTravelMs(), easing: "ease-out" },
    );
    animation.onfinish = () => onFinish.current(flight.id);
    return () => animation.cancel();
  }, [flight]);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={"pe-bubble pe-fly pe-" + flight.target}
      style={style}
    >
      {flight.label}
    </span>
  );
}
