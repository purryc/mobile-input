import { ObjectWidget } from "./ObjectWidget";
import { useState, type ReactNode, type RefObject } from "react";
import {
  AuxiliaryPanel,
  ColorWidget,
  FontWidget,
  PaletteWidget,
  WidgetFooter,
} from "@mobile-input/controls";
import { Minus, Plus } from "lucide-react";
import {
  targetLabel,
  type Poster,
} from "../../../../packages/core/workbuddy-poster";
import {
  currentColor,
  posterColors,
  defaultSize,
  styleOf,
  paletteDefinition,
  type Refinement,
} from "../../../../packages/core/poster-adjustments";

export function RefinementPanel({
  session,
  status,
  backgroundColor,
  backgroundActions,
  preview,
  open,
  onToggle,
  poster,
  paper,
  onValue,
  onClose,
  onCollapse,
  panel,
}: {
  session: Refinement;
  status?: string;
  backgroundColor?: string;
  backgroundActions?: ReactNode;
  open: boolean;
  onToggle: () => void;
  preview?: { phase: "resolving" | "chip"; label: string; color?: string };
  poster: Poster;
  paper: RefObject<HTMLDivElement | null>;
  panel: RefObject<HTMLDivElement | null>;
  onValue: (v: number | string) => void;
  onClose: () => void;
  onCollapse: () => void;
}) {
  const prop = session.property,
    target = session.target,
    st = styleOf(poster, target);
  const [draftColor, setDraftColor] = useState<string>();
  const isColor = prop === "color" || prop === "fill" || prop === "stroke",
    isPaper = target === "background" && prop === "color";
  const initialSize = st.size ?? defaultSize(target, poster);
  const [size,setSize] = useState(initialSize);
  const [draftOption,setDraftOption] = useState<string>();
  const palette = (poster.adjustments ?? [])
    .filter((a) => a.enabled && a.property === "palette")
    .at(-1)?.changes.title?.color;
  const paletteId = paletteDefinition.options.find(
    (o) => o.swatches?.[0] === palette,
  )?.id;
  const preferred = /温暖|暖色|warm/i.test(session.prompt)
    ? "warm"
    : /沉静|专业/.test(session.prompt)
      ? "calm"
      : /清新/.test(session.prompt)
        ? "fresh"
        : "";
  const options = [...paletteDefinition.options].sort(
    (a, b) => Number(b.id === preferred) - Number(a.id === preferred),
  );
  const kind = prop === "font" ? "font" : "palette";
  const selection = kind === "font" ? st.font : paletteId;
  const props = {
    owner: session.id,
    language: "zh-CN",
    binding: {
      id: session.id,
      kind,
      origin: "manual" as const,
      value: draftOption ? [draftOption] : selection ? [selection] : [],
    },
    onEvent: (e: { type: string; value?: string[] }) => {
      if (e.type === "close") { if (draftOption && draftOption !== selection) onValue(draftOption); }
      else if (e.value?.[0]) setDraftOption(e.value[0]);
    },
  };
  const label =
    prop === "palette"
      ? "海报配色"
      : targetLabel(target) +
        " · " +
        {
          color: "颜色",
          size: "字号",
          font: "字体",
          text: "文案",
          fill: "填色",
          stroke: "描边",
        }[prop];
  const color =
    draftColor ?? (isPaper ? backgroundColor : undefined) ??
    preview?.color ??
    (prop === "stroke"
      ? (st.stroke ?? "#FFFFFF")
      : prop === "fill"
        ? (st.fill ?? "#FFFFFF")
        : currentColor(poster, target));
  const name =
    Object.keys(posterColors).find((k) => posterColors[k] === color) ?? color;
  const chipLabel = isColor
    ? target === "background"
      ? "背景色"
      : (preview?.label ?? name)
    : prop === "size"
      ? Math.round(size) + " px"
      : prop === "font"
        ? (st.font ?? "字体")
        : (options.find((o) => o.id === paletteId)?.zh ?? "配色方案");
  return (
    <ObjectWidget
      paper={paper}
      target={target}
      width={prop === "size" ? 256 : 320}
      label={chipLabel}
      status={status}
      actions={target === "background" ? backgroundActions : undefined}
      kind={isColor ? "color" : prop}
      value={isColor ? color : chipLabel}
      open={open && !preview}
      hidden={preview?.phase === "resolving"}
      onToggle={onToggle}
    >
      <div
        ref={panel}
        className="input-controls-theme pe-refinement"
        role="dialog"
        aria-label={label}
        onKeyDown={(e) => {
          if (e.key === "Escape" && !e.nativeEvent.isComposing) {
            e.stopPropagation();
            onClose();
          }
        }}
      >
        <AuxiliaryPanel
          title={label}
          onClose={() => {
            setDraftColor(undefined);
            onClose();
          }}
        >
          {isColor && (
            <ColorWidget
              ownerId={session.id}
              value={color}
              label={label}
              onChange={setDraftColor}
              onActive={() => {}}
              onDone={() => {
                if (draftColor) {
                  onValue(draftColor);
                  setDraftColor(undefined);
                }
                onCollapse();
              }}
            />
          )}
          {prop === "font" && (
            <FontWidget
              {...props}
              binding={{ ...props.binding, kind: "font" }}
            />
          )}
          {prop === "palette" && (
            <PaletteWidget
              {...props}
              binding={{ ...props.binding, kind: "palette" }}
              definition={{ ...paletteDefinition, kind: "palette", options }}
            />
          )}
          {prop === "size" && (
            <div className="pe-size-controls">
              <button
                aria-label="缩小字号"
                disabled={size <= 8}
                onClick={() => setSize(Math.max(8, Math.round(size) - 1))}
              >
                <Minus size={16} />
              </button>
              <label>
                <input
                  aria-label="字号像素"
                  type="number"
                  min="8"
                  max="160"
                  key={size}
                  defaultValue={Math.round(size)}
                  onBlur={(e) => {
                    const n = e.target.valueAsNumber;
                    if (n >= 8 && n <= 160) setSize(n);
                    else e.target.value = String(size);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                />{" "}
                px
              </label>
              <button
                aria-label="放大字号"
                disabled={size >= 160}
                onClick={() => setSize(Math.min(160, Math.round(size) + 1))}
              >
                <Plus size={16} />
              </button>

            </div>
          )}
          {prop === "size" && <WidgetFooter onReset={()=>setSize(initialSize)} canReset={size!==initialSize}
            onConfirm={()=>{if(size!==initialSize)onValue(size);}}/>}
        </AuxiliaryPanel>
      </div>
    </ObjectWidget>
  );
}
