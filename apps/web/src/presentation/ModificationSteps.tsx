import type { ParameterKind } from "@mobile-input/controls";
import { isParameter, currentParameter, parameterLabel, parameterName } from "../../../../packages/core/slide-parameters";
import { useLayoutEffect, useRef } from "react";
import { Check, ChevronDown, ChevronUp, Circle, LoaderCircle, Redo2, Undo2 } from "lucide-react";
import {
  colorLabel, deckSteps, findOwner, fontLabel, ownerKey, revisionKinds,
  type ActionStamp, type LiveDeck,
} from "../../../../packages/core/live-deck";

export type Step = ReturnType<typeof deckSteps>[number];
export type PendingStep = ActionStamp & {
  key: string;
  keys: string[];
  status: string;
  busy?: boolean;
  label?: string;
  resume?: (anchor: HTMLButtonElement) => void;
};
export type StepControl = "pictures" | ParameterKind | "color" | "font" | "file" | "scan" | "capture" | "gallery" | "icon" | "sketch" | "text";
export function stepLabel(step: Step) {
  const batch = step.entry.batch;
  if (!batch && revisionKinds(step.entry).length > 1) return step.object.label;
  if (batch?.action === "selection")
    return (batch.name ?? "所选对象") + (isParameter(step.entry.kind) ? parameterName(step.entry.kind) : "");
  if (isParameter(step.entry.kind)) return step.object.label + parameterName(step.entry.kind);
  if (batch?.action === "file") return "卖点";
  if (batch?.action === "pictures") return "三列配图";
  if (batch?.action === "layout") return "页面布局";
  return batch ? (step.object.type==="background" ? "全部背景" : "全部主标题") : step.object.label;
}
function values(step: Step): [StepControl, string][] {
  return revisionKinds(step.entry).flatMap(kind => controlValue(step,kind));
}
function controlValue(step: Step, kind: Step["entry"]["kind"]): [StepControl, string][] {
  const { batch, value } = step.entry;
  if (batch?.action === "pictures") return [["pictures","3 张图片"]];
  if (batch?.action === "file") return [["file", batch.name || "本地文件"]];
  if (isParameter(kind)) return [[kind, parameterLabel(kind, currentParameter(step.object, kind, value))]];
  if (kind === "layout") return [["sketch", "新布局"]];
  if (kind === "image") return [["capture", "截图"]];
  if (kind === "reference" && value.menuReference?.source==="gallery") return [["gallery","图库风格"]];
  if (kind === "reference") return [["capture", value.pulse ? "弹跳动效" : "截图风格"]];
  if (kind === "scan") return [["scan", value.flowNodes ? "流程图" : "扫描图"]];
  if (kind === "delete") return [];
  if (kind === "icon") return [["icon", value.text || "图标"]];
  if (kind === "text") return [["text", value.flowNodes?.join(" → ") || value.text || "文字"]];
  return kind === "color" ? [["color",colorLabel(value.color)]] : [["font",fontLabel(value.fontFamily)]];
}

function phrase(step: Step, kind: StepControl) {
  if (kind === "angle") return "旋转";
  if (kind === "font-size") {
    const previous = step.object.entries[step.object.entries.indexOf(step.entry)-1];
    const before = previous && currentParameter(step.object,kind,previous.value);
    const after = currentParameter(step.object,kind,step.entry.value);
    return typeof before === "number" && typeof after === "number" && before !== after
      ? (after > before ? "放大至" : "缩小至") : "字号改为";
  }
  if (isParameter(kind)) return parameterName(kind) + "改为";
  if (kind === "font") return "字体改为";
  return "改为";
}

export function ModificationSteps({ deck, pending, open, toggle, preview, locate, adjust, reverse, active, onAnchorHidden }: {
  deck: LiveDeck;
  pending: PendingStep[];
  open: boolean;
  toggle: () => void;
  preview: (keys?: string[]) => void;
  locate: (step: Step) => void;
  adjust: (step: Step, kind: StepControl, anchor: HTMLButtonElement) => void;
  onAnchorHidden: () => void;
  reverse: (step: Step) => void;
  active?: { id: string; kind: StepControl };
}) {
  const steps = deckSteps(deck);
  type Row = {id:string; at:number; step?:Step; wait?:PendingStep};
  const byId = new Map<string,Row>();
  for (const step of steps) {
    const id = step.entry.batch?.id ?? step.entry.id;
    byId.set(id,{id,at:step.entry.at,step});
  }
  for (const wait of pending) {
    const row = byId.get(wait.id);
    if (!row?.wait?.busy) byId.set(wait.id,{...row,id:wait.id,at:wait.at,wait});
  }
  const rows = Array.from(byId.values()).sort((a,b) => a.at - b.at);
  const visibleRows = open ? rows : rows.slice(-1);
  const list = useRef<HTMLOListElement>(null);
  const previewRow = useRef<string | undefined>(undefined);
  function previewStep(id?: string, keys?: string[]) {
    previewRow.current = id;
    preview(keys);
  }
  // A cancelled operation can remove its row without firing pointerleave.
  useLayoutEffect(() => {
    if (previewRow.current && !visibleRows.some(row => row.id === previewRow.current)) {
      previewStep();
    }
  });
  const last = rows.at(-1)?.id;
  const previous = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (open && !active && last && last !== previous.current) {
      if (list.current) list.current.scrollTop = list.current.scrollHeight;
    }
    if (!active) previous.current = open ? last : undefined;
  },[last, open, active?.id]);
  if (!rows.length) return null;
  return (
    <aside className="ld-steps" aria-label="修改步骤" data-collapsed={!open || undefined}>
      <button className="ld-button ld-steps-heading" onClick={toggle} aria-expanded={open}
        aria-label={open ? "收起修改步骤" : "展开修改步骤"}>
        {open && <>修改步骤 <small aria-live="polite">{rows.filter(r => !r.wait && r.step?.applied).length}/{rows.length}</small></>}
        {open ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
      </button>
      <ol ref={list} aria-label={open ? "修改记录" : "最近修改"} aria-live={open ? "off" : "polite"} onScroll={e => {
        const anchor = e.currentTarget.querySelector('[data-active="true"]')?.getBoundingClientRect();
        const bounds = e.currentTarget.getBoundingClientRect();
        if (anchor && (anchor.bottom <= bounds.top || anchor.top >= bounds.bottom)) onAnchorHidden();
      }}>{visibleRows.map(row => {
        const {step:s, wait} = row;
        const key = s?.key ?? wait!.key;
        const keys = s?.entry.batch?.keys ?? wait?.keys ?? [key];
        const page = (s?.pageIndex ?? deck.pages.findIndex(p => key.startsWith(ownerKey(p.id)))) + 1;
        const object = s?.object ?? findOwner(deck, key).object;
        const label = s ? stepLabel(s) : wait?.label ?? object?.label ?? "";
        const name = object && label.startsWith(object.label) ? object.label : label;
        const titles = s ? s.entry.batch && !s.entry.batch.action : wait?.label === "全部主标题" || wait?.label === "全部背景";
        const links = s ? values(s) : [];
        const multi = links.length > 1;
        const state = wait ? "waiting" : s?.applied ? "done" : "undone";
        const action = s?.entry.batch?.action === "file" ? "参考" :
          s?.entry.kind === "scan" ? "添加" : s?.entry.kind === "image" ? "换为" :
          s?.entry.kind === "delete" ? "删除" : "改为";
        return (
          <li key={row.id} data-multi={multi || undefined} data-step-key={key} data-state={state} aria-busy={!!wait?.busy}
            onPointerEnter={() => previewStep(row.id, keys)} onPointerLeave={() => previewStep()}
            onFocus={() => previewStep(row.id, keys)}
            onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) previewStep(); }}
            onClick={e => { if (s && !(e.target as Element).closest("button")) locate(s); }}>
            {wait?.busy ? <LoaderCircle className="ld-step-mark ld-step-spinner" aria-label="处理中" size={15}/> :
              state === "done" ? <Check className="ld-step-mark" aria-label="已完成" size={15}/> :
              <Circle className="ld-step-mark" aria-label={wait ? "等待中" : "已撤销"} size={11}/>}
            <div className="ld-step-line" data-parameter-step={s && isParameter(s.entry.kind) || undefined}>
              <button type="button" className="ld-step-object" disabled={!s}
                onPointerEnter={() => previewStep(row.id, keys)}
                onClick={() => s && locate(s)} aria-description={s?.entry.prompt}>
                {!titles && <span>P{page} · </span>}{action === "删除" && !wait && action}
                <strong>{name}</strong>{label.slice(name.length)}{multi && "，"}
              </button>
              {wait && !(s && wait.busy) && (wait.resume || active?.id === row.id
                ? <button className="ld-step-value" data-active={active?.id === row.id}
                    onClick={e => wait.resume ? wait.resume(e.currentTarget) : onAnchorHidden()}>{wait.status}</button>
                : <span className="ld-step-status">{wait.status}</span>)}
              {links.length === 1 && <span>{action}</span>}
              {s && links.map(([kind, text], index) =>
                multi ? <span className="ld-step-clause" key={kind}>{phrase(s,kind)}
                  <button className="ld-step-value" data-active={active?.id === row.id && active.kind === kind}
                    onClick={e => adjust(s,kind,e.currentTarget)}>{text}</button>{index < links.length - 1 && "，"}
                </span> : <button className="ld-step-value" key={kind} title={text}
                  data-active={active?.id === row.id && active.kind === kind}
                  onClick={e => adjust(s, kind, e.currentTarget)}>{text}</button>)}
              {state === "undone" && <small>已撤销</small>}
            </div>
            {s && !wait && (s.undo || s.redo) && <button className="ld-step-reverse"
              aria-label={(s.undo ? "撤销" : "重做") + (titles ? (s.object.type==="background" ? "所有页背景修改" : "所有页主标题修改") : "第" + page + "页" + label)}
              onClick={e => { reverse(s); if (e.detail) e.currentTarget.blur(); }}>
              {s.undo ? <Undo2 size={15}/> : <Redo2 size={15}/>}
            </button>}
          </li>
        );
      })}</ol>
    </aside>
  );
}
