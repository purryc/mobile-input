import { SceneContext, SceneLayer } from "./SceneLayer";
import { sceneState, templateBoxes, type SceneId } from "../../../../packages/core/poster-scene";
import { PrintedLayers } from "./PrintedLayers";
import { PaperImage } from "./PosterPaint";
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
import { ObjectContour } from "./ObjectContour";
import { TitleEnvelope } from "./TitleEnvelope";
import { FeatureLayers } from "./FeatureLayers";
import {
  featureRows,
  originalTitle,
  targetLabel,
} from "../../../../packages/core/workbuddy-poster";
import {
  Crop,
  ObjectPixels,
  Surface,
  GlyphColor,
  titleBox,
  subBox,
} from "./PosterPaint";
import {
  styleOf,
  displayFont,
  originalSubtitle,
} from "../../../../packages/core/poster-adjustments";
import { assets, titleLines, titleSize } from "./template";

type Props = {
  onExtra: (id:SceneId, select:boolean)=>void;
  hotExtra?:SceneId;
  poster: Poster;
  waiting: boolean;
  tentative?: PosterTarget;
  resolved?: PosterTarget;
  colorPhase?: "resolving" | "chip" | "panel";
  active?: PosterTarget;
  onEnter: (target: PosterTarget) => void;
  onLeave: () => void;
  onCompose: (target: PosterTarget) => void;
  candidates?: PosterTarget[];
  pickTarget?: (target: PosterTarget) => void;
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
function TitleLayer({
  value,
  poster,
  background,
}: {
  value: string;
  poster: Poster;
  background?: string;
}) {
  const st = styleOf(poster, "title"),
    original = value === originalTitle;
  if (original && !st.size && !st.font && !st.color)
    return (
      <Crop box={titleBox}>
        {background ? (
          <ObjectPixels />
        ) : (
          <image href={assets + "poster-without-badges.png"} width="720" height="960" />
        )}
      </Crop>
    );
  const lines = titleLines(value),
    size = st.size ?? titleSize(lines);
  return (
    <>
      {background ? (
        <Crop box={titleBox}>
          <Surface color={background} />
        </Crop>
      ) : (
        <image
          href={assets + "title-clean.png"}
          x="45"
          y="126"
          width="428"
          height="175"
        />
      )}
      {original && !st.size && !st.font && st.color ? (
        <GlyphColor box={titleBox} color={st.color} />
      ) : (
        lines.map((line, i) => (
          <text
            key={i}
            x="45"
            y={128 + size * 0.9 + i * (size + 2)}
            style={st.font ? { fontFamily: displayFont(st.font) } : undefined}
            fontSize={size}
            fontWeight="900"
            fill={st.color ?? (i ? "#d99da6" : "#3d3536")}
            textLength={line.length * size > 640 ? 640 : undefined}
            lengthAdjust="spacingAndGlyphs"
          >
            {original && !st.color && i === 0 ? (
              <>
                <tspan>一台，</tspan>
                <tspan fill="#d99da6">顶三台</tspan>
              </>
            ) : (
              line
            )}
          </text>
        ))
      )}
    </>
  );
}
function SubtitleLayer({
  poster,
  background,
}: {
  poster: Poster;
  background?: string;
}) {
  const st = styleOf(poster, "subtitle");
  if (!Object.keys(st).length && !styleOf(poster, "background").image)
    return null;
  const text = st.text ?? originalSubtitle;
  return (
    <g data-subtitle={text}>
      {background ? (
        <Crop box={subBox}>
          <Surface color={background} />
        </Crop>
      ) : (
        <image
          href={assets + "subtitle-clean.png"}
          x="45"
          y="317"
          width="372"
          height="32"
        />
      )}
      {st.color && !st.text && !st.size && !st.font ? (
        <GlyphColor box={subBox} color={st.color} />
      ) : (
        <text
          x="46"
          y="344"
          fontSize={st.size ?? 24}
          style={st.font ? { fontFamily: displayFont(st.font) } : undefined}
          fill={st.color ?? "#493e38"}
          textLength={text.length * (st.size ?? 26) > 650 ? 650 : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {!st.color && !st.text ? (
            <>
              <tspan fill="#d99da6">18英寸巨幕 </tspan>
              <tspan>折起来只有A4纸大小</tspan>
            </>
          ) : (
            text
          )}
        </text>
      )}
    </g>
  );
}
export function PosterCanvas({
  poster,
  onExtra,hotExtra,
  waiting,
  resolved,
  tentative,
  colorPhase,
  active,
  onEnter,
  onLeave,
  onCompose,
  candidates = [],
  pickTarget,
}: Props) {
  const scene = sceneState(poster);
  const layered = poster.scene?.some(e=>e.enabled && (e.kind==="layout" || e.kind==="delete" && !e.target.startsWith("extra-")));
  const title = poster.title.entries[poster.title.index].value;
  const subject = poster.product.entries[poster.product.index].value;
  const rect = productRect(subject);
  const paperStyle = styleOf(poster, "background");
  const background = paperStyle.color;
  const previousPaper = useRef<string | undefined>(paperStyle.image);
  const [outgoingPaper, setOutgoingPaper] = useState<string>();
  useLayoutEffect(() => {
    const previous = previousPaper.current;
    previousPaper.current = paperStyle.image;
    if (
      !paperStyle.image ||
      !previous ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setOutgoingPaper(undefined);
      return;
    }
    setOutgoingPaper(previous);
    const timer = setTimeout(() => setOutgoingPaper(undefined), 250);
    return () => clearTimeout(timer);
  }, [paperStyle.image]);
  const art = useRef<SVGGElement>(null);
  const titleStyle = styleOf(poster, "title");
  const previousColor = useRef({ color: titleStyle.color, poster });
  const [oldInk, setOldInk] = useState<Poster>();
  useLayoutEffect(() => {
    const prior = previousColor.current;
    previousColor.current = { color: titleStyle.color, poster };
    if (prior.color === titleStyle.color || !colorPhase) {
      setOldInk(undefined);
      return;
    }
    setOldInk(prior.poster);
    const end = setTimeout(() => setOldInk(undefined), 180);
    return () => {
      clearTimeout(end);
    };
  }, [titleStyle.color]);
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
    maskId = useId(),
    foregroundMask = useId();
  const events = (target: PosterTarget) => ({
    onClick: () => {
      if (candidates.includes(target) && pickTarget) pickTarget(target);
      else onCompose(target);
    },
    onPointerEnter: () => onEnter(target),
    onPointerLeave: onLeave,
    onFocus: () => onEnter(target),
    onBlur: onLeave,
    tabIndex: 0,
    onKeyDown: (event: KeyboardEvent<SVGElement>) => {
      if (event.key !== "Enter") return;
      if (candidates.includes(target) && pickTarget) {
        event.preventDefault();
        pickTarget?.(target);
        return;
      }
      const action = event.currentTarget
        .closest(".pe-stage")
        ?.querySelector<HTMLButtonElement>('[data-action="' + target + '"] button');
      event.preventDefault();
      if (action) action.focus();
      else onCompose(target);
    },
    role: "group",
    "aria-label":
      target === "title"
        ? "海报主标题"
        : target === "product"
          ? "海报产品"
          : targetLabel(target),
    "data-target": target,
  });
  const titleEdge =
    candidates.includes("title") ||
    active === "title";
  const productEdge = active === "product" || candidates.includes("product");
  return (
    <SceneContext.Provider value={layered ? scene : null}><PaperImage.Provider value={styleOf(poster, "background").image}>
      <svg
        className="pe-paint"
        data-preview-target={tentative}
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
        <image href={assets + "poster-without-badges.png"} width="720" height="960" />
        {background && (
          <>
            <Surface color={background} />
            {outgoingPaper && (
              <image
                className="pe-old-paper"
                href={outgoingPaper}
                width="720"
                height="960"
                pointerEvents="none"
              />
            )}
            <defs><mask id={foregroundMask} maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="960">
              <rect width="720" height="960" fill="white"/>
              {featureRows.map(row => <rect key={row.icon} x={56} y={row.centerY - 38} width={76} height={76} fill="black"/>)}
            </mask></defs>
            <g mask={`url(#${foregroundMask})`}><ObjectPixels/></g>
          </>
        )}
        {layered && Object.entries(templateBoxes).map(([id,box])=>{
          const target=id as PosterTarget;
          if(!scene.hidden.has(target) && scene.boxes[target]===box)return null;
          return <Crop key={target} box={box}>{background?<Surface color={background}/>:<image href={assets+"clean-paper.jpg"} width="720" height="960"/>}</Crop>;
        })}
        <rect
          {...events("background")}
          x="1"
          y="1"
          width="718"
          height="958"
          fill="transparent"
          className="pe-hit"
          stroke={active === "background" ? "currentColor" : "none"}
        />
        <SceneLayer target="title"><g
          ref={art}
          pointerEvents="none"
          className="pe-title-art"
          data-title={title}
        >
          <TitleLayer value={title} poster={poster} background={background || (scene.boxes.title!==templateBoxes.title ? "#FFFFFF" : undefined)} />
        </g>
        {oldInk && colorPhase && (
          <g
            key={titleStyle.color}
            className="pe-color-arrival"
            aria-hidden="true"
          >
            <TitleLayer value={title} poster={oldInk} background={background} />
          </g>
        )}
        {outgoing && (
          <g key={title} className="pe-outgoing" aria-hidden="true">
            <TitleLayer
              value={outgoing}
              poster={poster}
              background={background}
            />
          </g>
        )}
        </SceneLayer><SceneLayer target="subtitle" ink><g pointerEvents="none">
          <SubtitleLayer poster={poster} background={background} />
        </g>
        <rect
          {...events("subtitle")}
          x="44"
          y="315"
          width={
            styleOf(poster, "subtitle").size || styleOf(poster, "subtitle").text
              ? 630
              : 372
          }
          height="40"
          fill="transparent"
          className="pe-hit"
          stroke={
            active === "subtitle" || candidates.includes("subtitle")
              ? "currentColor"
              : "none"
          }
        />
        </SceneLayer><SceneLayer target="product" ink={!subject}>
        {subject && (
          <>
            {background ? (
              <Crop box={{ x: 180, y: 414, width: 500, height: 321 }}>
                <Surface color={background} />
              </Crop>
            ) : (
              <image
                href={assets + "product-clean.png"}
                x="180"
                y="414"
                width="500"
                height="321"
              />
            )}
            <image href={subject.png} {...rect} />
          </>
        )}
        </SceneLayer>
        <PrintedLayers
          poster={poster}
          active={active}
          resolved={resolved}
          candidates={candidates}
          events={events}
        />
        <FeatureLayers
          poster={poster}
          active={active}
          events={events}
          resolved={resolved}
          candidates={candidates}
        />
        <SceneLayer target="title">{waiting && (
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
        <TitleEnvelope
          {...events("title")}
          art={art}
          layoutKey={JSON.stringify([title, titleStyle.size, titleStyle.font])}
          visible={titleEdge || !!colorPhase}
          phase={colorPhase}
          className={active === "title" ? "pe-hit hot" : "pe-hit"}
        />
        </SceneLayer><SceneLayer target="product"><svg
          {...rect}
          viewBox={
            subject
              ? "0 0 " + subject.width + " " + subject.height
              : "0 0 387.488 244.841"
          }
          overflow="visible"
        >
          {resolved === "product" && (
            <ObjectContour
              box={{
                x: 0,
                y: 0,
                width: subject?.width ?? 387.488,
                height: subject?.height ?? 244.841,
              }}
              source={subject ? undefined : assets + "product-outline.svg"}
              shape={
                subject
                  ? '<path d="' +
                    subject.outline.replace(
                      /[^MmLlHhVvCcSsQqTtAaZz0-9.eE,+ \-]/g,
                      "",
                    ) +
                    '"/>'
                  : undefined
              }
            />
          )}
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
        </SceneLayer>
        {Array.from(scene.extras,([id,edit])=>{
          const box=scene.boxes[id];
          if(!box||scene.hidden.has(id))return null;
          const subject=edit.subject;
          return <svg key={id} {...box} viewBox={`0 0 ${subject.width} ${subject.height}`} overflow="visible">
            <image href={subject.png} width={subject.width} height={subject.height} pointerEvents="none"/>
            <path d={subject.outline} data-scene-id={id} tabIndex={0} role="button" aria-label="新增对象" fill="transparent"
              stroke={hotExtra===id?"#7965cd":"none"} vectorEffect="non-scaling-stroke" strokeWidth={2}
              onFocus={()=>onExtra(id,false)} onPointerEnter={()=>onExtra(id,false)} onPointerLeave={onLeave}
              onClick={()=>onExtra(id,true)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();onExtra(id,true);}}}/>
          </svg>;
        })}
        {resolved === "background" && (
          <ObjectContour
            box={{ x: 0, y: 0, width: 720, height: 960 }}
            shape={'<rect x="3" y="3" width="714" height="954" rx="10"/>'}
          />
        )}
        {resolved === "subtitle" && (
          <ObjectContour
            box={{
              x: 42,
              y: 314,
              width:
                styleOf(poster, "subtitle").text ||
                styleOf(poster, "subtitle").size
                  ? 636
                  : 378,
              height: 42,
            }}
            shape={
              '<rect x="45" y="317" width="' +
              (styleOf(poster, "subtitle").text ||
              styleOf(poster, "subtitle").size
                ? 630
                : 372) +
              '" height="36" rx="4"/>'
            }
          />
        )}
      </svg>
    </PaperImage.Provider></SceneContext.Provider>
  );
}
