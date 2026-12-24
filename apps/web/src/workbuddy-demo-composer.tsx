import {MaterialCardView} from "@mobile-input/controls/attachment-card";
import {AgentComposer} from "./agent-input-view";
import { TaskWebSearch } from "../../../packages/input-controls/example/task-web-search";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronLeft,
  FileText,
  Folder,
  ImagePlus,
  LayoutTemplate,
  Mic,
  Plus,
  ShieldCheck,
} from "lucide-react";
import {

  CaptureTile,
  InlineChip,
  renderInlineChip,
} from "@mobile-input/controls";
import {
  demoNativeParameters,
  demoControlAnchor,
  type DemoMaterial,
} from "../../../packages/core/workbuddy-demo-state";
import {
  controlDefinitions,
  controlLabel,
  valueLabel,
} from "../../../packages/core/workbuddy-demo-controls";
import { SentenceComposer } from "./workbuddy-demo-sentence-composer";
import { isAgentCapability } from "./workbuddy-demo-recommendations";
import { uiText } from "./i18n";
import {
  ControlsIndex,
  ControlIcon,
  controlOptionArtwork,
} from "./workbuddy-demo-controls";
import { MaterialImage } from "./workbuddy-demo-material-views";
import { WorkbuddyWidgetHost } from "./workbuddy-demo-widget-host";
import type { ReadyDemoController } from "./workbuddy-demo-controller";
export function WorkbuddyDemoComposer({
  model,
}: {
  model: ReadyDemoController;
}) {
  const {
    draft,
    panel,
    setPanel,
    setDrawing,
    busy,
    setBusy,
    language,
    controlEvent,
    pick,
    removeCapture,
    changeParameter,
    setCamera,
    changeSketch,
    adoptSketch,
    polish,
    addMenu,
    setAddMenu,
    afterSpeech,
    openPanel,
    invokeControl,
    drawing,
    phase,
    toggleVoice,
    sent,
    send,
    stopForTyping,
    area,
    recommendations,
    removeControl,
    openParameter,
    showDebugControls,
    createExample,
    setPreview,
    removeMaterial,
    report,
    editText,
  } = model;
  const anchorRoot = useRef<HTMLDivElement>(null);
  const controlsId = useId();
  const boundScans = draft.captures?.filter(item => item.kind === "scanner" && item.confirmed) ?? [];
  const [searchOwner, armSearch] = useState<string>();
  const [composing, setComposing] = useState(false);
  useEffect(() => {
    armSearch(undefined);
    setComposing(false);
  }, [draft.id]);
  const pendingSketch = Object.entries(draft.sketches).find(
    ([, lines]) => lines.length,
  );
  const capabilities = (draft.controls ?? []).filter(c => isAgentCapability(c.kind));
  const capabilityTitle = language === "en" ? "Agent capability recommendations" : "Agent 能力推荐";
  function materialTile(material: DemoMaterial, photoPanel = false): ReactNode {
    return (
      <MaterialCardView key={material.id} name={material.name}
        thumbnail={material.kind === "document" ? undefined : <MaterialImage material={material}/>}
        onPreview={() => {
          if (material.kind === "sketch") openPanel({kind:"sketch",scope:material.scope || "全文"});
          else if (material.kind === "photo" && !photoPanel) openPanel({kind:"photo",scope:material.scope || "全文"});
          else setPreview(material);
        }}
        onRemove={()=>removeMaterial(material.id)}/>

    );
  }
  return (
    <div ref={anchorRoot} className="demo-input-stack deck-compose-desktop">
      {showDebugControls && (
        <ControlsIndex
          language={language}
          onOpen={kind => {
            if (kind === "scanner") openPanel({kind, scope: "全文", deferCamera: true});
            else invokeControl(kind);
          }}
          onExample={createExample}
        />
      )}
      <WorkbuddyWidgetHost
        model={model}
        anchorRoot={anchorRoot}
        controlsId={controlsId}
        materialTile={materialTile}
      />
      <AgentComposer
        className="deck-composer demo-composer ic-demo-composer"
        label={uiText("小艺Work 任务输入区")}
        afterContent={capabilities.length > 0 && (
          <div className="demo-capabilities" role="group" aria-label={capabilityTitle}>
            <span className="demo-capabilities-title">{capabilityTitle}</span>
            {capabilities.map(c => (
              <span key={draft.id + c.id} className="demo-capability" data-reveal={c.origin === "recommended" && !c.seen || undefined}>
                <InlineChip
                  token={{
                    id: c.id, kind: c.kind, role: controlLabel(c.kind, language),
                    phrase: c.phrase, label: valueLabel(c, language), value: c.value[0] || "",
                    origin: c.origin, semanticState: c.origin === "recommended" ? "ambiguous-recommendation" : "default-selected",
                    removable: c.origin === "recommended", animate: c.origin === "recommended" && !c.seen,
                    sweepKey: draft.id + ":" + c.id + ":" + c.revision,
                    iconSrc: c.value.length === 1 && isAgentCapability(c.kind) ? controlOptionArtwork(c.kind, c.value[0]) : undefined,
                  }}
                  disabled={busy} expanded={panel?.id === c.id} controlsId={controlsId}
                  onOpen={() => afterSpeech(() => openParameter(c.id))}
                  onRemove={() => removeControl(c.id)}
                />
              </span>
            ))}
          </div>
        )}
        footer={
          <>
            <div className="demo-add">
              <button
                aria-label={uiText("添加内容")}
                aria-expanded={addMenu}
                onClick={() => setAddMenu(!addMenu)}
                disabled={busy || drawing}
              >
                <Plus size={20} />
              </button>
              {addMenu && (
                <div className="demo-add-menu">
                  <button
                    onClick={() => {
                      setAddMenu(false);
                      pick("document");
                    }}
                  >
                    <FileText size={17} />
                    {uiText("参考文件")}
                  </button>
                  <button
                    onClick={() => openPanel({ kind: "photo", scope: "全文" })}
                  >
                    <ImagePlus size={17} />
                    {uiText("图片")}
                  </button>
                  <button onClick={() => {setAddMenu(false); openPanel({kind:"photo",scope:"全文"}); setCamera({owner:draft.id,scope:"全文"});}}>
                    <Camera size={17}/>{uiText("拍摄")}
                  </button>
                  <button
                    onClick={() => openPanel({ kind: "sketch", scope: "全文" })}
                  >
                    <LayoutTemplate size={17} />
                    {uiText("布局草图")}
                  </button>
                  {controlDefinitions
                    .filter(
                      (c) => !["document", "photo", "sketch"].includes(c.kind),
                    )
                    .map((c) => (
                      <button
                        key={c.kind}
                        onClick={() => invokeControl(c.kind)}
                      >
                        <ControlIcon kind={c.kind} />
                        {controlLabel(c.kind, language)}
                      </button>
                    ))}
                </div>
              )}
            </div>
            <span className="demo-footer-space" />
            <button
              className="demo-voice"
              aria-label={uiText(
                phase === "idle" ? "开始语音输入" : "停止语音输入",
              )}
              aria-pressed={phase !== "idle"}
              data-phase={phase}
              disabled={busy || drawing || phase === "stopping"}
              onClick={() => {armSearch(draft.id);toggleVoice();}}
            >
              <Mic size={20} />
            </button>
            <button
              className="demo-send"
              aria-label={uiText("发送请求")}
              data-accepted={sent}
              disabled={
                busy ||
                polish.pending ||
                draft.requests.some((r) => r.status === "running") ||
                drawing ||
                !draft.text.trim() ||
                phase !== "idle"
              }
              onClick={send}
            >
              <ArrowUp size={20} />
            </button>
          </>
        }
      >
        {(draft.materials.length > 0 ||
          draft.captures?.some((c) => c.confirmed)) && (
          <div className="demo-attachments" aria-label={uiText("已确认的材料")}>
            {draft.materials.map((m) => materialTile(m))}
            {draft.captures
              ?.filter((c) => c.confirmed)
              .map((c) => (
                <CaptureTile
                  key={draft.id + c.id}
                  compact
                  item={c}
                  onRemove={() => removeCapture(draft.id, c.id)}
                />
              ))}
          </div>
        )}
        <div
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
              event.preventDefault();
              if (!busy && !drawing && phase === "idle") send();
            }
          }}
        >
          <SentenceComposer
            ref={area}
            label={uiText("小艺Work 任务输入")}
            preserveSourceClipboard
            preserveCaretAfterInlineChips
            inputMode="text"
            text={draft.text}




            disabled={busy}
            placeholder={uiText("今天帮你做些什么？")}
            onFocus={stopForTyping}
            onSelect={polish.select}
            onChange={(text) => {
              armSearch(draft.id);
              editText(draft.id, text);
            }}

            live={{
              controlsId,
              containedRemove: true,
              renderChip: (token, events) =>
                renderInlineChip({
                  ...events,
                  token: {
                    ...token,
                    semanticState: token.semanticState ?? (token.origin === "recommended" ? "ambiguous-recommendation" : "default-selected"),
                  },
                  onRemoveMaterial: token.boundMaterialId ? () => removeCapture(draft.id, token.boundMaterialId!) : undefined,
                  expanded: panel?.id === token.id,
                  controlsId,
                  disabled: busy,
                  language,
                  uiText,
                  assetBase: "./input-controls",
                }),
              parameters: [
                ...demoNativeParameters(draft).map((parameter) => {
                  const file =
                    parameter.kind === "document"
                      ? draft.materials.find(
                          (material) =>
                            material.kind === "document" &&
                            material.scope === parameter.scope,
                        )
                      : undefined;
                  return {
                    ...(file ? { ...parameter, label: file.name } : parameter),
                    origin: "explicit" as const,
                    iconSrc:
                      parameter.kind === "color"
                        ? undefined
                        : "./input-controls/assets/xiaoyi-work/design-inline-" +
                          parameter.kind +
                          ".svg",
                  };
                }),
                ...[
                  ...(draft.controls || []).filter(
                    (c) =>
                      !(
                        c.detached &&
                        (c.kind === "capture" || c.kind === "scanner")
                      ),
                  ),
                  ...recommendations.loading,
                ].filter(c => !isAgentCapability(c.kind)).map(
                  (c) => ({
                    ...(c.kind === "scanner" ? {
                      boundMaterialId: boundScans[0]?.id,
                      additionalObjectCount: Math.max(0, boundScans.length - 1),
                      semanticState: boundScans.length ? "object-bound" as const
                        : c.origin === "recommended" ? "ambiguous-recommendation" as const : "needs-input" as const,
                    } : {}),
                    preparing: recommendations.loading.includes(c),
                    id: c.id,
                    kind: c.kind,
                    role: c.role || controlLabel(c.kind, language),
                    scope: c.scope || "全文",
                    start: c.detached
                      ? draft.text.length
                      : c.presentation === "append"
                        ? demoControlAnchor(c, draft)
                        : c.start,
                    end: c.detached
                      ? draft.text.length
                      : c.presentation === "append"
                        ? demoControlAnchor(c, draft)
                        : c.end,
                    phrase:
                      c.detached || c.presentation === "append" ? "" : c.phrase,
                    label: c.kind === "scanner"
                      ? boundScans[0]?.name ?? (c.origin === "recommended"
                        ? (language === "en" ? "Capture a reference" : "拍摄参考材料")
                        : c.phrase || controlLabel(c.kind, language))
                      : c.value.length
                      ? valueLabel(c, language) +
                        (c.kind === "duration" && c.presentation === "append"
                          ? language === "en"
                            ? " minutes"
                            : "分钟"
                          : "")
                      : c.origin === "explicit"
                        ? c.phrase
                        : controlLabel(c.kind, language),
                    value: c.value[0] || "",
                    manual: c.origin === "manual",
                    origin: c.origin,
                    removable: c.reason === "related-intent",
                    animate: c.origin === "recommended" && !c.seen,
                    sweepKey: draft.id + ":" + c.id + ":" + c.revision,
                    iconSrc:
                      c.kind === "color" || c.kind === "polish"
                        ? undefined
                        : "./input-controls/assets/xiaoyi-work/design-inline-" +
                            c.kind +
                            ".svg",
                    recommendationIconSrc:
                      "./input-controls/assets/xiaoyi-work/design-inline-sparkles.svg",
                  }),
                ),
              ].filter(recommendations.inlineVisible).sort((a, b) => a.start - b.start),
              remove: removeControl,
              active: panel?.id || null,
              open: openParameter,
            }}
          />
          <TaskWebSearch key={draft.id} text={draft.text} language={language}
            enabled={searchOwner===draft.id && !composing && !busy && !polish.pending && phase==='idle'}
            edit={change=>{
              const current=model.latest.current;
              if(current?.active!==draft.id)return;
              const live=current.drafts.find(item=>item.id===draft.id);
              if(!live)return;
              const next=change(live.text);
              if(next!==live.text)editText(live.id,next);
            }}/>
        </div>
      </AgentComposer>
      <div className="wb-composer-options">
        <button onClick={() => pick("document")}>
          <Folder size={16} />
          {uiText("选择工作空间")}
          <ChevronDown size={12} />
        </button>
        <button
          aria-disabled="true"
          onClick={() =>
            report("GPT 可生成可编辑的演示文稿、文档和 Web／小程序原型。")
          }
        >
          <ShieldCheck size={16} />
          {uiText("默认权限")}
          <ChevronDown size={12} />
        </button>
      </div>
      {
        <div className="demo-pending">
          {draft.captures?.some((c) => !c.confirmed) && (
            <button
              onClick={() =>
                invokeControl(
                  draft.captures!.find((c) => !c.confirmed)!.kind === "scanner"
                    ? "scanner"
                    : "capture",
                )
              }
            >
              {language === "en"
                ? "Capture awaiting confirmation"
                : "扫描或屏幕材料待确认"}
            </button>
          )}
          {draft.pendingPhotos.length > 0 && (
            <button onClick={() => openPanel({ kind: "photo", scope: "全文" })}>
              {draft.pendingPhotos.length} {uiText("张图片待确认")}
              <ChevronLeft size={13} style={{ transform: "rotate(180deg)" }} />
            </button>
          )}
          {pendingSketch && (
            <button
              onClick={() =>
                openPanel({ kind: "sketch", scope: pendingSketch[0] })
              }
            >
              {uiText("布局草图待确认")}
              <ChevronLeft size={13} style={{ transform: "rotate(180deg)" }} />
            </button>
          )}
        </div>
      }
    </div>
  );
}
