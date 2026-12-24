import { SceneLayer } from "./SceneLayer";
import {
  Battery,
  BriefcaseBusiness,
  Feather,
  Monitor,
  Star,
  Tablet,
} from "lucide-react";
import { useId, type SVGProps } from "react";
import {
  featureRows,
  featureTrack,
  type FeatureTarget,
  type Poster,
  type PosterTarget,
} from "../../../../packages/core/workbuddy-poster";
import {
  currentColor,
  styleOf,
  displayFont,
} from "../../../../packages/core/poster-adjustments";
import {
  Crop,
  Surface,
  GlyphColor,
} from "./PosterPaint";
import { ObjectContour } from "./ObjectContour";
import { assets } from "./template";
import { badgeX, badgeRadius, defaultGlyphs, featureBacking } from "./feature-art";

export const featureIcons = {
  羽毛: Feather,
  手提包: BriefcaseBusiness,
  平板: Tablet,
  显示器: Monitor,
  电池: Battery,
  星形: Star,
};
export function featureAnchor(target: FeatureTarget) {
  const row = featureRows.find(
    (r) => r.caption === target || r.icon === target,
  )!;
  return {
    left: "22%",
    top:
      ((target === row.icon ? row.centerY : row.baseline - 14) / 960) * 100 +
      "%",
  };
}

function FeatureBadge({row, value, theme, ink}: {
  row: (typeof featureRows)[number]; value: string; theme?: string; ink: string;
}) {
  const gradientId = useId();
  const Icon = featureIcons[value as keyof typeof featureIcons];
  const { light, dark, rim } = featureBacking(theme);
  return (
    <g data-feature-badge={row.icon} transform={`translate(${badgeX} ${row.centerY})`}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={light}/>
          <stop offset="1" stopColor={dark}/>
        </linearGradient>
      </defs>
      <circle data-backing-color={theme ?? "template"} r={badgeRadius}
        fill={`url(#${gradientId})`} stroke={rim} strokeWidth={1.5}/>
      {Icon ? <Icon x={-17} y={-17} width={34} height={34} color={ink} strokeWidth={1.65}/>
        : <path data-feature-glyph="" d={defaultGlyphs[row.icon]} fill="none" stroke={ink}
            strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round"/>}
    </g>
  );
}

export function FeatureLayers({
  poster,
  active,
  resolved,
  events,
  candidates = [],
}: {
  poster: Poster;
  active?: PosterTarget;
  resolved?: PosterTarget;
  candidates?: PosterTarget[];
  events: (target: PosterTarget) => SVGProps<SVGRectElement>;
}) {
  return featureRows.flatMap((row) =>
    [row.icon, row.caption].map((target) => {
      const track = featureTrack(poster, target);
      const value = track.entries[track.index].value;
      const icon = target === row.icon;
      const bounds = icon
        ? { x: 58, y: row.centerY - 36, width: 72, height: 72 }
        : { x: 25, y: row.baseline - 20, width: 141, height: 28 };
      const st = styleOf(poster, target),
        bg = styleOf(poster, "background").color;
      const changed = icon ? Boolean(value) : value !== row.text;
      return (
        <SceneLayer key={target} target={target} ink={!icon}><g data-feature={target} data-value={value}>
          {icon &&
            <FeatureBadge row={row} value={value} theme={bg} ink={currentColor(poster, target)}/>}
          {!icon && (changed || Object.keys(st).length > 0 || !!bg) && (
            <Crop box={bounds}>
              {bg ? <Surface color={bg}/> : <image href={assets + "feature-clean.png"} x={25} y={423} width={141} height={367}/>}
              {!changed && !st.size && !st.font && st.color ? (
                <GlyphColor box={bounds} color={st.color} />
              ) : (
                <text
                  x="95"
                  y={row.baseline}
                  textAnchor="middle"
                  style={
                    st.font ? { fontFamily: displayFont(st.font) } : undefined
                  }
                  fill={st.color ?? "#493e38"}
                  fontSize={Math.min(st.size ?? 18, 138 / Math.max(1, Array.from(value).length))}
                >
                  {value}
                </text>
              )}
            </Crop>
          )}
          {resolved === target && (
            <ObjectContour
              box={{
                x: bounds.x - 7,
                y: bounds.y - 7,
                width: bounds.width + 14,
                height: bounds.height + 14,
              }}
              shape={
                '<rect x="' +
                bounds.x +
                '" y="' +
                bounds.y +
                '" width="' +
                bounds.width +
                '" height="' +
                bounds.height +
                '" rx="' +
                (icon ? 36 : 4) +
                '"/>'
              }
            />
          )}
          <rect
            {...events(target)}
            {...bounds}
            rx={icon ? 36 : 4}
            fill="transparent"
            className={active === target ? "pe-hit hot" : "pe-hit"}
            stroke={
              active === target ||
              candidates.includes(target)
                ? "currentColor"
                : "none"
            }
          />
        </g></SceneLayer>
      );
    }),
  );
}
