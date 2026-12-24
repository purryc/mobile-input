import { SceneLayer } from "./SceneLayer";
import type { SVGProps } from "react";
import {
  printedIds,
  printedObjects,
} from "../../../../packages/core/poster-print";
import {
  displayFont,
  styleOf,
} from "../../../../packages/core/poster-adjustments";
import type {
  Poster,
  PosterTarget,
} from "../../../../packages/core/workbuddy-poster";
import { Crop, Surface } from "./PosterPaint";
import { ObjectContour } from "./ObjectContour";
import { assets } from "./template";

export function PrintedLayers({
  poster,
  active,
  resolved,
  candidates,
  events,
}: {
  poster: Poster;
  active?: PosterTarget;
  resolved?: PosterTarget;
  candidates: PosterTarget[];
  events: (t: PosterTarget) => SVGProps<SVGRectElement>;
}) {
  const bg = styleOf(poster, "background");
  return printedIds.map((id) => {
    const obj = printedObjects[id],
      st = styleOf(poster, id);
    const { x, y, w: width, h: height } = obj,
      box = { x, y, width, height };
    const tag = id.startsWith("tag"),
      centered = tag || id === "footer" || id === "mark";
    const ink = st.color ?? obj.ink,
      value = st.text ?? obj.text;
    const size = st.size ?? obj.size,
      rx = tag ? height / 2 : 4;
    const maxWidth = width - (tag ? 10 : 0);
    const nominal =
      [...value].reduce(
        (sum, c) => sum + (c.codePointAt(0)! > 255 ? 1 : 0.57),
        0,
      ) * size;
    return (
      <SceneLayer key={id} target={id} ink><g data-printed={id} data-value={value}>
        {(Object.keys(st).length > 0 || bg.image) && (
          <g pointerEvents="none">
            <Crop box={box}>
              {bg.color ? (
                <Surface color={bg.color} />
              ) : (
                <image
                  href={assets + "clean-paper.jpg"}
                  width="720"
                  height="960"
                />
              )}
            </Crop>
            {id === "launch" && bg.image && (
              <path d="M128 55v25" stroke="#d4b7b1" strokeWidth="1.25" />
            )}
            {tag && (
              <rect
                x={x + 1}
                y={y + 1}
                width={width - 2}
                height={height - 2}
                rx={rx}
                fill={st.fill ?? (bg.image ? "#fffaf0cb" : "#ffffff40")}
                stroke={st.stroke ?? "#ffffffb8"}
              />
            )}
            <text
              key={value}
              x={centered ? x + width / 2 : x + 2}
              y={y + height / 2}
              dominantBaseline="central"
              textAnchor={centered ? "middle" : "start"}
              fill={ink}
              fontSize={size}
              textLength={nominal > maxWidth ? maxWidth : undefined}
              lengthAdjust="spacingAndGlyphs"
              style={{ fontFamily: st.font ? displayFont(st.font) : undefined }}
            >
              {value}
            </text>
          </g>
        )}
        {resolved === id && (
          <ObjectContour
            box={{ x: x - 3, y: y - 3, width: width + 6, height: height + 6 }}
            shape={
              '<rect x="' +
              x +
              '" y="' +
              y +
              '" width="' +
              width +
              '" height="' +
              height +
              '" rx="' +
              rx +
              '"/>'
            }
          />
        )}
        <rect
          {...events(id)}
          {...box}
          rx={rx}
          fill="transparent"
          className={active === id ? "pe-hit hot" : "pe-hit"}
          stroke={
            active === id || candidates.includes(id)
              ? "currentColor"
              : "none"
          }
        />
      </g></SceneLayer>
    );
  });
}
