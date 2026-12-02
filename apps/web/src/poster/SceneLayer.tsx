import { createContext, useContext, type ReactNode } from "react";
import {
  sceneState,
  templateBoxes,
} from "../../../../packages/core/poster-scene";
import type { PosterTarget } from "../../../../packages/core/workbuddy-poster";
import { Crop, ObjectPixels } from "./PosterPaint";

export const SceneContext = createContext<ReturnType<typeof sceneState> | null>(
  null,
);
export function SceneLayer({
  target,
  children,
  ink = false,
}: {
  target: PosterTarget;
  children: ReactNode;
  ink?: boolean;
}) {
  const scene = useContext(SceneContext);
  if (!scene) return <>{children}</>;
  const before = templateBoxes[target],
    after = scene.boxes[target];
  if (scene.hidden.has(target) || !before || !after) return null;
  if (before === after) return <>{children}</>;
  const scale = Math.min(
    after.width / before.width,
    after.height / before.height,
  );
  const x = after.x + (after.width - before.width * scale) / 2,
    y = after.y + (after.height - before.height * scale) / 2;
  return (
    <g
      className="pe-scene-layer"
      transform={`translate(${x} ${y}) scale(${scale}) translate(${-before.x} ${-before.y})`}
    >
      {ink && (
        <Crop box={before}>
          <ObjectPixels />
        </Crop>
      )}
      {children}
    </g>
  );
}
