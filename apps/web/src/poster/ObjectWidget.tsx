import { Pencil } from "lucide-react";
import { InlineChip, widgetWidths } from "@mobile-input/controls";
import {
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { useObjectPanel } from "./useObjectPanel";

// Keep the trigger in normal flow. The mouse panel may expand above or below it.
export function ObjectWidget({
  target,
  groupTargets,
  spot,
  status,
  paper,
  width,
  fitPanel = false,
  pinAnchor = false,
  centered = false,
  historyAnchor,
  label,
  kind = "document",
  value,
  open,
  onToggle,
  children,
  hidden = false,
  actions,
  onHover,
  triggerMode = "chip",
}: {
  target: string;
  groupTargets?: string[];
  spot?: { x: number; y: number };
  status?: string;
  paper: RefObject<HTMLDivElement | null>;
  width?: number;
  fitPanel?: boolean;
  pinAnchor?: boolean;
  centered?: boolean;
  historyAnchor?: HTMLButtonElement;
  label: string;
  kind?: string;
  value?: string;
  open: boolean;
  onToggle: () => void;
  children?: ReactNode;
  hidden?: boolean;
  actions?: ReactNode;
  triggerMode?: "chip" | "edit-icon" | "none";
  onHover?: (over: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null),
    id = useId();
  const trigger = useRef<HTMLSpanElement>(null);
  const focusWasInside = useRef(false);
  useLayoutEffect(() => {
    if (
      !open &&
      focusWasInside.current &&
      document.activeElement === document.body
    ) {
      trigger.current?.querySelector("button")?.focus({ preventScroll: true });
    }
    focusWasInside.current = false;
  }, [open]);
  const defaultWidth = Object.prototype.hasOwnProperty.call(widgetWidths, kind)
    ? widgetWidths[kind as keyof typeof widgetWidths]
    : widgetWidths.document;
  const { compact, alignEnd, offset, ...pos } = useObjectPanel(
    target,
    paper,
    root,
    width ?? defaultWidth,
    hidden ? "hidden" : String(open),
    fitPanel,
    centered,
    pinAnchor,
    historyAnchor,
    groupTargets,
    spot,
  );
  return (
    <div
      ref={root}
      className="pe-widget-pair"
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
      data-owner={target}
      data-open={open}
      data-compact={compact || undefined}
      style={{ ...pos, alignItems: alignEnd ? "flex-end" : undefined, transform: centered ? "translateY(-50%)" : pos.transform, visibility: hidden ? "hidden" : undefined }}
    >
      {!historyAnchor && <div className="pe-object-chip-row">
        {triggerMode !== "none" && (
          <span
            ref={trigger}
            data-action={target}
            className="pe-object-chip-anchor input-controls-theme"
          >
            {triggerMode === "edit-icon" ? (
              <button
                type="button"
                className="pe-edit-icon"
                aria-label={"调整" + label}
                aria-expanded={open}
                onClick={onToggle}
              >
                <Pencil size={15} aria-hidden="true" />
              </button>
            ) : (
              <InlineChip
                token={{
                  id,
                  kind,
                  role: label,
                  phrase: label,
                  label: status ? label + " · " + status : label,
                  value: value ?? label,
                  semanticState: "default-selected",
                }}
                expanded={open}
                controlsId={id}
                surfaceContext="artifact"
                onOpen={onToggle}
              />
            )}
          </span>
        )}
        {actions}
      </div>}
      {open && (
        <div
          className="pe-widget-body"
          style={offset ? { position: "relative", left: offset } : undefined}
          data-controls-surface="canvas"
          id={id}
          onFocusCapture={() => {
            focusWasInside.current = true;
          }}
          onBlurCapture={(e) => {
            if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
              focusWasInside.current = false;
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
