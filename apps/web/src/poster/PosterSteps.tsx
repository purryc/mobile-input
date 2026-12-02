import { useId, useRef, useState, type ReactNode } from "react";
import {
  AnchoredPanel,
  useWidgetEnvironment,
  AuxiliaryPanel,
  ColorWidget,
  FontWidget,
  InlineChip,
  PaletteWidget,
  WidgetFooter,
} from "@mobile-input/controls";
import { ChevronDown, ChevronRight, Redo2, Undo2 } from "lucide-react";
import {
  iconNames,
  targetLabel,
  type Poster,
  type PosterSubject,
  type PosterTarget,
} from "../../../../packages/core/workbuddy-poster";
import { paletteDefinition } from "../../../../packages/core/poster-adjustments";
import { ProductCapture } from "./ProductCapture";
import { featureIcons } from "./FeatureLayers";
import {
  currentStepValue,
  englishTarget,
  displayValue,
  stepLabel,
  swatch,
  type EditStep,
} from "./poster-steps";

type Props = {
  poster: Poster;
  steps: EditStep[];
  openId?: string;
  open: (id?: string) => void;
  hover: (step?: EditStep) => void;
  history: (target: PosterTarget, redo: boolean) => void;
  sceneAction:(step:EditStep,action:"open"|"undo"|"redo")=>void;
  commit: (step: EditStep, value: string | PosterSubject) => void;
  captureReply: (id: string, reply: string, failed: boolean) => void;
};
export function StepEditor({
  poster,
  step,
  close,
  keepOpen = false,
  captureReply,
  commit,
}: {
  poster: Poster;
  step: EditStep;
  close: () => void;
  keepOpen?: boolean;
  commit: Props["commit"];
  captureReply: Props["captureReply"];
}) {
  const { language } = useWidgetEnvironment();
  const original = currentStepValue(poster, step);
  const [draft, setDraft] = useState(original);
  const [turnId] = useState(() => crypto.randomUUID());
  function confirm() {
    if (draft !== currentStepValue(poster, step)) commit(step, draft);
    if (!keepOpen) close();
  }
  const label = stepLabel(step, language.startsWith("en")),
    prop = step.property;
  if (prop === "product")
    return (
      <ProductCapture
        currentProduct={original}
        focusOnOpen
        onClose={() => {
          captureReply(turnId, "已取消截图，保留当前产品图。", false);
          close();
        }}
        onError={(message) => captureReply(turnId, message, true)}
        onAdopt={(subject) => {
          if (subject.png !== original) commit(step, subject);
          if (!keepOpen) close();
        }}
      />
    );
  let body: ReactNode;
  if (swatch(prop))
    body = (
      <ColorWidget
        ownerId={step.id}
        label={label}
        value={draft}
        onChange={setDraft}
        onDone={confirm}
        onActive={() => {}}
      />
    );
  else if (prop === "palette" || prop === "font") {
    const props = {
      owner: step.id,
      language,
      onEvent: (event: { type: string; value?: string[] }) => {
        if (event.type === "close") confirm();
        else if (event.value) setDraft(event.value[0] ?? "");
      },
    };
    const binding = {
      id: step.id,
      origin: "manual" as const,
      value: draft ? [draft] : [],
    };
    body =
      prop === "font" ? (
        <FontWidget {...props} binding={{ ...binding, kind: "font" }} />
      ) : (
        <PaletteWidget
          {...props}
          binding={{ ...binding, kind: "palette" }}
          definition={{ ...paletteDefinition, kind: "palette" }}
        />
      );
  } else {
    const valid =
      prop === "size"
        ? Number(draft) >= 8 && Number(draft) <= 160
        : !!draft.trim();
    body = (
      <>
        {prop === "icon" ? (
          <div className="pe-step-icons">
            {iconNames.map((name) => {
              const Icon = featureIcons[name];
              return (
                <button
                  key={name}
                  aria-pressed={draft === name}
                  onClick={() => setDraft(name)}
                >
                  <Icon size={16} />
                  {name}
                </button>
              );
            })}
          </div>
        ) : (
          <input
            aria-label={label}
            className="pe-step-value"
            type={prop === "size" ? "number" : "text"}
            min={8}
            max={160}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing && valid)
                confirm();
            }}
          />
        )}
        <WidgetFooter
          onReset={() => setDraft(original)}
          canReset={draft !== original}
          onConfirm={confirm}
          disabled={!valid}
        />
      </>
    );
  }
  return (
    <AuxiliaryPanel title={label} onClose={close}>
      {body}
    </AuxiliaryPanel>
  );
}
function StepRow({
  step,
  index,
  canUndo,
  canRedo,
  ...props
}: Props & {
  step: EditStep;
  index: number;
  canUndo: boolean;
  canRedo: boolean;
}) {
  const anchor = useRef<HTMLSpanElement>(null),
    id = useId(),
    expanded = props.openId === step.id;
  const en = useWidgetEnvironment().language.startsWith("en");
  const text = displayValue(step, en),
    label = stepLabel(step, en);
  return (
    <li
      data-step-target={step.scene?.target ?? step.target}
      data-applied={step.applied}
      onPointerEnter={() => props.hover(step)}
      onPointerLeave={() => props.hover()}
      onFocus={() => props.hover(step)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) props.hover();
      }}
    >
      <span className="pe-step-name">
        <span className="pe-step-number">{index + 1}.</span>
        <span className="pe-step-label" title={label}>{label}</span>
      </span>
      <span ref={anchor} className="pe-step-anchor">
        <InlineChip
          expanded={expanded}
          controlsId={id}
          surfaceContext="artifact"
          token={{
            id: step.id,
            role: label,
            phrase: step.prompt,
            label: text,
            value: step.value,
            kind: swatch(step.property) ? "color" : step.property,
            iconSrc: step.thumbnail,
            semanticState: "default-selected",
          }}
          onOpen={() => step.scene ? props.sceneAction(step,"open") : props.open(expanded ? undefined : step.id)}
        />
      </span>
      {!step.applied && <small className="pe-step-status">{en ? "Undone" : "已撤销"}</small>}
      {(canUndo || canRedo) && (
        <button
          className="pe-step-history"
          aria-label={step.scene ? (canRedo?"重做":"撤销")+stepLabel(step) :
            en
              ? (canRedo ? "Redo " : "Undo ") + englishTarget(step.target)
              : (canRedo ? "重做" : "撤销") + targetLabel(step.target)
          }
          onClick={() => {
            if(step.scene){props.sceneAction(step,canRedo?"redo":"undo");return;}
            props.open();
            props.history(step.target, canRedo);
          }}
        >
          {canRedo ? <Redo2 size={15} /> : <Undo2 size={15} />}
        </button>
      )}
      <AnchoredPanel
        anchor={anchor}
        open={expanded}
        id={id}
        width={step.property === "product" ? 360 : 320}
        label={label}
        onClose={() => props.open()}
      >
        {expanded && (
          <StepEditor
            poster={props.poster}
            step={step}
            close={() => props.open()}
            commit={props.commit}
            captureReply={props.captureReply}
          />
        )}
      </AnchoredPanel>
    </li>
  );
}
export function PosterSteps(props: Props) {
  const heading = useWidgetEnvironment().language.startsWith("en")
    ? "Edit steps"
    : "修改步骤";
  const [collapsed, setCollapsed] = useState(false);
  const latest = new Map<string, string>(),
    next = new Map<string, string>();
  for (const step of props.steps) {
    const owner=step.scene?.target??step.target;
    if (step.applied) latest.set(owner, step.id);
    else if (!next.has(owner)) next.set(owner, step.id);
  }
  if (!props.steps.length) return null;
  return (
    <aside
      className="pe-steps input-controls-theme"
      aria-label={heading}
      data-collapsed={collapsed}
    >
      <button
        className="pe-steps-heading"
        aria-expanded={!collapsed}
        onClick={() => {
          setCollapsed(!collapsed);
          props.open();
          props.hover();
        }}
      >
        {heading}{" "}
        <small>
          {props.steps.filter((s) => s.applied).length}/{props.steps.length}
        </small>
        {collapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
      </button>
      {!collapsed && (
        <ol>
          {props.steps.map((step, index) => (
            <StepRow
              key={step.id}
              {...props}
              step={step}
              index={index}
              canUndo={latest.get(step.scene?.target??step.target) === step.id}
              canRedo={next.get(step.scene?.target??step.target) === step.id}
            />
          ))}
        </ol>
      )}
    </aside>
  );
}
