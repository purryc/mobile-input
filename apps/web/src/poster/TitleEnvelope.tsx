import { ObjectContour } from "./ObjectContour";
import {
  useLayoutEffect,
  useState,
  type ComponentProps,
  type RefObject,
} from "react";
import type { Rect } from "./PosterPaint";

// Visible ink bounds of the two lines baked into the 720 × 960 template.
const templateLines: Rect[] = [
  { x: 49, y: 130, width: 421, height: 78 },
  { x: 54, y: 211, width: 377, height: 87 },
];

function outline(lines: Rect[]) {
  const left = Math.min(...lines.map((r) => r.x)) - 5;
  const right = (r: Rect) => r.x + r.width + 5;
  const top = lines[0].y - 5;
  const last = lines[lines.length - 1];
  const points = [
    [left, top],
    [right(lines[0]), top],
  ];
  lines.slice(1).forEach((r, i) => {
    if (right(lines[i]) === right(r)) return;
    const y = (lines[i].y + lines[i].height + r.y) / 2;
    points.push([right(lines[i]), y], [right(r), y]);
  });
  const bottom = last.y + last.height + 5;
  points.push([right(last), bottom], [left, bottom]);
  // Round the corners of the single stepped outline, including its inside corners.
  return (
    points
      .map(([x, y], i) => {
        const prev = points[(i + points.length - 1) % points.length];
        const next = points[(i + 1) % points.length];
        const approach = ([a, b]: number[]) => {
          const distance = Math.hypot(a - x, b - y);
          const t = distance ? Math.min(5 / distance, 0.45) : 0;
          return [x + (a - x) * t, y + (b - y) * t].join(" ");
        };
        return (
          (i ? "L" : "M") +
          approach(prev) +
          "Q" +
          [x, y].join(" ") +
          " " +
          approach(next)
        );
      })
      .join("") + "Z"
  );
}

export function TitleEnvelope({
  art,
  layoutKey,
  phase,
  visible,
  ...hit
}: {
  art: RefObject<SVGGElement | null>;
  layoutKey: string;
  phase?: "resolving" | "chip" | "panel";
  visible: boolean;
} & ComponentProps<"path">) {
  const [lines, setLines] = useState<Rect[]>(templateLines);
  useLayoutEffect(() => {
    let disposed = false;
    function measure() {
      if (disposed) return;
      const text = Array.from(art.current?.querySelectorAll("text") ?? []);
      setLines(
        text.length ? text.map((line) => line.getBBox()) : templateLines,
      );
    }
    measure();
    void document.fonts.ready.then(measure);
    return () => {
      disposed = true;
    };
  }, [art, layoutKey]);
  const d = outline(lines);
  const x = Math.min(...lines.map((r) => r.x)) - 16,
    y = lines[0].y - 16;
  const w = Math.max(...lines.map((r) => r.x + r.width)) + 16 - x;
  const h = lines.at(-1)!.y + lines.at(-1)!.height + 16 - y;
  const glow = phase === "resolving" || phase === "chip";
  return (
    <>
      <path
        {...hit}
        d={d}
        fill="transparent"
        stroke={visible ? "currentColor" : "none"}
      />
      {glow && (
        <ObjectContour
          box={{ x, y, width: w, height: h }}
          shape={'<path d="' + d + '"/>'}
        />
      )}
    </>
  );
}
