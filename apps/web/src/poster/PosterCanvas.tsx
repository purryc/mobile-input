import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type {
  Poster,
  PosterTarget,
  PosterSubject,
} from "../../../../packages/core/workbuddy-poster";
import { originalTitle } from "../../../../packages/core/workbuddy-poster";
import { assets, titleLines, titleSize } from "./template";

type Props = {
  poster: Poster;
  waiting: boolean;
  active?: PosterTarget;
  onEnter: (target: PosterTarget) => void;
  onLeave: () => void;
};
function productRect(subject: PosterSubject | null) {
  if (!subject) return { x: 183, y: 418, width: 491, height: 310 };
  const scale = Math.min(480 / subject.width, 300 / subject.height);
  const width = subject.width * scale,
    height = subject.height * scale;
  return { x: 430 - width / 2, y: 572 - height / 2, width, height };
}
export function productAnchor(subject: PosterSubject | null) {
  const rect = productRect(subject);
  return {
    left: ((rect.x + rect.width / 2) / 720) * 100 + "%",
    top: (rect.y / 960) * 100 + "%",
  };
}
function TitleLayer({ value }: { value: string }) {
  if (value === originalTitle)
    return (
      <svg x="40" y="117" width="437" height="187" viewBox="40 117 437 187">
        <image href={assets + "original.png"} width="720" height="960" />
      </svg>
    );
  const lines = titleLines(value);
  return (
    <>
      <image
        href={assets + "title-clean.png"}
        x="45"
        y="126"
        width="428"
        height="175"
      />
      {lines.map((line, i) => (
        <text
          key={i}
          x="45"
          y={200 + i * 81}
          fontSize={titleSize(lines)}
          fontWeight="900"
          fill={i ? "#d99da6" : "#3d3536"}
        >
          {line}
        </text>
      ))}
    </>
  );
}
export function PosterCanvas({
  poster,
  waiting,
  active,
  onEnter,
  onLeave,
}: Props) {
  const title = poster.title.entries[poster.title.index].value;
  const subject = poster.product.entries[poster.product.index].value;
  const rect = productRect(subject);
  const previous = useRef(title);
  const [outgoing, setOutgoing] = useState("");
  useLayoutEffect(() => {
    if (previous.current === title) return;
    setOutgoing(previous.current);
    previous.current = title;
    const timer = setTimeout(() => setOutgoing(""), 340);
    return () => clearTimeout(timer);
  }, [title]);
  const fillId = useId(),
    maskId = useId();
  const events = (target: PosterTarget) => ({
    onPointerEnter: () => onEnter(target),
    onPointerLeave: onLeave,
    onFocus: () => onEnter(target),
    onBlur: onLeave,
    tabIndex: 0,
    onKeyDown: (event: KeyboardEvent<SVGElement>) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const action = event.currentTarget
        .closest(".pe-paper")
        ?.querySelector<HTMLButtonElement>('[data-action="' + target + '"]');
      if (action) {
        event.preventDefault();
        action.focus();
      }
    },
    role: "group",
    "aria-label": target === "title" ? "海报主标题" : "海报产品",
    "data-target": target,
  });
  const titleEdge = active === "title" || poster.title.entries.length > 1;
  const productEdge = active === "product" || poster.product.entries.length > 1;
  return (
    <svg
      className="pe-paint"
      viewBox="0 0 720 960"
      aria-label="华为折叠PC宣传海报"
    >
      <defs>
        <linearGradient id={fillId}>
          <stop stopColor="#a998ff" stopOpacity="0" />
          <stop offset=".5" stopColor="#b4afff" stopOpacity=".65" />
          <stop offset="1" stopColor="#d6c7f8" stopOpacity="0" />
        </linearGradient>
        <clipPath id={maskId}>
          <rect x="43" y="122" width="433" height="181" rx="8" />
        </clipPath>
      </defs>
      <image href={assets + "original.png"} width="720" height="960" />
      <g className="pe-title-art" data-title={title}>
        <TitleLayer value={title} />
      </g>
      {outgoing && (
        <g key={title} className="pe-outgoing" aria-hidden="true">
          <TitleLayer value={outgoing} />
        </g>
      )}
      {subject && (
        <>
          <image
            href={assets + "product-clean.png"}
            x="180"
            y="414"
            width="500"
            height="321"
          />
          <image href={subject.png} {...rect} />
        </>
      )}
      {waiting && (
        <g
          className="pe-frost"
          clipPath={"url(#" + maskId + ")"}
          pointerEvents="none"
        >
          <rect
            x="43"
            y="122"
            width="433"
            height="181"
            fill="#f4f1fa"
            opacity=".75"
          />
          <rect
            className="pe-sweep"
            y="122"
            width="180"
            height="181"
            fill={"url(#" + fillId + ")"}
          />
        </g>
      )}
      <rect
        {...events("title")}
        className={active === "title" ? "pe-hit hot" : "pe-hit"}
        x="40"
        y="118"
        width="437"
        height="186"
        rx="8"
        fill="transparent"
        stroke={titleEdge ? "currentColor" : "none"}
      />
      <svg
        {...rect}
        viewBox={
          subject
            ? "0 0 " + subject.width + " " + subject.height
            : "0 0 387.488 244.841"
        }
        overflow="visible"
      >
        {subject ? (
          <path
            {...events("product")}
            d={subject.outline}
            className={active === "product" ? "pe-hit hot" : "pe-hit"}
            fill="transparent"
            stroke={productEdge ? "currentColor" : "none"}
          />
        ) : (
          <>
            <image
              href={assets + "product-outline.svg"}
              width="387.488"
              height="244.841"
              opacity={productEdge ? (active === "product" ? 1 : 0.45) : 0}
              pointerEvents="none"
            />
            <polygon
              {...events("product")}
              fill="transparent"
              points="6,174 68,9 74,6 337,32 350,34 382,204 378,210 292,192 278,233 268,239 11,180"
            />
          </>
        )}
      </svg>
    </svg>
  );
}
