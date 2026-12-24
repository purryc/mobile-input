import type { Rect } from "./PosterPaint";
export function ObjectContour({
  box,
  shape,
  source,
}: {
  box: Rect;
  shape?: string;
  source?: string;
}) {
  const { x, y, width: w, height: h } = box;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
    [x, y, w, h].join(" ") +
    '"><g fill="none" stroke="white" stroke-width="3">' +
    (shape ?? "") +
    "</g></svg>";
  const mask =
    'url("' +
    (source ?? "data:image/svg+xml," + encodeURIComponent(svg)) +
    '")';
  return (
    <foreignObject
      x={x}
      y={y}
      width={w}
      height={h}
      pointerEvents="none"
      aria-hidden="true"
      className="pe-object-contour"
    >
      <div className="pe-contour-layers">
        <div className="pe-contour-halo">
          <div className="pe-contour-light" style={{ maskImage: mask }} />
        </div>
        <div className="pe-contour-light" style={{ maskImage: mask }} />
      </div>
    </foreignObject>
  );
}
