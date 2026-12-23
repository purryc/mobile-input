import {useEffect, useState} from "react";
import {PresentationEditor} from './presentation/PresentationEditor';
import { X } from "lucide-react";
import {
  WidgetProvider,
  CameraCapture,
} from "@mobile-input/controls";
import {
  editDemoText as parseDemoText,
} from "../../../packages/core/workbuddy-demo-state";
import { uiText, setUILanguage } from "./i18n";
import {
  XiaoyiWorkShell,
  XiaoyiSidebar,
  XiaoyiSettings,
  readPromptStyle,
  XiaoyiHome,
} from "./workbuddy-demo-shell";
import {
  MaterialImage,
  MaterialDownload,
} from "./workbuddy-demo-material-views";
import { DemoTaskView } from "./workbuddy-demo-results";
import { useWorkbuddyDemoController } from "./workbuddy-demo-controller";
import { WorkbuddyDemoComposer } from "./workbuddy-demo-composer";
const editDemoText = (
  draft: Parameters<typeof parseDemoText>[0],
  text: string,
) => parseDemoText(draft, text, true);
export function WorkbuddyDemoApp() {
  const model = useWorkbuddyDemoController();
  const [promptStyle, setPromptStyle] = useState(readPromptStyle);
  const [view, setView] = useState<{latest:string; request?:string; file?:string}>();
  const {
    language,
    settingsOpen,
    setSettingsOpen,
    showDebugControls,
    toggleDebugControls,
    state,
    latest,
    collapsed,
    setCollapsed,
    searchOpen,
    setSearchOpen,
    search,
    setSearch,
    saving,
    loadError,
    error,
    setError,
    saveFailed,
    panel,
    setPanel,
    setAddMenu,
    camera,
    setCamera,
    preview,
    setPreview,
    clearOpen,
    setClearOpen,
    clearing,
    clearDemoData,
    busy,
    picker,
    speech,
    pickBinding,
    speechBinding,
    draft,
    afterSpeech,
    switchDraft,
    createDraft,
    receiveFiles,
    stopGeneration,
    retryGeneration,
    report,
    commit,
    update,
  } = model;
  useEffect(()=>setView(undefined), [draft?.id, draft?.requests[0]?.id]);
  if (!draft || !state)
    return (
      <div className="demo-loading">
        {uiText(loadError || "正在打开小艺Work…")}
        {loadError && (
          <button onClick={() => location.reload()}>
            {uiText("重新加载")}
          </button>
        )}
      </div>
    );
  const composer = <WorkbuddyDemoComposer model={{ ...model, draft, state }} />;
  const latestRequest = draft.requests[0];

  const active = view && view.latest === latestRequest?.id ? view : undefined;
  const owner = active ? draft.requests.find(r=>r.id===active.request) : latestRequest;
  const artifact = owner?.artifacts?.find(a=>active ? a.id===active.file :
    (a.liveDeck && (a.liveDeck.source !== "generated" || owner.status==="complete")));
  const liveDeck = artifact?.liveDeck;
  const settings = (
    <XiaoyiSettings
      homeStyle={latestRequest ? undefined : promptStyle}
      onStyle={setPromptStyle}
      settingsOpen={settingsOpen}
      setSettingsOpen={setSettingsOpen}
      language={language}
      onLanguage={(value) => {
        speech.current?.cancel();
        speechBinding.current = null;
        setUILanguage(value === "en" ? "en" : "zh-CN");
      }}
      showDebugControls={showDebugControls}
      toggleDebugControls={toggleDebugControls}
    />
  );

  return (
    <WidgetProvider language={language} translate={uiText} assetBase="./input-controls">
      <XiaoyiWorkShell
        collapsed={collapsed}
        sidebar={
          <XiaoyiSidebar
            settings={liveDeck ? settings : null}
            state={state}
            draft={draft}
            collapsed={collapsed}
            setCollapsed={setCollapsed}
            searchOpen={searchOpen}
            setSearchOpen={setSearchOpen}
            search={search}
            setSearch={setSearch}
            createDraft={createDraft}
            switchDraft={switchDraft}
            busy={busy}
            panel={panel}
            saving={saving}
            saveFailed={saveFailed}
            report={report}
            onClear={() => {
              speech.current?.cancel();
              setClearOpen(true);
            }}
          />
        }
        settings={liveDeck ? null : settings}
        overlays={
          <>
            <input
              hidden
              type="file"
              multiple
              ref={picker}
              onChange={(event) => {
                const binding = pickBinding.current,
                  files = Array.from(event.target.files || []);
                if (binding) void receiveFiles(files, binding);
                event.target.value = "";
              }}
            />
            {error && (
              <div className="demo-toast" role="alert">
                {uiText(error)}
                <button
                  aria-label={uiText("关闭提示")}
                  onClick={() => setError("")}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            {saveFailed && (
              <div className="demo-save-error" role="alert">
                {uiText(
                  "本地保存失败，请释放浏览器存储后重试。当前输入仍保留。",
                )}
                <button
                  onClick={() => {
                    if (latest.current) commit(latest.current);
                  }}
                >
                  {uiText("重试保存")}
                </button>
              </div>
            )}
            {camera && (
              <CameraCapture
                key={camera.owner}
                onClose={() => setCamera(null)}
                onError={report}
                onCapture={(file) =>
                  void receiveFiles([new File([file], "拍摄图片.jpg", {type:file.type})], { ...camera, kind: "photo" })
                }
              />
            )}
            {preview && (
              <div
                className="demo-modal"
                role="dialog"
                aria-modal="true"
                aria-label={uiText("材料预览")}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setPreview(null);
                }}
              >
                <section>
                  <header>
                    <b>{preview.name}</b>
                    <button
                      autoFocus
                      aria-label={uiText("关闭预览")}
                      onClick={() => setPreview(null)}
                    >
                      <X />
                    </button>
                  </header>
                  {preview.kind !== "document" && (
                    <MaterialImage material={preview} />
                  )}
                  <MaterialDownload material={preview} />
                </section>
              </div>
            )}
            {clearOpen && (
              <div
                className="demo-modal"
                role="dialog"
                aria-modal="true"
                aria-label={uiText("清理演示")}
              >
                <section className="demo-confirm">
                  <h2>{uiText("清理这份演示？")}</h2>
                  <p>{uiText("将删除当前列表中的个人任务、材料和编辑记录，并重置所有示例。已隐藏的海报会保留。")}</p>
                  <div>
                    <button autoFocus disabled={clearing} onClick={() => setClearOpen(false)}>
                      {uiText("保留")}
                    </button>
                    <button
                      className="demo-primary"
                      disabled={clearing}
                      onClick={() => void clearDemoData()}
                    >
                      {uiText("清理演示数据")}
                    </button>
                  </div>
                </section>
              </div>
            )}
          </>
        }
      >
        {liveDeck && artifact ? (
          <PresentationEditor key={artifact.id} deck={liveDeck} name={artifact.title}
            onResults={!draft.sample && liveDeck.source==="generated" ? ()=>setView({latest:latestRequest.id}) : undefined}
            change={modify=>update(draft.id,d=>({...d,requests:d.requests.map(r=>r.id===owner?.id?{
              ...r,artifacts:r.artifacts?.map(a=>a.id===artifact.id&&a.liveDeck?{...a,liveDeck:modify(a.liveDeck)}:a)
            }:r)}))}/>
        ) : latestRequest ? (
          <DemoTaskView
            commandRef={model.artifactCommand}
            key={draft.id}
            draft={draft}
            composer={composer}
            onOpenLive={(request,file)=>setView({latest:latestRequest.id,request,file})}
            onStop={(id) => stopGeneration(draft.id, id)}
            onRetry={(request) => retryGeneration(draft.id, request)}
            onArtifact={(request, artifact) =>
              update(draft.id, (d) => ({
                ...d,
                requests: d.requests.map((r) =>
                  r.id === request
                    ? {
                        ...r,
                        artifacts: r.artifacts?.map((a) =>
                          a.id === artifact.id ? artifact : a,
                        ),
                      }
                    : r,
                ),
              }))
            }
          />
        ) : (
          <XiaoyiHome
            sample={draft.sample}
            promptStyle={promptStyle}
            key={draft.id}
            readyToFill={model.phase === "idle" && Boolean(draft.controls?.length || draft.parameters.length)}
            composer={composer}
            onPrompt={(prompt) =>
              void afterSpeech(() =>
                update(draft.id, (d) =>
                  editDemoText(
                    d,
                    d.text
                      ? d.text +
                          (language === "en" ? ", " : "，") +
                          uiText(prompt)
                      : uiText(prompt),
                  ),
                ),
              )
            }
          />
        )}
      </XiaoyiWorkShell>
    </WidgetProvider>
  );
}
