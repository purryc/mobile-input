import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  AudioLines,
  ChevronLeft,
  ChevronRight,
  PanelRight,
  Undo2,
  Redo2,
  ChevronDown,
  Trash2,
} from "lucide-react";
import {
  AuxiliaryPanel,
  ColorWidget,
  FontWidget,
  InlineChip,
  SketchWidget,
} from "@mobile-input/controls";
import {
  ArtifactVoice,
  unfinishedInstruction,
  type ArtifactVoiceMode,
} from "../artifact-voice";
import type { RecognitionEngine } from "../../../../packages/core/workbuddy-demo-speech";
import { useSpaceVoice } from "../poster/useSpaceVoice";
import { ObjectWidget } from "../poster/ObjectWidget";
import { ProductCapture } from "../poster/ProductCapture";
import { SellingPointFile } from "../poster/SellingPointFile";
import { FlowScanner } from "./FlowScanner";
import { SlideCanvas } from "./SlideCanvas";
import {
  appendBlankSlide,
  changeSlideObject,
  changeSlideBatch,
  titleOwners,
  fontLabel,
  colorLabel,
  deckSteps,
  findOwner,
  ownerKey,
  resolveSlideIntent,
  slideValue,
  undoSlideObject,
  type LiveDeck,
  type SlideValue,
  type SlideRevision,
} from "../../../../packages/core/live-deck";
import type { CaptionTarget } from "../../../../packages/core/poster-file-source";
import "../poster/poster.css";
import "./presentation.css";

type Panel = {
  key: string;
  kind: "scan" | "color" | "font" | "capture" | "file" | "sketch" | "icon";
  open: boolean;
  prompt: string;
  versions: Record<string, number>;
  targets?: string[];
  includeDescriptions?: boolean;
  ownerKeys?: string[];
};
export function PresentationEditor({
  deck,
  name,
  change,
}: {
  deck: LiveDeck;
  name: string;
  change: (fn: (d: LiveDeck) => LiveDeck) => void;
}) {
  const model = useRef(deck);
  model.current = deck;
  const [selected, setSelected] = useState<string>(),
    selection = useRef<string | undefined>(undefined);
  const [hover, setHover] = useState<string>(),
    hovered = useRef<string | undefined>(undefined);
  const [highlight, setHighlight] = useState<string>();
  const [words, setWords] = useState(""),
    wordsRef = useRef(""),
    draftOwner = useRef(ownerKey(deck.currentPageId));
  const [mode, setMode] = useState<ArtifactVoiceMode>("off"),
    modeRef = useRef<ArtifactVoiceMode>("off");
  const [status, setStatus] = useState(""),
    [busy, setBusy] = useState<string>();
  const [panel, setPanel] = useState<Panel>(),
    panelRef = useRef<Panel | undefined>(undefined);
  panelRef.current = panel;
  const [color, setColor] = useState<string>(),
    [font, setFont] = useState<string[]>([]),
    [strokes, setStrokes] = useState<number[][][]>([]),
    [generating, setGenerating] = useState(false);
  const [chat, setChat] = useState(false),
    [stepsOpen, setStepsOpen] = useState(true);
  const voice = useRef<ArtifactVoice | undefined>(undefined),
    bound = useRef<string | undefined>(undefined),
    canvasIntent = useRef(false),
    composing = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null),
    paper = useRef<HTMLDivElement>(null);
  const jobs = useRef(new Map<string, number>()),
    serial = useRef(0),
    alive = useRef(true),
    layoutJob = useRef<AbortController | undefined>(undefined);
  function mutate(fn: (d: LiveDeck) => LiveDeck) {
    change((d) => {
      const n = fn(d);
      model.current = n;
      return n;
    });
  }
  function message(role: "user" | "assistant", text: string) {
    mutate((d) => ({
      ...d,
      messages: [...d.messages, { id: crypto.randomUUID(), role, text }],
    }));
  }
  function draft(text: string, key = draftOwner.current) {
    wordsRef.current = text;
    setWords(text);
    mutate((d) => ({ ...d, drafts: { ...d.drafts, [key]: text } }));
  }
  function dismiss() {
    layoutJob.current?.abort();
    layoutJob.current = undefined;
    setGenerating(false);
    setPanel(undefined);
    setColor(undefined);
    setStrokes([]);
  }
  function select(key?: string) {
    if (key !== selection.current) {
      dismiss();
      selection.current = key;
      setSelected(key);
    }
    if (modeRef.current === "off") {
      draftOwner.current = key ?? ownerKey(model.current.currentPageId);
      const text = model.current.drafts[draftOwner.current] ?? "";
      wordsRef.current = text;
      setWords(text);
    }
  }
  function navigate(id: string) {
    if (id === model.current.currentPageId) return;
    mutate((d) => ({ ...d, currentPageId: id }));
    resetPageSelection();
  }
  function resetPageSelection() {
    dismiss();
    select(undefined);
    hovered.current = undefined;
    setHover(undefined);
    setHighlight(undefined);
    setStatus("");
  }
  function addBlank() {
    mutate(appendBlankSlide);
    resetPageSelection();
    return model.current.currentPageId;
  }
  function scanFlow(pageId: string, prompt: string) {
    const key = ownerKey(pageId, "flow");
    if (pageId !== model.current.currentPageId || !findOwner(model.current, key).object) return;
    setStatus("");
    select(key);
    showPanel(key, "scan", prompt);
  }
  function closeScan() {
    dismiss();
    setHighlight(undefined);
    select(undefined);
  }
  useEffect(() => {
    const rail = paper.current?.closest(".ld-workspace")?.querySelector(".ld-thumbnails");
    rail?.querySelector('[aria-current="page"]')?.scrollIntoView({block:"nearest"});
  }, [deck.currentPageId]);
  function showPanel(
    key: string,
    kind: Panel["kind"],
    prompt: string,
    open = true,
    targets?: string[],
    ownerKeys?: string[],
  ) {
    const { page, object } = findOwner(model.current, key);
    if (!page || !object) return;
    dismiss();
    setPanel({
      key,
      kind,
      prompt,
      open,
      targets,
      ownerKeys,
      includeDescriptions: kind === "file" && /(?:同时|一起|也|连同).*(?:说明|解释)|(?:说明|解释).*(?:也|一起|同时)/.test(prompt),
      versions: Object.fromEntries(page.objects.map((o) => [o.id, o.version])),
    });
    setColor(slideValue(object).color);
    setFont(slideValue(object).fontFamily ? [slideValue(object).fontFamily!] : []);
  }
  function adoptStyle(value: Pick<Partial<SlideValue>, "color" | "fontFamily">, kind: "color" | "font") {
    if (!panel) return;
    const before=model.current;
    const prompt=`调整${panel.ownerKeys ? "所有页主标题" : findOwner(before,panel.key).object?.label}${kind==="color" ? "颜色" : "字体"}`;
    const next=panel.ownerKeys ? changeSlideBatch(before,panel.ownerKeys,value,prompt)
      : changeSlideObject(before,panel.key,value,prompt,kind);
    if(next!==before){mutate(()=>next);message("assistant",`已采用新的${kind==="color"?"颜色":"字体"}。`);}
    setPanel({...panel,open:false});
  }
  function patch(
    key: string,
    value: Partial<SlideValue>,
    prompt: string,
    kind: SlideRevision["kind"],
    expected?: number,
  ) {
    const before = model.current;
    const next = changeSlideObject(before, key, value, prompt, kind, expected);
    if (next === before) return false;
    mutate(() => next);
    return true;
  }
  async function edit(
    raw: string,
    fallback = selection.current ?? ownerKey(model.current.currentPageId),
  ) {
    if (!raw.trim()) return;
    const intent = resolveSlideIntent(raw, model.current, fallback);
    if (unfinishedInstruction(raw)) {
      setStatus("等待补充具体改法");
      return;
    }
    message("user", raw);
    if (intent.kind === "add-page" || intent.kind === "scan") {
      if (!intent.explicitPage && model.current.currentPageId !== findOwner(model.current, fallback).page?.id) {
        message("assistant", "已切换页面，请在目标页重新发起操作。");
        return;
      }
      if (intent.kind === "add-page") {
        addBlank();
        message("assistant", `已新增第 ${model.current.pages.length} 页。`);
      } else {
        const pageId = intent.newPage ? addBlank() : intent.pageId;
        navigate(pageId);
        scanFlow(pageId, raw);
        message("assistant", "请扫描手绘流程，确认后放入当前页。");
      }
      return;
    }
    if (intent.kind === "navigate") {
      navigate(intent.pageId);
      message(
        "assistant",
        "已切换到第 " +
          (model.current.pages.findIndex((p) => p.id === intent.pageId) + 1) +
          " 页。",
      );
      return;
    }
    if (intent.explicitPage) navigate(intent.pageId);
    const key = intent.key,
      object = key ? findOwner(model.current, key).object : undefined;
    if (intent.kind === "wait" || !key || !object) {
      setStatus(intent.value ?? "请先选择要修改的对象");
      message("assistant", intent.value ?? "请先选择要修改的对象");
      return;
    }
    const visible = model.current.currentPageId === intent.pageId;
    const activate =
      visible &&
      (intent.explicitTarget ||
        intent.explicitPage ||
        !selection.current ||
        selection.current === fallback);
    if (activate) {
      select(key);
      setHighlight(object.id);
    }
    if (intent.ownerKeys || intent.kind === "font" || intent.kind === "style") {
      const values=intent.stylePatch ?? {};
      const panelKind=values.fontFamily || intent.kind==="font" ? "font" : "color";
      if(!Object.keys(values).length){
        if(activate) showPanel(key,panelKind,raw,true,undefined,intent.ownerKeys);
        return;
      }
      const keys=intent.ownerKeys ?? [key];
      const versions=Object.fromEntries(keys.map(k=>[k,findOwner(model.current,k).object!.version]));
      const ticket=++serial.current;
      keys.forEach(k=>jobs.current.set(k,ticket));
      setBusy(key);
      await new Promise(r=>setTimeout(r,450));
      if(!alive.current) return;
      setBusy(b=>b===key?undefined:b);
      if(keys.some(k=>jobs.current.get(k)!==ticket)) return;
      const before=model.current;
      if(keys.some(k=>findOwner(before,k).object?.version!==versions[k])) return;
      const next=intent.ownerKeys ? changeSlideBatch(before,keys,values,raw,versions)
        : changeSlideObject(before,key,values,raw,intent.kind as SlideRevision["kind"],versions[key]);
      if(next!==before){
        mutate(()=>next);
        message("assistant",intent.ownerKeys ? `已统一 ${keys.length} 页主标题的${values.color && values.fontFamily ? "颜色和字体" : values.color ? "颜色" : "字体"}。` : `已更新${object.label}的字体。`);
      }
      if(selection.current===key && model.current.currentPageId===intent.pageId){
        setHighlight(undefined);setStatus("");
        showPanel(key,panelKind,raw,false,undefined,intent.ownerKeys);
      }
      return;
    }
    if (["capture", "file", "sketch"].includes(intent.kind)) {
      if (!activate) {
        setStatus("请回到原页面确认材料");
        return;
      }
      showPanel(key, intent.kind as Panel["kind"], raw, true, intent.targets);
      message(
        "assistant",
        intent.kind === "capture"
          ? "请截取要替换的产品图，采用后更新当前页。"
          : intent.kind === "file"
            ? "请选择并确认参考文件。"
            : "请画出新的布局，确认后调整本页对象。",
      );
      return;
    }
    if (
      (intent.kind === "icon" && !intent.value) ||
      (intent.kind === "color" && !intent.value)
    ) {
      if (activate) showPanel(key, intent.kind as Panel["kind"], raw);
      return;
    }
    if (
      intent.kind === "text" &&
      object.role.startsWith("caption") &&
      Array.from(intent.value!.replace(/\s/g, "")).length > 8
    ) {
      setStatus("卖点请控制在 8 个字以内");
      message("assistant", "这条卖点超过 8 个字，请精简后再发送。");
      return;
    }
    const version = object.version,
      ticket = ++serial.current;
    jobs.current.set(key, ticket);
    setBusy(key);
    const delta: Partial<SlideValue> =
      intent.kind === "delete"
        ? { hidden: true }
        : intent.kind === "color"
          ? { color: intent.value! }
          : { text: intent.value! };
    await new Promise((r) => setTimeout(r, 450));
    if (!alive.current || jobs.current.get(key) !== ticket) return;
    setBusy((b) => (b === key ? undefined : b));
    if (!patch(key, delta, raw, intent.kind as SlideRevision["kind"], version))
      return;
    message(
      "assistant",
      `已更新第 ${model.current.pages.findIndex((p) => p.id === intent.pageId) + 1} 页的${object.label}。`,
    );
    if (
      selection.current === key &&
      model.current.currentPageId === intent.pageId
    ) {
      setHighlight(undefined);
      setStatus("");
      if (intent.kind === "color") showPanel(key, "color", raw, false);
      else if (intent.kind === "icon") showPanel(key, "icon", raw, false);
    }
  }
  const handlers = useRef({
    edit,
    target: () =>
      hovered.current ??
      selection.current ??
      ownerKey(model.current.currentPageId),
  });
  handlers.current = {
    edit,
    target: () =>
      hovered.current ??
      selection.current ??
      ownerKey(model.current.currentPageId),
  };
  useEffect(() => {
    alive.current = true;
    const browser = window as typeof window & {
      SpeechRecognition?: new () => RecognitionEngine;
      webkitSpeechRecognition?: new () => RecognitionEngine;
    };
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (Engine)
      voice.current = new ArtifactVoice(() => new Engine(), {
        mode: (m) => {
          modeRef.current = m;
          setMode(m);
        },
        phase: () => {},
        error: setStatus,
        target: () => handlers.current.target(),
        bind: (key) => {
          bound.current = key;
          draftOwner.current = key ?? ownerKey(model.current.currentPageId);
          if (key?.split("/")[1]) select(key);
        },
        text: (text) => {
          if (alive.current) draft(text, bound.current ?? draftOwner.current);
        },
        preview: (text, key) => {
          if (!text) return;
          const next = resolveSlideIntent(
            text,
            model.current,
            key ?? ownerKey(model.current.currentPageId),
          );
          setHighlight(
            next.pageId === model.current.currentPageId
              ? next.key?.split("/")[1]
              : undefined,
          );
        },
        commit: (text, key) => {
          void handlers.current.edit(text, key);
          bound.current = undefined;
        },
      });
    const stop = () => {
      voice.current?.cancel();
      bound.current = undefined;
      setHighlight(undefined);
    };
    const hide = () => {
      if (document.hidden) stop();
    };
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", hide);
    draftOwner.current = ownerKey(model.current.currentPageId);
    const text = model.current.drafts[draftOwner.current] ?? "";
    wordsRef.current = text;
    setWords(text);
    return () => {
      alive.current = false;
      voice.current?.cancel();
      layoutJob.current?.abort();
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  function start(m: "live" | "push-to-talk") {
    if (!voice.current) {
      setStatus("当前浏览器不支持语音，请使用 Chrome 或直接输入。");
      return;
    }
    setStatus("");
    voice.current.start(
      m,
      m === "push-to-talk" ? handlers.current.target() : undefined,
    );
  }
  useSpaceVoice(
    () => start("push-to-talk"),
    () => {
      void voice.current?.release();
    },
    () => voice.current?.cancel(),
    () =>
      modeRef.current !== "live" &&
      !composing.current &&
      !panelRef.current?.open,
    () => canvasIntent.current,
  );
  function submit() {
    const text = wordsRef.current;
    if (!text.trim() || unfinishedInstruction(text)) {
      setStatus("等待补充具体改法");
      return;
    }
    const key = draftOwner.current;
    draft("");
    void edit(text, key);
  }
  async function layout() {
    if (!panel || !strokes.length || generating) return;
    const snapshot = panel,
      { page } = findOwner(model.current, snapshot.key);
    if (!page) return;
    const controller = new AbortController();
    layoutJob.current = controller;
    setGenerating(true);
    setStatus("正在调整本页布局…");
    try {
      const res = await fetch("/api/workbuddy-demo/slide-layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: snapshot.prompt,
          strokes,
          objects: page.objects
            .filter((o) => o.type !== "background" && !slideValue(o).hidden)
            .map((o) => ({
              id: o.id,
              label: o.label,
              text: slideValue(o).text,
              box: slideValue(o).box,
            })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error ?? "布局生成失败，请重试");
      if (controller.signal.aborted || !alive.current) return;
      if (
        page.objects.some(
          (o) =>
            findOwner(model.current, ownerKey(page.id, o.id)).object
              ?.version !== snapshot.versions[o.id],
        )
      )
        throw Error("本页已更新，请重新画出布局");
      mutate((d) =>
        Object.entries(data.boxes).reduce(
          (n, [id, box]) =>
            changeSlideObject(
              n,
              ownerKey(page.id, id),
              { box: box as SlideValue["box"] },
              snapshot.prompt,
              "layout",
              snapshot.versions[id],
            ),
          d,
        ),
      );
      dismiss();
      setStatus("");
      message("assistant", "已根据草图调整本页布局，文字和图片保持可编辑。");
    } catch (e) {
      if (!controller.signal.aborted) setStatus((e as Error).message);
    } finally {
      if (!controller.signal.aborted) setGenerating(false);
    }
  }
  const page =
      deck.pages.find((p) => p.id === deck.currentPageId) ?? deck.pages[0],
    index = deck.pages.indexOf(page);
  const target = findOwner(deck, selected ?? ""),
    panelObject = panel ? findOwner(deck, panel.key).object : undefined;
  const steps = deckSteps(deck),
    shownPanel = panel && panelObject && panel.key.startsWith(page.id + "/");
  const chip = (
    key: string,
    label: string,
    kind = "document",
    value = label,
    open = false,
    onOpen = () => select(key),
  ) => (
    <InlineChip
      key={key}
      token={{
        id: key,
        kind,
        role: label,
        phrase: label,
        label,
        value,
        semanticState: "default-selected",
      }}
      surfaceContext="artifact"
      expanded={open}
      onOpen={onOpen}
    />
  );
  return (
    <section
      className="ld-editor input-controls-theme"
      aria-label="PPT Live 编辑"
      data-chat={chat}
    >
      <header className="ld-header">
        <div className="ld-heading">
          <small>Xiaoyi Work Live Edit</small>
          <strong>{name}</strong>
        </div>
        <span>
          {index + 1} / {deck.pages.length}
        </span>
        <button
          className="ld-button"
          aria-label={chat ? "收起对话" : "展开对话"}
          aria-pressed={chat}
          onClick={() => setChat(!chat)}
        >
          <PanelRight size={20} />
        </button>
      </header>
      <div className="ld-workspace">
        {chat && (
          <aside className="ld-chat" aria-label="任务对话">
            <h3>产品演示对话</h3>
            <div role="log">
              {deck.messages.map((m) => (
                <div key={m.id} className={"wb-message " + m.role}>
                  {m.role === "assistant" && (
                    <strong>
                      <img src="./assets/xiaoyi-work/logo.png" alt="" />
                      小艺Work
                    </strong>
                  )}
                  <p>{m.text}</p>
                </div>
              ))}
            </div>
          </aside>
        )}
        <nav className="ld-thumbnails" aria-label="幻灯片页面">
          {deck.pages.map((p, i) => {
            const scan = p.objects.find(o => o.role === "flow");
            const heading = p.objects.find(o => o.role === "title");
            const title = p.id === "workflow" && heading ? slideValue(heading).text ?? p.name
              : scan && !slideValue(scan).hidden ? scan.label : p.name;
            return (
            <button
              className="ld-button"
              key={p.id}
              aria-label={`第 ${i + 1} 页 ${title}`}
              aria-current={p.id === page.id ? "page" : undefined}
              onClick={() => navigate(p.id)}
            >
              <small>{String(i + 1).padStart(2, "0")}</small>
              <SlideCanvas page={p} total={deck.pages.length} thumbnail />
              <span>{title}</span>
            </button>
          );})}
        </nav>
        <div className="ld-center">
          <div
            className="pe-stage ld-stage"
            onPointerLeave={() => {
              canvasIntent.current = false;
              hovered.current = undefined;
              setHover(undefined);
            }}
          >
            <div className="ld-paper-host" ref={paper}>
              <SlideCanvas
                page={page}
                total={deck.pages.length}
                selected={
                  target.page?.id === page.id ? target.object?.id : undefined
                }
                highlight={highlight ?? hover}
                busy={
                  busy?.startsWith(page.id + "/")
                    ? busy.split("/")[1]
                    : undefined
                }
                onHover={(id) => {
                  canvasIntent.current = !!id;
                  hovered.current = id ? ownerKey(page.id, id) : undefined;
                  setHover(id);
                }}
                onSelect={(id) => select(ownerKey(page.id, id))}
              />
            </div>
            {shownPanel && (
              <ObjectWidget
                fitPanel
                centered={panel.kind === "scan"}
                width={panel.kind === "scan" ? 368 : undefined}
                paper={paper}
                target={panelObject.id}
                key={panel.key + panel.kind}
                label={
                  panel.kind === "scan" ? "扫描手绘流程" : panel.kind === "color"
                    ? colorLabel(slideValue(panelObject).color)
                    : panel.kind === "font" ? fontLabel(slideValue(panelObject).fontFamily)
                    : panel.kind === "capture"
                      ? "截取产品图"
                      : panel.kind === "file"
                        ? "参考本地文件"
                        : panel.kind === "sketch"
                          ? "布局草图"
                          : (slideValue(panelObject).text ?? "图标")
                }
                kind={
                  panel.kind === "scan" ? "scanner" : panel.kind === "color"
                    ? "color"
                    : panel.kind === "font" ? "font"
                    : panel.kind === "capture"
                      ? "capture"
                      : panel.kind === "sketch"
                        ? "sketch"
                        : "document"
                }
                value={
                  panel.kind === "color"
                    ? slideValue(panelObject).color
                    : panel.kind === "font" ? slideValue(panelObject).fontFamily
                    : undefined
                }
                open={panel.open}
                onToggle={() => {
                  setPanel({ ...panel, open: !panel.open });
                  setColor(slideValue(panelObject).color);
                  setFont(slideValue(panelObject).fontFamily ? [slideValue(panelObject).fontFamily!] : []);
                }}
                actions={panel.ownerKeys && (panel.kind==="color" || panel.kind==="font") ? <>
                  <span className="ld-batch-scope">全部 {panel.ownerKeys.length} 页主标题</span>
                  {chip(panel.key+"-alternate",panel.kind==="font" ? colorLabel(slideValue(panelObject).color) : fontLabel(slideValue(panelObject).fontFamily),
                    panel.kind==="font" ? "color":"font",panel.kind==="font" ? slideValue(panelObject).color : slideValue(panelObject).fontFamily,
                    false,()=>showPanel(panel.key,panel.kind==="font"?"color":"font",panel.prompt,true,undefined,panel.ownerKeys))}
                </> : undefined}
              >
                {panel.kind === "color" ? (
                  <AuxiliaryPanel
                    title={(panel.ownerKeys ? "所有页主标题" : panelObject.label) + "颜色"}
                    onClose={() => setPanel({ ...panel, open: false })}
                  >
                    <ColorWidget
                      ownerId={panel.key}
                      label={panelObject.label + "颜色"}
                      value={color ?? slideValue(panelObject).color}
                      onChange={setColor}
                      onActive={() => {}}
                      onDone={() => {
                        if(color) adoptStyle({color},"color");
                      }}
                    />
                  </AuxiliaryPanel>
                ) : panel.kind === "font" ? (
                  <AuxiliaryPanel title={(panel.ownerKeys ? "所有页主标题" : panelObject.label)+"字体"}
                    onClose={()=>setPanel({...panel,open:false})}>
                    <FontWidget key={panel.key+String(panel.open)} owner={panel.key} language="zh-CN"
                      binding={{id:panel.key,kind:"font",origin:"manual",value:font}}
                      onEvent={e=>{
                        if(e.owner!==panel.key || e.id!==panel.key) return;
                        if(e.type==="change" && e.value) setFont(e.value);
                        if(e.type==="close") {
                          if(font[0]) adoptStyle({fontFamily:font[0]},"font");
                          else setPanel({...panel,open:false});
                        }
                      }}/>
                  </AuxiliaryPanel>
                ) : panel.kind === "scan" ? (
                  <FlowScanner owner={panel.key} bounds={panelObject.entries[0].value.box} onClose={closeScan} onAdopt={value => {
                    if (!alive.current || panelRef.current !== panel || model.current.currentPageId !== page.id) return;
                    const saved = patch(panel.key, value, panel.prompt, "scan", panel.versions[panelObject.id]);
                    closeScan();
                    if (saved) message("assistant", value.flowNodes
                      ? `已在第 ${index + 1} 页生成 ${value.flowNodes.length} 步流程图。`
                      : `未能识别单行流程，已在第 ${index + 1} 页保留扫描图。`);
                    else if (findOwner(model.current, panel.key).object?.version !== panel.versions[panelObject.id])
                      setStatus("流程图已更改，请重新扫描。");
                  }} />
                ) : panel.kind === "capture" ? (
                  <ProductCapture
                    focusOnOpen={false}
                    currentProduct={slideValue(panelObject).src}
                    onError={setStatus}
                    onClose={() => {
                      dismiss();
                      message("assistant", "已取消截图，当前页面保持原样。");
                    }}
                    onAdopt={(subject) => {
                      if (
                        patch(
                          panel.key,
                          {
                            src: subject.png,
                            flowNodes: undefined,
                            outline: subject.outline,
                            imageViewport: undefined,
                            imageFit: "contain",
                            imageWidth: subject.width,
                            imageHeight: subject.height,
                          },
                          panel.prompt,
                          "image",
                          panel.versions[panelObject.id],
                        )
                      )
                        message("assistant", "已替换本页产品图。");
                      else setStatus("对象已更新，请重新截图");
                      dismiss();
                    }}
                  />
                ) : panel.kind === "file" ? (
                  <SellingPointFile
                    prompt={panel.prompt}
                    targets={panel.targets as CaptionTarget[]}
                    includeDescriptions={panel.includeDescriptions}
                    close={() => {
                      dismiss();
                      message("assistant", "已取消选择参考资料。");
                    }}
                    status={setStatus}
                    adopted={(rows, name) => {
                      const snapshot = panel;
                      if (
                        rows.length !== snapshot.targets?.length ||
                        new Set(rows.map((r) => r.target)).size !==
                          rows.length ||
                        rows.some(
                          (r) =>
                            !snapshot.targets?.includes(r.target) ||
                            !r.text ||
                            (snapshot.includeDescriptions && (!r.description || Array.from(r.description.replace(/\s/g, "")).length>36)) ||
                            Array.from(r.text.replace(/\s/g, "")).length > 8,
                        ) ||
                        snapshot.targets?.some(
                          (id) =>
                            findOwner(model.current, ownerKey(page.id, id))
                              .object?.version !== snapshot.versions[id] ||
                            (snapshot.includeDescriptions && findOwner(model.current,ownerKey(page.id,id.replace("caption","description"))).object?.version !== snapshot.versions[id.replace("caption","description")]),
                        )
                      ) {
                        setStatus("卖点内容或对象已变化，请重新选择资料");
                        return;
                      }
                      mutate((d) =>
                        rows.reduce(
                          (n, r) => {
                            const updated = changeSlideObject(
                              n,
                              ownerKey(page.id, r.target),
                              { text: r.text },
                              snapshot.prompt,
                              "text",
                              snapshot.versions[r.target],
                            );
                            const detail=r.target.replace("caption","description");
                            return snapshot.includeDescriptions ? changeSlideObject(updated,ownerKey(page.id,detail),{text:r.description!},snapshot.prompt,"text",snapshot.versions[detail]) : updated;
                          },
                          d,
                        ),
                      );
                      message(
                        "assistant",
                        `已参考「${name}」更新本页卖点。\n` +
                          rows
                            .map((r) => `${r.text}：${r.evidence}`)
                            .join("\n"),
                      );
                      dismiss();
                      setStatus("");
                    }}
                  />
                ) : panel.kind === "sketch" ? (
                  <AuxiliaryPanel
                    title="布局草图"
                    busy={generating}
                    onClose={dismiss}
                  >
                    <SketchWidget
                      ownerId={panel.key}
                      strokes={strokes}
                      onChange={setStrokes}
                      onActive={() => {}}
                      onAdopt={() => void layout()}
                      busy={generating}
                    />
                  </AuxiliaryPanel>
                ) : (
                  <AuxiliaryPanel title="替换图标" onClose={dismiss}>
                    <div className="ld-icon-options">
                      {["羽毛", "手提包", "平板", "显示器", "电池", "星形"].map(
                        (text) => (
                          <button
                            className="ld-button"
                            key={text}
                            onClick={() => {
                              patch(
                                panel.key,
                                { text },
                                "更换为" + text,
                                "icon",
                              );
                              setPanel({ ...panel, open: false });
                            }}
                          >
                            {text}
                          </button>
                        ),
                      )}
                    </div>
                  </AuxiliaryPanel>
                )}
              </ObjectWidget>
            )}
          </div>
          <nav className="ld-page-nav" aria-label="翻页">
            <button
              className="ld-button"
              aria-label="上一页"
              disabled={index === 0}
              onClick={() => navigate(deck.pages[index - 1].id)}
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              第 {index + 1} 页 / 共 {deck.pages.length} 页
            </span>
            <button
              className="ld-button"
              aria-label="下一页"
              disabled={index === deck.pages.length - 1}
              onClick={() => navigate(deck.pages[index + 1].id)}
            >
              <ChevronRight size={18} />
            </button>
          </nav>
        </div>
        {!!steps.length && (
          <aside className="ld-steps" aria-label="修改步骤">
            <button
              className="ld-button ld-steps-heading"
              onClick={() => setStepsOpen(!stepsOpen)}
              aria-expanded={stepsOpen}
            >
              修改步骤{" "}
              <small>
                {steps.filter((s) => s.applied).length}/{steps.length}
              </small>
              <ChevronDown size={17} />
            </button>
            {stepsOpen && (
              <ol>
                {steps.map((s) => (
                  <li
                    key={s.entry.id}
                    data-step-key={s.key}
                    onPointerEnter={() => {
                      if (s.entry.batch) setHighlight(findOwner(deck,s.entry.batch.keys.find(k=>k.startsWith(page.id+"/"))??"").object?.id);
                      else if (s.pageIndex === index) setHighlight(s.object.id);
                    }}
                    onPointerLeave={() => setHighlight(undefined)}
                    onFocus={() => {
                      if (s.entry.batch) setHighlight(findOwner(deck,s.entry.batch.keys.find(k=>k.startsWith(page.id+"/"))??"").object?.id);
                      else if (s.pageIndex === index) setHighlight(s.object.id);
                    }}
                    onBlur={() => setHighlight(undefined)}
                  >
                    <span
                      title={s.entry.batch ? `全部主标题 · ${s.entry.prompt}` : `第 ${s.pageIndex + 1} 页 · ${s.object.label}`}
                    >
                      {s.entry.batch ? "全部主标题" : `P${s.pageIndex+1} · ${s.object.label}`}
                    </span>
                    {s.entry.batch ? <span className="ld-batch-chips">
                      {s.entry.batch.fields.map(f=>chip(s.key+f,
                        f==="color" ? colorLabel(s.entry.value.color) : fontLabel(s.entry.value.fontFamily),
                        f==="color" ? "color" : "font", f==="color" ? s.entry.value.color : s.entry.value.fontFamily,
                        false,()=>{
                          const key=titleOwners(model.current).find(k=>k.startsWith(model.current.currentPageId+"/"))??s.key;
                          select(key);showPanel(key,f==="color"?"color":"font",s.entry.prompt,true,undefined,titleOwners(model.current));
                        }))}
                    </span> : chip(
                      s.key,
                      s.entry.kind === "font" ? fontLabel(s.entry.value.fontFamily) : s.entry.kind === "color"
                        ? colorLabel(s.entry.value.color)
                        : s.entry.kind === "scan" ? (s.entry.value.flowNodes ? "流程图" : "扫描图") : s.entry.kind === "image"
                          ? "替换图"
                          : s.entry.kind === "layout"
                            ? "新布局"
                            : s.entry.kind === "delete"
                              ? "已删除"
                              : (s.entry.value.text ?? "已修改"),
                      s.entry.kind === "scan" ? "scanner" : s.entry.kind === "font" ? "font" : s.entry.kind === "color" ? "color" : "document",
                      s.entry.kind === "color"
                        ? s.entry.value.color
                        : (s.entry.value.text ?? ""),
                      false,
                      () => {
                        navigate(deck.pages[s.pageIndex].id);
                        select(s.key);
                        if (s.entry.kind === "font") showPanel(s.key,"font",s.entry.prompt);
                        else if (s.entry.kind === "color")
                          showPanel(s.key, "color", s.entry.prompt);
                        else if (s.entry.kind === "scan") scanFlow(deck.pages[s.pageIndex].id, s.entry.prompt);
                        else if (s.entry.kind === "image")
                          showPanel(s.key, "capture", s.entry.prompt);
                        else if (s.entry.kind === "icon")
                          showPanel(s.key, "icon", s.entry.prompt);
                        else if (s.entry.kind === "layout")
                          showPanel(
                            ownerKey(deck.pages[s.pageIndex].id, "background"),
                            "sketch",
                            s.entry.prompt,
                          );
                        else input.current?.focus({ preventScroll: true });
                      },
                    )}
                    {(s.undo || s.redo) && (
                      <button
                        className="ld-button"
                        aria-label={s.entry.batch ? `${s.undo ? "撤销" : "重做"}所有页主标题修改` : `${s.undo ? "撤销" : "重做"}第${s.pageIndex + 1}页${s.object.label}`}
                        onClick={() => {
                          (s.entry.batch?.keys ?? [s.key]).forEach(k=>jobs.current.delete(k));
                          mutate((d) =>
                            undoSlideObject(d, s.key, s.undo ? -1 : 1),
                          );
                          if (panel && (s.entry.batch?.keys ?? [s.key]).includes(panel.key)) dismiss();
                          message(
                            "assistant",
                            s.entry.batch ? `${s.undo ? "已撤销" : "已重做"}整组主标题修改。` : `${s.undo ? "已撤销" : "已重做"}第 ${s.pageIndex + 1} 页的${s.object.label}修改。`,
                          );
                        }}
                      >
                        {s.undo ? <Undo2 size={16} /> : <Redo2 size={16} />}
                      </button>
                    )}
                    {!s.applied && <small>已撤销</small>}
                  </li>
                ))}
              </ol>
            )}
          </aside>
        )}
      </div>
      <footer className="ld-bottom">
        <div className="ld-status" role="status">
          {status}
        </div>
        <div
          className="ld-composer"
          onFocusCapture={() => {
            canvasIntent.current = false;
          }}
        >
          {target.object && !slideValue(target.object).hidden && (
            <div className="ld-bound-target">
              {chip(
                selected!,
                `第 ${deck.pages.findIndex((p) => p.id === target.page?.id) + 1} 页 · ${target.object.label}`,
              )}
              <button
                className="ld-button"
                aria-label="移除编辑目标"
                onClick={() => {
                  voice.current?.cancel();
                  bound.current = undefined;
                  select(undefined);
                }}
              >
                ×
              </button>
              <button
                className="ld-button"
                aria-label="删除所选对象"
                onClick={() => {
                  void edit("删除这个", selected);
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
          <div className="ld-input-row">
            <textarea
              ref={input}
              aria-label="PPT 修改要求"
              placeholder="说说你想怎么改…"
              value={words}
              rows={1}
              onChange={(e) => draft(e.target.value)}
              onCompositionStart={() => {
                composing.current = true;
              }}
              onCompositionEnd={() => {
                composing.current = false;
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !composing.current &&
                  !e.nativeEvent.isComposing &&
                  e.keyCode !== 229
                ) {
                  e.preventDefault();
                  submit();
                }
              }}
            />
            <button
              className="ld-button ld-send"
              aria-label="发送修改要求"
              disabled={!words.trim() || mode !== "off"}
              onClick={submit}
            >
              <ArrowUp size={20} />
            </button>
            <button
              className="ld-button ld-live"
              role="switch"
              aria-label={mode === "live" ? "关闭 Live" : "开启 Live"}
              aria-checked={mode === "live"}
              onClick={() => {
                if (mode === "off") start("live");
                else {
                  voice.current?.cancel();
                  bound.current = undefined;
                }
              }}
            >
              <AudioLines size={23} />
              {mode === "push-to-talk"
                ? "正在说话"
                : mode === "live"
                  ? "Live · 收音中"
                  : "Live"}
            </button>
          </div>
        </div>
      </footer>
    </section>
  );
}
