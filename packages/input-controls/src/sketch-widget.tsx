import {WidgetFooter, type WidgetResetProps} from "./widget-footer";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AuxiliaryPanel } from "./auxiliary-panel";
import { WidgetIcon } from "./widget-icon";
import { useWidgetEnvironment, useWidgetText, useWidgetThemeStyle } from "./environment";
import {
  SKETCH_WIDTH,
  SKETCH_HEIGHT,
  defaultSketchInk, eraseSketchAt, inkHex, sketchInks,
} from "./sketch-geometry";

export interface SketchWorkspaceProps {
  id?: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Mount while open. The host owns the drawing so it survives closing the workspace. */
export function SketchWorkspace({ id, title, onClose, children }: SketchWorkspaceProps) {
  const { portalRoot } = useWidgetEnvironment();
  const style = useWidgetThemeStyle();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const trigger = node.ownerDocument.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (trigger instanceof HTMLElement && trigger.isConnected && !trigger.matches(":focus")) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [portalRoot]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <dialog ref={dialog} id={id} aria-label={title} style={style}
      className="input-controls-theme input-controls-popover ic-sketch-workspace"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <AuxiliaryPanel title={title} onClose={onClose}>{children}</AuxiliaryPanel>
    </dialog>,
    portalRoot || document.body,
  );
}

// Render in the same logical units as the exported SVG, independent of display density.
function paintSketch(canvas: HTMLCanvasElement, strokes: number[][][], initialInk: number) {
  const scale = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * scale);
  const height = Math.round(canvas.clientHeight * scale);
  if (!width || !height) return;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(width / SKETCH_WIDTH, 0, 0, height / SKETCH_HEIGHT, 0, 0);
  context.clearRect(0, 0, SKETCH_WIDTH, SKETCH_HEIGHT);
  context.lineCap = context.lineJoin = "round";
  context.lineWidth = 1.5;
  for (const stroke of strokes) {
    if (!stroke.length) continue;
    context.beginPath();
    context.strokeStyle = inkHex(stroke[0][2] ?? initialInk);
    context.moveTo(stroke[0][0] * SKETCH_WIDTH, stroke[0][1] * SKETCH_HEIGHT);
    for (let i = 1; i < stroke.length; i++) {
      context.lineTo(stroke[i][0] * SKETCH_WIDTH, stroke[i][1] * SKETCH_HEIGHT);
    }
    context.stroke();
  }
}

export function SketchWidget(props: SketchWidgetProps) { return <SketchSession key={props.ownerId} {...props}/>; }
function SketchSession({
  strokes, onReset, canReset, legacyInk,
  onChange,
  onEnd,
  onActive,
  onAdopt,
  busy = false,
}: {
  ownerId?: string;
  strokes: number[][][];
  /** Original host ink for saved strokes that carry no RGB value. */
  legacyInk?: {rgb: number; zh: string; en: string};
  onChange: (strokes: number[][][]) => void;
  onEnd?: (strokes: number[][][]) => void;
  onActive: (active: boolean) => void;
  onAdopt: () => void;
  busy?: boolean;
} & WidgetResetProps) {
  const initialStrokes = useRef(strokes).current;
  const uiText = useWidgetText();
  const en = useWidgetEnvironment().language.startsWith("en");
  const initialInk = legacyInk?.rgb ?? defaultSketchInk;
  const palette = legacyInk ? [legacyInk, ...sketchInks] : sketchInks;
  const [ink, setInk] = useState<number>(initialInk);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lines = useRef(strokes),
    drawing = useRef(false),
    pointer = useRef<number | null>(null),
    history = useRef<number[][][][]>([]),
    before = useRef<number[][][]>([]);
  lines.current = strokes;
  useLayoutEffect(() => {
    if (canvas.current) paintSketch(canvas.current, strokes, initialInk);
  }, [strokes, initialInk]);
  useLayoutEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    const repaint = () => paintSketch(surface, lines.current, initialInk);
    const observer = new ResizeObserver(repaint);
    observer.observe(surface);
    window.addEventListener("resize", repaint);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", repaint);
    };
  }, [initialInk]);
  const callbacks = useRef({onActive, onEnd});
  callbacks.current = {onActive, onEnd};
  useEffect(() => () => {
    // The workspace can close while the pointer is still down.
    if (!drawing.current) return;
    drawing.current = false;
    pointer.current = null;
    callbacks.current.onActive(false);
    callbacks.current.onEnd?.(lines.current);
  }, []);
  const [tool, setTool] = useState<"pen" | "eraser">("pen"),
    [revision, setRevision] = useState(0);
  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return [
      Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    ];
  };
  const update = (v: number[][][]) => {
    lines.current = v;
    onChange(v);
  };
  const remember = (v: number[][][]) => {
    history.current = [...history.current.slice(-49), v];
    setRevision((n) => n + 1);
  };
  const end = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || e.pointerId !== pointer.current) return;
    drawing.current = false;
    pointer.current = null;
    onActive(false);
    if (lines.current !== before.current) remember(before.current);
    onEnd?.(lines.current);
  };
  return (
    <>
      <div className="ic-sketch-toolbar">
        <div role="group" aria-label={uiText("绘画工具")} className="ic-live-wb-sketch-tools" data-history={revision}>
          <button type="button"
            disabled={busy}
            aria-label={uiText("画笔")}
            aria-pressed={tool === "pen"}
            onClick={() => setTool("pen")}
          >
            <WidgetIcon name="pen" />
          </button>
          <button type="button"
            disabled={busy}
            aria-label={uiText("橡皮")}
            aria-pressed={tool === "eraser"}
            onClick={() => setTool("eraser")}
          >
            <WidgetIcon name="eraser" />
          </button>
          <button type="button"
            aria-label={uiText("撤销笔迹")}
            disabled={busy || (!strokes.length && !history.current.length)}
            onClick={() => {
              const next = history.current.pop() ?? lines.current.slice(0, -1);
              update(next);
              setRevision((n) => n + 1);
              onEnd?.(next);
            }}
          >
            <WidgetIcon name="undo" />
          </button>
          <button type="button"
            aria-label={uiText("清空笔迹")}
            disabled={!strokes.length || busy}
            onClick={() => {
              remember(lines.current);
              update([]);
              onEnd?.([]);
            }}
          >
            <WidgetIcon name="clear" />
          </button>
        </div>
        <div className="ic-sketch-inks" role="group" aria-label={en ? "Pen color" : "画笔颜色"}>
          {palette.map(({rgb, zh, en: name}) => (
            <button key={rgb} type="button" disabled={busy}
              aria-label={en ? name : zh} title={en ? name : zh} aria-pressed={ink === rgb}
              onClick={() => { setInk(rgb); setTool("pen"); }}>
              <span aria-hidden="true" style={{backgroundColor: inkHex(rgb)}} />
            </button>
          ))}
        </div>
      </div>
      <canvas ref={canvas} role="img" tabIndex={0}
        className="ic-agent-sketch-surface"
        data-stroke-count={strokes.length}
        aria-label={uiText("手绘批注")}
        aria-disabled={busy}
        data-tool={tool}
        onPointerDown={(e) => {
          if (busy || drawing.current || !e.isPrimary || e.button !== 0) return;
          const p = point(e);
          if (!p) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          pointer.current = e.pointerId;
          drawing.current = true;
          before.current = lines.current;
          onActive(true);
          update(
            tool === "eraser"
              ? eraseSketchAt(lines.current, p)
              : [...lines.current, [ink === initialInk ? p : [...p, ink]]],
          );
        }}
        onPointerMove={(e) => {
          if (!drawing.current || e.pointerId !== pointer.current) return;
          const p = point(e);
          if (!p) return;
          update(
            tool === "eraser"
              ? eraseSketchAt(lines.current, p)
              : lines.current.map((s, i) =>
                  i === lines.current.length - 1 ? [...s, p] : s,
                ),
          );
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
      />
      <WidgetFooter onReset={() => {remember(lines.current); if (onReset) onReset(); else {update(initialStrokes);onEnd?.(initialStrokes);} setTool("pen");setInk(initialInk);}}
        canReset={!busy && (canReset ?? (strokes !== initialStrokes))} onConfirm={onAdopt} confirmLabel={uiText("采用手绘批注")} disabled={busy || !strokes.some(s => s.length > 1)}/>
    </>
  );
}

export type SketchWidgetProps = import("react").ComponentProps<typeof SketchSession>;
