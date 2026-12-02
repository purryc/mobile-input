import { createContext, useContext, useId, type ReactNode } from "react";
import { assets } from "./template";

export type Rect = { x: number; y: number; width: number; height: number };
export const titleBox = { x: 40, y: 117, width: 437, height: 187 },
  subBox = { x: 43, y: 315, width: 640, height: 42 };
export function Crop({ box, children }: { box: Rect; children: ReactNode }) {
  return (
    <svg {...box} viewBox={[box.x, box.y, box.width, box.height].join(" ")}>
      {children}
    </svg>
  );
}
export function ObjectPixels() {
  return (
    <image href={assets + "original-objects.png"} width="720" height="960" />
  );
}
export function GlyphColor({ color, box }: { color: string; box: Rect }) {
  const id = useId();
  return (
    <Crop box={box}>
      <defs>
        <mask
          id={id}
          style={{ maskType: "alpha" }}
          maskUnits="userSpaceOnUse"
          {...box}
        >
          <ObjectPixels />
        </mask>
      </defs>
      <rect {...box} fill={color} mask={"url(#" + id + ")"} />
    </Crop>
  );
}
// The source is a cleaned luminance plate with transparent brand/decoration ink.
export const PaperImage = createContext<string | undefined>(undefined);
export function Surface({ color }: { color: string }) {
  const id = useId();
  const image = useContext(PaperImage);
  if (image)
    return (
      <image data-generated-paper="" href={image} width="720" height="960" />
    );
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const matrix =
    rgb.map((c) => "0 " + 0.7 + " 0 0 " + (c - 0.7 * 0.9)).join(" ") +
    " 0 0 0 1 0";
  return (
    <>
      <defs>
        <filter id={id} colorInterpolationFilters="sRGB">
          <feColorMatrix values={matrix} />
        </filter>
      </defs>
      <image
        href={assets + "background-texture.png"}
        width="720"
        height="960"
        filter={"url(#" + id + ")"}
      />
    </>
  );
}
