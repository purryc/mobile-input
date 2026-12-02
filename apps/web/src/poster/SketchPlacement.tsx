import { useRef, type PointerEvent } from "react";
import type { Sketch, Box } from "../../../../packages/core/poster-scene";

export function strokeFrame(sketch: Sketch): Box {
  if (sketch.mode === "layout") return { x: 0, y: 0, width: 1, height: 1 };
  const points = sketch.strokes.flat();
  if (!points.length) return { x: 0, y: 0, width: 1, height: 1 };
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  return {
    x,
    y,
    width: Math.max(0.015, Math.max(...xs) - x),
    height: Math.max(0.015, Math.max(...ys) - y),
  };
}
export function SketchInk({ sketch }: { sketch: Sketch }) {
  const b = sketch.box,
    f = strokeFrame(sketch);
  return (
    <g
      transform={`rotate(${sketch.angle} ${b.x + b.width / 2} ${b.y + b.height / 2})`}
      fill="none"
      stroke="#6853d6"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={3}
    >
      {sketch.strokes.map((line, i) => (
        <polyline
          key={i}
          points={line
            .map(([x, y]) =>
              [
                b.x + ((x - f.x) / f.width) * b.width,
                b.y + ((y - f.y) / f.height) * b.height,
              ].join(","),
            )
            .join(" ")}
        />
      ))}
    </g>
  );
}
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
export function SketchPlacement({
  sketch,
  change,
  busy,
}: {
  sketch: Sketch;
  change: (s: Sketch) => void;
  busy: boolean;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const drag = useRef<{ mode: string; s: Sketch; x: number; y: number } | null>(
    null,
  );
  function position(e: PointerEvent) {
    const r = ref.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 720,
      y: ((e.clientY - r.top) / r.height) * 960,
    };
  }
  const start = (mode: string) => (e: PointerEvent<SVGElement>) => {
    if (busy) return;
    e.preventDefault();
    e.stopPropagation();
    drag.current = { mode, s: sketch, ...position(e) };
    ref.current!.setPointerCapture(e.pointerId);
  };
  function move(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = position(e),
      b = d.s.box,
      cx = b.x + b.width / 2,
      cy = b.y + b.height / 2;
    if (d.mode === "rotate") {
      const angle =
        ((Math.atan2(p.y - cy, p.x - cx) - Math.atan2(d.y - cy, d.x - cx)) *
          180) /
        Math.PI;
      change({ ...d.s, angle: d.s.angle + angle });
    } else if (d.mode === "scale") {
      const ratio = clamp(
        Math.hypot(p.x - cx, p.y - cy) /
          Math.max(1, Math.hypot(d.x - cx, d.y - cy)),
        Math.min(1, 24 / Math.min(b.width, b.height)),
        Math.min(
          (2 * Math.min(cx, 720 - cx)) / b.width,
          (2 * Math.min(cy, 960 - cy)) / b.height,
        ),
      );
      change({
        ...d.s,
        box: {
          x: cx - (b.width * ratio) / 2,
          y: cy - (b.height * ratio) / 2,
          width: b.width * ratio,
          height: b.height * ratio,
        },
      });
    } else
      change({
        ...d.s,
        box: {
          ...b,
          x: clamp(b.x + p.x - d.x, 0, 720 - b.width),
          y: clamp(b.y + p.y - d.y, 0, 960 - b.height),
        },
      });
  }
  const b = sketch.box;
  return (
    <svg
      ref={ref}
      className="pe-placement"
      viewBox="0 0 720 960"
      aria-label="草图摆放"
      onPointerMove={move}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    >
      <g data-sketch-ink="">
        <SketchInk sketch={sketch} />
      </g>
      <g
        transform={`rotate(${sketch.angle} ${b.x + b.width / 2} ${b.y + b.height / 2})`}
      >
        <rect
          {...b}
          fill="transparent"
          stroke="#7963cf"
          strokeDasharray="5 4"
          onPointerDown={start("move")}
          style={{ cursor: "move" }}
        />
        {[0, 1].flatMap((x) =>
          [0, 1].map((y) => (
            <rect
              key={x + ":" + y}
              x={clamp(b.x + b.width * x - 7, 0, 706)}
              y={clamp(b.y + b.height * y - 7, 0, 946)}
              width={14}
              height={14}
              rx={3}
              fill="white"
              stroke="#7662c3"
              strokeWidth={2}
              aria-label="等比缩放"
              style={{ cursor: "nwse-resize" }}
              onPointerDown={start("scale")}
            />
          )),
        )}
        <circle
          cx={b.x + b.width / 2}
          cy={b.y > 28 ? b.y - 21 : b.y + 21}
          r={9}
          fill="white"
          stroke="#7662c3"
          strokeWidth={2}
          aria-label="旋转草图"
          style={{ cursor: "grab" }}
          onPointerDown={start("rotate")}
        />
      </g>
    </svg>
  );
}

// Serialize artwork only. Inline local bitmap resources so the SVG can be rasterized without losing its layers.
export async function posterReference(paper: HTMLElement, withInk: boolean) {
  const origin = paper.querySelector<SVGSVGElement>(".pe-paint")!;
  const svg = origin.cloneNode(true) as SVGSVGElement;
  svg.removeAttribute("class");
  svg.setAttribute("width", "720");
  svg.setAttribute("height", "960");
  svg
    .querySelectorAll(
      ".pe-hit,[data-target],[data-scene-id],.pe-object-contour,.pe-frost,.pe-outgoing,.pe-old-paper,.pe-color-arrival",
    )
    .forEach((n) => n.remove());
  svg
    .querySelectorAll('image[href$="product-outline.svg"]')
    .forEach((n) => n.remove());
  svg
    .querySelectorAll('.pe-scene-layer image[href$="-clean.png"]')
    .forEach((n) => n.remove());
  if (withInk) {
    const ink = paper.querySelector("[data-sketch-ink]");
    if (ink) svg.append(ink.cloneNode(true));
  }
  const data = new Map<string, Promise<string>>();
  await Promise.all(
    Array.from(svg.querySelectorAll("image")).map(async (el) => {
      const href = el.getAttribute("href");
      if (!href || href.startsWith("data:")) return;
      if (!data.has(href))
        data.set(
          href,
          fetch(href).then(async (r) => {
            if (!r.ok) throw Error("无法读取海报素材，请重试。");
            return new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.onerror = reject;
              r.blob().then((b) => reader.readAsDataURL(b), reject);
            });
          }),
        );
      el.setAttribute("href", await data.get(href)!);
    }),
  );
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
    type: "image/svg+xml",
  });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const c = document.createElement("canvas");
    c.width = 720;
    c.height = 960;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    return c.toDataURL("image/jpeg", 0.89).split(",")[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}
