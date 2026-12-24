import {VideoExport,deckMovie} from "./VideoExport";
import {PrototypeMap} from "./PrototypeMap";
import {PrototypePreview} from "./PrototypePreview";
import { LiveRecognition, livePauseMs } from "./LiveRecognition";
declare const __WORKBUDDY_OFFLINE__: boolean;
import { Clarification, slideSemantics } from "../workbuddy-semantic";
import { ChatComposer, type ChatMic } from "./ChatComposer";
import { SlideParameterWidget } from "./SlideParameterWidget";
import {
  currentParameter, parameterName, isParameter, parameterLabel, parameterPatch, type ParameterValue,
} from "../../../../packages/core/slide-parameters";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUp,
  AudioLines,
  ChevronLeft,
  ChevronRight,
  PanelRight,
} from "lucide-react";
import {
  AuxiliaryPanel, widgetWidths, type ParameterKind,
  ColorWidget,
  FontWidget,
  InlineChip,
} from "@mobile-input/controls";
import {
  ArtifactVoice,
  type ArtifactVoiceMode,
} from "../artifact-voice";
import type { RecognitionEngine, SpeechPhase } from "../../../../packages/core/workbuddy-demo-speech";
import { useSpaceVoice } from "../poster/useSpaceVoice";
import { ObjectWidget } from "../poster/ObjectWidget";
import { ProductCapture } from "../poster/ProductCapture";
import { MiniReference } from "./MiniReference";
import { SellingPointFile } from "../poster/SellingPointFile";
import { ModificationSteps, stepLabel, type PendingStep, type Step, type StepControl } from "./ModificationSteps";
import { FlowScanner } from "./FlowScanner";
import { GeneratedActions } from "./GeneratedActions";
import { useUILanguage } from "../i18n";
import { ArtifactHoverLabel } from "../artifact-hover-label";
import { SlideCanvas } from "./SlideCanvas";
import {
  appendBlankSlide,
  changeSlideObject, controlRevision, revisionKinds,
  changeSlideSelection, describeSelection, type SlideSelection,
  changeSlideBatch,
  titleOwners, backgroundOwners,
  fontLabel,
  colorLabel,
  groupSlideChanges,
  type ActionStamp,
  findOwner,
  ownerKey,
  slideTargetName, slideTargets,
  slideValue,
  undoSlideObject,
  type LiveDeck,
  type SlideValue,
  type SlideRevision,
  type SlideIntent,
} from "../../../../packages/core/live-deck";
import type { CaptionTarget } from "../../../../packages/core/poster-file-source";
import "../poster/poster.css";
import "./presentation.css";
import { SlideSketch, ColumnPictures, type Spot } from "./SlideSketch";
import { arrangeColumns, columnIds, fillColumnPictures, isRowSample } from "../../../../packages/core/slide-sketch";

type Command = { raw: string; fallback: string; intent: SlideIntent; action: ActionStamp };
type Turn = { spoken?: boolean; background?: boolean; marker?: Spot; ticket: number; versions: Map<string, number> };
type Panel = {
  stamp: ActionStamp;
  sourceStep?: string;
  historyAnchor?: HTMLButtonElement;
  waiting: boolean;
  key: string;
  marker?: Spot;
  kind: "pictures" | ParameterKind | "scan" | "color" | "font" | "capture" | "gallery" | "file" | "sketch" | "icon";
  open: boolean;
  prompt: string;
  versions: Record<string, number>;
  targets?: string[];
  includeDescriptions?: boolean;
  ownerKeys?: string[];
  group?: SlideSelection;
};
export function PresentationEditor({
  deck,
  name,
  onResults,
  change,
}: {
  onResults?: () => void;
  deck: LiveDeck;
  name: string;
  change: (fn: (d: LiveDeck) => LiveDeck) => void;
}) {
  const model = useRef(deck);
  model.current = deck;
  const [selected, setSelected] = useState<string>(),
    selection = useRef<string | undefined>(undefined);
  const [group, setGroup] = useState<SlideSelection>();
  const groupRef = useRef<SlideSelection | undefined>(undefined);
  const draftTargets = useRef(new Map<string, LiveDeck>());
  const boundGroup = useRef<SlideSelection | undefined>(undefined);
  const pointerSpot = useRef<Spot | undefined>(undefined);
  const speechSpot = useRef<Spot | undefined>(undefined);
  function point(e: React.PointerEvent<HTMLDivElement>) {
    if (panelRef.current?.kind==="sketch" && panelRef.current.open) return;
    const b=e.currentTarget.getBoundingClientRect();
    pointerSpot.current={
      pageId:model.current.currentPageId,
      x:(e.clientX-b.left)/b.width,
      y:(e.clientY-b.top)/b.height,
    };
  }
  const [hover, setHover] = useState<string>(),
    hovered = useRef<string | undefined>(undefined);
  const [readingMaterial, setReadingMaterial] = useState(false);
  const [pending, setPending] = useState<(PendingStep & { ticket: number })[]>([]);
  const [turnControls, setTurnControls] = useState<Command[]>([]);
  const [queued, setQueued] = useState<Command[]>([]);
  const [previewKeys, setPreviewKeys] = useState<string[]>();
  const lastAction = useRef(0);
  function stamp(): ActionStamp {
    lastAction.current = Math.max(Date.now(), lastAction.current + 1);
    return { id: crypto.randomUUID(), at: lastAction.current };
  }
  const language = useUILanguage();
  const [speech, setSpeech] = useState<{key: string; pointed: boolean}>();
  const pointed = useRef(false);
  const [words, setWords] = useState(""),
    wordsRef = useRef(""),
    draftOwner = useRef(ownerKey(deck.currentPageId));
  const [phase, setPhase] = useState<SpeechPhase>("idle");
  const [mode, setMode] = useState<ArtifactVoiceMode>("off"),
    modeRef = useRef<ArtifactVoiceMode>("off");
  const [playing,setPlaying]=useState(false);
  const [status, setStatus] = useState("");
  const [panel, setPanel] = useState<Panel>(),
    panelRef = useRef<Panel | undefined>(undefined);
  panelRef.current = panel;
  const [parameterDraft, setParameterDraft] = useState<ParameterValue>();
  const [color, setColor] = useState<string>(),
    [font, setFont] = useState<string[]>([]),
    [strokes, setStrokes] = useState<number[][][]>([]),
    [generating, setGenerating] = useState(false);
  const chatLog = useRef<HTMLDivElement>(null);
  const chatMic = useRef<ChatMic>(null);
  const [chat, setChat] = useState(false),
    [stepsOpen, setStepsOpen] = useState(()=>deck.source!=="generated" || innerWidth>1050);
  useLayoutEffect(() => {
    const log = chatLog.current;
    if (!log) return;
    // Keep the newest reply in view when resizing, unless reading earlier turns.
    let pinned = true;
    const trackScroll = () => {
      pinned = log.scrollHeight - log.scrollTop - log.clientHeight <= 2;
    };
    const showLatest = () => {
      if (pinned) log.scrollTop = log.scrollHeight;
    };
    showLatest();
    const observer = new ResizeObserver(showLatest);
    observer.observe(log);
    log.addEventListener("scroll", trackScroll);
    return () => {
      observer.disconnect();
      log.removeEventListener("scroll", trackScroll);
    };
  }, [chat, deck.messages.length]);
  useEffect(()=>{
    if (deck.source!=="generated") return;
    const narrow=matchMedia("(max-width: 1050px)");
    const compact=()=>{if(narrow.matches && !panelRef.current?.historyAnchor)setStepsOpen(false)};
    narrow.addEventListener("change",compact);
    return ()=>narrow.removeEventListener("change",compact);
  },[deck.source]);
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
  function chatDraft(text: string) {
    mutate(d => ({ ...d, drafts: { ...d.drafts, chat: text } }));
  }
  function activeOwner() {
    return selection.current ?? ownerKey(model.current.currentPageId);
  }
  // A response that arrives between typing the next command and pressing Enter
  // must not switch the input to a different object's saved draft.
  const draftRevision = useRef(0);
  const continuation = useRef<{text:string; key:string; snapshot:LiveDeck} | undefined>(undefined);

  function typeDraft(text: string) {
    continuation.current = undefined;
    draftRevision.current++;
    // A completed dictation (including a page turn) may have started on a
    // different slide. Only an existing draft keeps its original binding.
    setPreviewKeys(undefined);
    if (!wordsRef.current.trim() && !bound.current) draftOwner.current = activeOwner();
    if (text.trim() && !draftTargets.current.has(draftOwner.current))
      draftTargets.current.set(draftOwner.current, model.current);
    draft(text);
  }
  function draft(text: string, key = draftOwner.current) {
    if (!text.trim()) draftTargets.current.delete(key);
    wordsRef.current = text;
    setWords(text);
    mutate((d) => ({ ...d, drafts: { ...d.drafts, [key]: text } }));
  }
  function dismiss() {
    if (panelRef.current?.kind === "sketch") setStatus("");
    layoutJob.current?.abort();
    layoutJob.current = undefined;
    setGenerating(false);
    setReadingMaterial(false);
    panelRef.current = undefined;
    setParameterDraft(undefined);
    setPanel(undefined);
    setColor(undefined);
    setStrokes([]);
  }
  function pickKeys(keys: string[]) {
    select(keys[0], keys.length > 1 ? describeSelection(model.current,keys) : undefined);
  }
  function clearCanvasSelection() {
    const current = panelRef.current;
    if (current?.kind === "sketch" && current.open) return;
    const key = current?.key ?? selection.current;
    if (!key) return;
    // Discard the waiting shortcuts for this selection, not independent work.
    setQueued(commands => commands.filter(c => c.intent.key !== key));
    resetPageSelection();
  }
  function pickObject(id: string, additive: boolean) {
    // The background covers the whole slide. A click there first releases
    // the current selection, then a fresh click can edit the background.
    if (id === "background" && !additive && (selection.current || panelRef.current))
      return clearCanvasSelection();
    const key = ownerKey(page.id, id);
    if (!additive || !selection.current) return select(key);
    const keys = groupRef.current?.keys ?? [selection.current];
    const next = keys.includes(key) ? keys.filter(k => k !== key) : [...keys, key];
    pickKeys(next);
  }
  function select(key?: string, nextGroup?: SlideSelection) {
    if (key?.endsWith("/notes")) setChat(true);
    if (key !== selection.current || groupRef.current !== nextGroup) {
      groupRef.current = nextGroup;
      setGroup(nextGroup);
      dismiss();
      selection.current = key;
      setSelected(key);
    }
    if (modeRef.current === "off" || (!bound.current && !wordsRef.current)) {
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
    pointerSpot.current=undefined;
    setPreviewKeys(undefined);
    dismiss();
    select(undefined);
    hovered.current = undefined;
    setHover(undefined);
    setStatus("");
  }
  function addBlank() {
    mutate(appendBlankSlide);
    resetPageSelection();
    return model.current.currentPageId;
  }
  function scanFlow(pageId: string, prompt: string, action: ActionStamp, historyAnchor?: HTMLButtonElement) {
    const key = ownerKey(pageId, "flow");
    if (pageId !== model.current.currentPageId || !findOwner(model.current, key).object) return;
    setStatus("");
    select(key);
    showPanel(key, "scan", prompt, {stamp:action, historyAnchor});
  }
  function closeScan() {
    dismiss();
    select(undefined);
  }
  useEffect(() => {
    const rail = paper.current?.closest(".ld-workspace")?.querySelector(".ld-thumbnails, .proto-map");
    rail?.querySelector('[aria-current="page"]')?.scrollIntoView({block:"nearest"});
  }, [deck.currentPageId]);
  function showPanel(
    key: string,
    kind: Panel["kind"],
    prompt: string,
    {open: requested, includeDescriptions, targets, ownerKeys, group, sourceStep, historyAnchor, marker, stamp: action = stamp()}:
      Partial<Pick<Panel, "includeDescriptions" | "marker" | "open" | "targets" | "ownerKeys" | "group" | "sourceStep" | "historyAnchor" | "stamp">> = {},
  ) {
    const { page, object } = findOwner(model.current, key);
    if (!page || !object) return;
    const open = requested ?? !!(sourceStep || historyAnchor);
    const spot = marker ?? (modeRef.current==="off" ? pointerSpot.current : speechSpot.current);
    if(kind==="sketch") {
      setHover(undefined);
      hovered.current=undefined;
    }
    const applied = object.entries.slice(1,object.index+1).some(e => (e.batch?.id ?? e.id) === action.id);
    dismiss();
    setPanel({
      stamp: action, historyAnchor, sourceStep: sourceStep ?? (historyAnchor ? action.id : undefined),
      marker: spot?.pageId===page.id ? spot : undefined,
      waiting: kind!=="pictures" && requested !== false && ((!sourceStep && !applied) || ["scan","file","sketch","gallery","capture"].includes(kind)),
      key,
      kind,
      prompt,
      open,
      targets,
      ownerKeys, group,
      includeDescriptions,
      versions: Object.fromEntries(page.objects.map((o) => [o.id, o.version])),
    });
    setColor(slideValue(object).color);
    setFont(slideValue(object).fontFamily ? [slideValue(object).fontFamily!] : []);
  }
  function closeParameter() {
    if (!panel) return;
    setParameterDraft(undefined);
    setPanel({...panel,waiting:false,open:false});
  }
  function adjustmentStamp(panel: Panel): ActionStamp {
    return panel.sourceStep ? {id:panel.sourceStep,at:panel.stamp.at} : panel.stamp;
  }
  function adoptGroup(panel: Panel & {group: SlideSelection}, kind: SlideRevision["kind"],
      patchFor: Parameters<typeof changeSlideSelection>[3]) {
    const {group} = panel;
    const before = model.current;
    const versions = new Map(group.keys.map(k => [k,panel.versions[k.split("/")[1]]]));
    if (group.keys.some(k => findOwner(before,k).object?.version !== versions.get(k))) {
      dismiss();
      setStatus("所选对象已更新，请重新调整");
      return;
    }
    const prompt = "调整" + group.label + (isParameter(kind) ? parameterName(kind) : kind === "font" ? "字体" : "颜色");
    const next = changeSlideSelection(before,group,versions,patchFor,prompt,kind,adjustmentStamp(panel));
    if (next !== before) {
      mutate(() => next);
      message("assistant","已更新" + group.label + "。");
    }
    setParameterDraft(undefined);
    setPanel({...panel,open:false,waiting:false});
  }
  function adoptParameter() {
    if (!panel || !isParameter(panel.kind) || panelRef.current !== panel) return;
    const object = findOwner(model.current,panel.key).object;
    if (!object || object.version !== panel.versions[object.id]) {
      dismiss();
      setStatus("该对象已更新，请重新调整");
      return;
    }
    const kind = panel.kind;
    if (panel.group && parameterDraft !== undefined)
      return adoptGroup({...panel,group:panel.group},kind,o => parameterPatch(o,kind,parameterDraft));
    const name = parameterName(panel.kind);
    if (parameterDraft !== undefined && patch(panel.key, parameterPatch(object,panel.kind,parameterDraft),
      "调整" + object.label + name, panel.kind, object.version, adjustmentStamp(panel))) {
      message("assistant", "已更新" + object.label + "的" + name + "。");
    }
    closeParameter();
  }
  function adoptStyle(value: Pick<Partial<SlideValue>, "color" | "fontFamily">, kind: "color" | "font") {
    if (!panel) return;
    if (panel.group) return adoptGroup({...panel,group:panel.group},kind,() => value);
    const before=model.current;
    const prompt=`调整${panel.ownerKeys ? (findOwner(before,panel.key).object?.type==="background" ? "所有页背景" : "所有页主标题") : findOwner(before,panel.key).object?.label}${kind==="color" ? "颜色" : "字体"}`;
    const next=panel.ownerKeys ? changeSlideBatch(before,panel.ownerKeys,value,prompt,undefined,adjustmentStamp(panel))
      : changeSlideObject(before,panel.key,value,prompt,kind,undefined,adjustmentStamp(panel));
    if(next!==before){mutate(()=>next);message("assistant",`已采用新的${kind==="color"?"颜色":"字体"}。`);}
    setPanel({...panel,waiting:false,open:false});
  }
  function patch(
    key: string,
    value: Partial<SlideValue>,
    prompt: string,
    kind: SlideRevision["kind"],
    expected?: number,
    action?: ActionStamp,
  ) {
    const before = model.current;
    const next = changeSlideObject(before, key, value, prompt, kind, expected, action);
    if (next === before) return false;
    mutate(() => next);
    return true;
  }
  async function processing(turn: Turn, key: string, keys: string[], action: ActionStamp, label?: string) {
    const { ticket } = turn;
    if(keys.some(k => (jobs.current.get(k) ?? 0)>ticket)) return false;
    keys.forEach(k => jobs.current.set(k, ticket));
    setPending(previous => [
      ...previous.filter(p => p.ticket === ticket || !p.keys.some(k => keys.includes(k))),
      { ...action, ticket, key, keys, label, busy: true, status: "正在修改" },
    ]);
    if (!turn.spoken) await new Promise(resolve => setTimeout(resolve, 450));
    if (!alive.current) return false;
    setPending(previous => previous.filter(p => p.id !== action.id || p.ticket !== ticket));
    return keys.every(k => jobs.current.get(k) === ticket);
  }
  const semanticJobs = useRef(new Set<AbortController>());
  const [understanding,setUnderstanding] = useState(false);
  async function edit(raw: string, fallback = activeOwner(), scope: SlideSelection | null | undefined = groupRef.current, snapshot = model.current, spoken = false, chat = false) {
    setPreviewKeys(undefined);
    const sketch = panelRef.current;
    const sketchKey = sketch?.open && sketch.kind==="sketch" && !generating ? sketch.key : undefined;
    // Resolve in spoken order, but leave focus with the action that needs
    // user input even when "replace this picture" precedes "change the title".
    const turn: Turn = {spoken, ticket: ++serial.current, versions: new Map()};
    const interactive: Command[] = [];
    const direct: Command[] = [];
    // Keep compound instructions together. A later refinement reuses the
    // specific parameter's original sentence, even with an explicit name.
    const stamps = new Map<string,ActionStamp>();
    const startPage = model.current.currentPageId, startSelection = selection.current, startDraft = draftRevision.current;
    turn.marker = modeRef.current==="off" ? pointerSpot.current : speechSpot.current;
    const controller = new AbortController();
    semanticJobs.current.add(controller);
    setUnderstanding(true);
    setStatus("");
    let semantic:SlideIntent[];
    try {
      semantic = await slideSemantics(raw,snapshot,fallback,scope?.keys??[],controller.signal,spoken,sketchKey);
    } catch(error) {
      if (controller.signal.aborted || !alive.current || turn.ticket!==serial.current ||
          startDraft!==draftRevision.current || startPage!==model.current.currentPageId ||
          startSelection!==selection.current) return;
      setStatus(error instanceof Clarification || (error instanceof Error && error.message.startsWith("请")) ? error.message : "编辑模型未能完成，请重试");
      if (chat) {
        if (!model.current.drafts.chat) chatDraft(raw);
      } else if (!wordsRef.current && draftOwner.current===fallback) {
        if (spoken && modeRef.current==="live" && error instanceof Clarification && error.incomplete)
          continuation.current={text:raw,key:fallback,snapshot};
        draftTargets.current.set(fallback,snapshot);
        draft(raw,fallback);
      }
      return;
    } finally {
      semanticJobs.current.delete(controller);
      if(alive.current) setUnderstanding(semanticJobs.current.size>0);
    }
    if (!alive.current || controller.signal.aborted || snapshot.id!==model.current.id) return;
    turn.background = startDraft!==draftRevision.current || startPage!==model.current.currentPageId || startSelection!==selection.current || turn.ticket!==serial.current;
    if (semantic[0]?.extendSketch) {
      if (!turn.background && sketch && panelRef.current===sketch && sketch.key===semantic[0].key) {
        setPanel({...sketch,prompt:sketch.prompt+"，"+raw});
        message("user",raw);
      }
      return;
    }
    for (const intent of semantic) {
      if(turn.background && ["scan","add-page","navigate","sketch","file","gallery","capture","locate"].includes(intent.kind)) return;
      // Resolve names against the original scope. Only write to those IDs if
      // the objects still exist at the same revision when dictation settles.
      const keys = intent.ownerKeys ?? intent.group?.keys ??
        intent.targets?.map(id => ownerKey(intent.pageId,id)) ?? (intent.key ? [intent.key] : []);
      if (intent.kind !== "wait" && (!model.current.pages.some(p => p.id === intent.pageId) ||
          keys.some(key => {
            const latest = findOwner(model.current,key).object;
            return !latest || latest.version !== findOwner(snapshot,key).object?.version;
          }))) {
        setStatus("原对象已变化，请重新指定修改对象");
        return;
      }
      if (turn.background) { intent.explicitPage = false; intent.explicitTarget = false; }
      let action = stamp();
      if (intent.key && !intent.group && !intent.ownerKeys &&
          (isParameter(intent.kind) || ["color","font","style","text","icon"].includes(intent.kind))) {
        const object = findOwner(model.current,intent.key).object!;
        const latest = object.entries[object.index];
        if (semantic.length === 1) {
          const waiting = panelRef.current;
          const previous = controlRevision(object,intent.kind);
          if (previous) action = {id:previous.id,at:previous.at};
          else if (waiting?.waiting && waiting.key === intent.key && waiting.kind === intent.kind &&
              !waiting.group && !waiting.ownerKeys) action = waiting.stamp;
          else if (intent.kind === "text" && object.index > 0 && !latest.batch &&
              intent.correction &&
              revisionKinds(latest).includes("text")) {
            action = {id:latest.id,at:latest.at};
          }
        }
        action = stamps.get(intent.key) ?? action;
        stamps.set(intent.key,action);
      }
      const command = {raw, fallback, intent, action};
      const waits = (isParameter(intent.kind) && intent.parameter === undefined) || ["file","scan","capture","gallery","sketch"].includes(intent.kind) ||
        (["color","font","icon"].includes(intent.kind) && !intent.value && !intent.stylePatch?.color && !intent.stylePatch?.fontFamily);
      (waits ? interactive : direct).push(command);
      fallback = intent.key ?? ownerKey(intent.pageId);
    }
    if (!direct.length && !interactive.length) return;
    message("user", raw);
    if (!turn.background) {
      // Keep one independently refinable object per target of this utterance.
      const targets = new Map(direct.filter(({intent:i}) =>
        i.key && !i.group && !i.ownerKeys && (isParameter(i.kind) || i.kind==="color" || i.kind==="font")
      ).map(c => [c.intent.key,c]));
      setTurnControls(targets.size > 1 ? [...targets.values()] : []);
    }
    for (const command of direct) void editAction(command, turn);
    // With multiple unspecified properties there is no preferred first panel.
    // Start with the chips collapsed and let the user choose the order.
    if(turn.background) return;
    const first = interactive[0]?.intent;
    if (!direct.length && interactive.length > 1 && first.key &&
        (first.explicitPage || first.pageId === model.current.currentPageId) &&
        interactive.every(({intent:i}) => i.key === first.key && !i.ownerKeys && !i.group &&
          (isParameter(i.kind) || i.kind === "color" || i.kind === "font"))) {
      const choices = [...new Map(interactive.map(c => [c.intent.kind,c])).values()];
      navigate(first.pageId);
      select(first.key);
      setStatus("");
      setQueued(choices);
      showPanel(first.key, first.kind as Panel["kind"], raw, {open:false,stamp:choices[0].action,marker:turn.marker});
      return;
    }
    setQueued(interactive.slice(1));
    if (interactive[0]) void editAction(interactive[0], turn);
  }
  function resume(command: Command, anchor: HTMLButtonElement) {
    setQueued(previous => previous.filter(c => c !== command));
    navigate(command.intent.pageId);
    void editAction(command, {ticket: ++serial.current, versions:new Map()}, anchor);
  }
  async function editAction({raw, fallback, intent, action}: Command, turn: Turn, historyAnchor?: HTMLButtonElement) {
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
        scanFlow(pageId, raw, action, historyAnchor);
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
      !turn.background && visible &&
      (intent.explicitTarget ||
        intent.explicitPage ||
        !selection.current ||
        selection.current === fallback);
    if (activate) {
      const current = panelRef.current;
      if (current && (isParameter(current.kind) || current.kind === intent.kind ||
          (intent.kind === "style" && (current.kind === "color" || current.kind === "font")))) dismiss();
      setStatus("");
      select(key, intent.group);
    }
    if (intent.kind === "locate") return;
    if (intent.group) {
      const group = intent.group;
      const {keys,label} = group;
      const kind = intent.kind as SlideRevision["kind"];
      const widget = kind === "style" ? "font" : kind === "delete" ? undefined : kind as Panel["kind"];
      if (widget && (isParameter(kind) ? !intent.parameters : !intent.value && !intent.stylePatch)) {
        if (activate) showPanel(key,widget,raw,{group,stamp:action,marker:turn.marker,historyAnchor});
        return;
      }
      const versions = new Map(keys.map(k => [k,findOwner(model.current,k).object!.version]));
      if (!await processing(turn,key,keys,action,label + (isParameter(kind) ? parameterName(kind) : ""))) return;
      for (const k of keys) if (turn.versions.has(k)) versions.set(k,turn.versions.get(k)!);
      const before = model.current;
      const next = changeSlideSelection(before,group,versions,(o,k) =>
        isParameter(kind) ? parameterPatch(o,kind,intent.parameters![k]) :
        kind === "delete" ? {hidden:true} : intent.stylePatch ?? {color:intent.value},
        raw,kind,action);
      if (next !== before) {
        mutate(() => next);
        for (const k of keys) turn.versions.set(k,findOwner(next,k).object!.version);
        message("assistant",(kind === "delete" ? "已删除" : "已更新") + label + "。");
      }
      if (groupRef.current === group && model.current.currentPageId === intent.pageId && !panelRef.current?.open) {
        if (widget) showPanel(key,widget,raw,{group,open:false,stamp:action,marker:turn.marker});
        else select(undefined);
      }
      return;
    }
    if (isParameter(intent.kind)) {
      const kind = intent.kind;
      if (intent.parameter === undefined) {
        if (activate) showPanel(key,kind,raw,{stamp:action,marker:turn.marker, historyAnchor});
        return;
      }
      const label = object.label + parameterName(kind);
      if (!await processing(turn,key,[key],action,label)) return;
      const latest = findOwner(model.current,key).object;
      if (!latest || latest.version !== (turn.versions.get(key) ?? object.version)) return;
      const delta = parameterPatch(latest,kind,intent.parameter);
      if (patch(key,delta,raw,kind,latest.version,action)) {
        const changed = findOwner(model.current,key).object!;
        turn.versions.set(key,changed.version);
        message("assistant", label + "已调整为 " + parameterLabel(kind,currentParameter(changed,kind)) + "。");
      }
      if (!groupRef.current && selection.current === key && model.current.currentPageId === intent.pageId && !panelRef.current?.open) {
        showPanel(key,kind,raw,{open:false,stamp:action,marker:turn.marker});
      }
      return;
    }
    if (intent.ownerKeys || intent.kind === "font" || intent.kind === "style") {
      const values=intent.stylePatch ?? {};
      const panelKind=values.fontFamily || intent.kind==="font" ? "font" : "color";
      if(!Object.keys(values).length){
        if(activate) showPanel(key,panelKind,raw,{ownerKeys:intent.ownerKeys, stamp:action,marker:turn.marker, historyAnchor});
        return;
      }
      const keys=intent.ownerKeys ?? [key];
      const versions=Object.fromEntries(keys.map(k=>[k,findOwner(model.current,k).object!.version]));
      if (!await processing(turn, key, keys, action, intent.ownerKeys ? (object.type==="background" ? "全部背景" : "全部主标题") : undefined)) return;
      const before=model.current;
      for (const k of keys) versions[k] = turn.versions.get(k) ?? versions[k];
      if(keys.some(k=>findOwner(before,k).object?.version!==versions[k])) return;
      const next=intent.ownerKeys ? changeSlideBatch(before,keys,values,raw,versions,action)
        : changeSlideObject(before,key,values,raw,intent.kind as SlideRevision["kind"],versions[key],action);
      if(next!==before){
        mutate(()=>next);
        for (const k of keys) turn.versions.set(k, findOwner(next,k).object!.version);
        message("assistant",intent.ownerKeys ? `已统一 ${keys.length} 页${object.type==="background" ? "背景" : "主标题"}的${values.color && values.fontFamily ? "颜色和字体" : values.color ? "颜色" : "字体"}。` : `已更新${object.label}的${values.color ? "颜色和字体" : "字体"}。`);
      }
      if(!groupRef.current && selection.current===key && model.current.currentPageId===intent.pageId && !panelRef.current?.waiting){
        setStatus("");
        showPanel(key,panelKind,raw,{open:false,ownerKeys:intent.ownerKeys,stamp:action,marker:turn.marker});
      }
      return;
    }
    if (["capture", "gallery", "file", "sketch"].includes(intent.kind)) {
      if (!activate) {
        setStatus("请回到原页面确认材料");
        return;
      }
      showPanel(key, intent.kind as Panel["kind"], raw, {targets:intent.targets, includeDescriptions:intent.includeDescriptions, open:intent.openSketch, stamp:action, historyAnchor, marker:turn.marker});
      message(
        "assistant",
        intent.kind === "gallery" ? "请从图库选择已有的参考图。" : intent.kind === "capture"
          ? object.component==="button" ? "请录下参考动效。" : object.role==="background" ? "请截取参考页面。" : "请截取要替换的产品图，采用后更新当前页。"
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
      if (activate) showPanel(key, intent.kind as Panel["kind"], raw, {stamp:action,marker:turn.marker, historyAnchor});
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
    const version = object.version;
    const delta: Partial<SlideValue> =
      intent.kind === "delete"
        ? { hidden: true }
        : intent.kind === "color"
          ? { color: intent.value! }
          : intent.flowNodes ? {flowNodes:intent.flowNodes} : { text: intent.value! };
    if (!await processing(turn, key, [key], action)) return;
    const expected = turn.versions.get(key) ?? version;
    const current = findOwner(model.current,key).object;
    if (!current || current.version !== expected) return;
    // Repeating the current color is a request to adjust it, not a new revision.
    if (!patch(key, delta, raw, intent.kind as SlideRevision["kind"], expected, action)) {
      if (activate && intent.kind === "color" && slideValue(current).color === intent.value &&
          selection.current === key && model.current.currentPageId === intent.pageId &&
          !panelRef.current?.waiting && !panelRef.current?.open)
        showPanel(key, "color", raw, {open:false, stamp:action, marker:turn.marker});
      return;
    }
    turn.versions.set(key,findOwner(model.current,key).object!.version);
    message(
      "assistant",
      `${intent.kind === "delete" ? "已删除" : "已更新"}第 ${model.current.pages.findIndex((p) => p.id === intent.pageId) + 1} 页的${object.label}。`,
    );
    if (
      !groupRef.current && selection.current === key && !panelRef.current?.waiting &&
      model.current.currentPageId === intent.pageId
    ) {
      setStatus("");
      if (intent.kind === "delete") select(undefined);
      else if (intent.kind === "color") showPanel(key, "color", raw, {open:false,stamp:action,marker:turn.marker});
      else if (intent.kind === "icon") showPanel(key, "icon", raw, {open:false,stamp:action,marker:turn.marker});
    }
  }
  const handlers = useRef({edit, target: () => hovered.current ?? activeOwner()});
  handlers.current.edit = edit;
  useEffect(() => {
    alive.current = true;
    const browser = window as typeof window & {
      SpeechRecognition?: new () => RecognitionEngine;
      webkitSpeechRecognition?: new () => RecognitionEngine;
    };
    const Engine = typeof __WORKBUDDY_OFFLINE__ !== "undefined" && __WORKBUDDY_OFFLINE__
      ? browser.SpeechRecognition ?? browser.webkitSpeechRecognition : undefined;
    let activated = false;
    let prefix = "";
    let voiceSnapshot: LiveDeck;
    function activateVoiceTarget(key: string) {
      activated = true;
      draftRevision.current++;
      // A breath locks the pointer, not the revision. A preceding edit can
      // finish before the first word arrives. Freeze content once per utterance.
      draftOwner.current = key;
      const pending = continuation.current;
      continuation.current = undefined;
      const resume = pending && pending.key===key && wordsRef.current===pending.text &&
        pending.snapshot.currentPageId===model.current.currentPageId ? pending : undefined;
      prefix = resume?.text ?? "";
      draftTargets.current.set(key, resume?.snapshot ?? (key.startsWith(model.current.currentPageId + "/")
        ? model.current : voiceSnapshot));
      setPreviewKeys(undefined);
      if (key.split("/")[1] && key.startsWith(model.current.currentPageId + "/"))
        select(boundGroup.current?.keys[0] ?? key, boundGroup.current);
    }
    if (Engine || (typeof window.RTCPeerConnection === "function" && typeof navigator.mediaDevices?.getUserMedia === "function"))
      voice.current = new ArtifactVoice(() => Engine ? new Engine() : new LiveRecognition(modeRef.current === "push-to-talk"), {
        mode: (m) => {
          modeRef.current = m;
          setMode(m);
          if (m !== "off") prefix = "";
          if (m === "off") {
            continuation.current = undefined;
            setSpeech(undefined);
          }
        },
        phase: setPhase,
        pauseMs: Engine ? undefined : livePauseMs,
        error: setStatus,
        target: () => handlers.current.target(),
        bind: (key) => {
          // The level meter can fire on a breath with no transcript. Lock the
          // pointer now, but don't dismiss a chip or supersede a pending edit.
          activated = false;
          bound.current = key;
          boundGroup.current = key && groupRef.current?.keys.includes(key) ? groupRef.current : undefined;
          pointed.current = !!key && hovered.current === key;
          speechSpot.current = pointed.current ? pointerSpot.current : undefined;
          voiceSnapshot = model.current;
          // Holding Space is an explicit selection even before the first word.
          if (modeRef.current === "push-to-talk" && key) activateVoiceTarget(key);
        },
        text: (text) => {
          // A cancelled, already submitted turn has no ASR tail. Preserve
          // any draft restored by the model while waiting for clarification.
          if (!alive.current || (modeRef.current === "off" && !text)) return;
          const key = bound.current;
          if (!activated && text.trim() && key) activateVoiceTarget(key);
          draft(prefix+text, key ?? draftOwner.current);
        },
        speaking: (active, key) => {
          if (!alive.current) return;
          setSpeech(active && key ? {key, pointed: pointed.current} : undefined);
          if (!active) bound.current = undefined;
        },
        commit: (text, key) => {
          void handlers.current.edit(prefix+text, key, boundGroup.current ?? null, draftTargets.current.get(key ?? draftOwner.current), true);
          prefix = "";
          speechSpot.current=undefined;
          bound.current = undefined;
        },
      });
    const stop = () => {
      chatMic.current?.cancel();
      stopLive();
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
      semanticJobs.current.forEach(job=>job.abort());
      voice.current?.cancel();
      layoutJob.current?.abort();
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  function stopLive() {
    if (modeRef.current === "off") return;
    voice.current?.cancel();
    bound.current = undefined;
  }
  function start(m: "live" | "push-to-talk") {
    if (!voice.current) {
      setStatus("当前浏览器不支持语音，请使用 Chrome 或直接输入。");
      return;
    }
    chatMic.current?.cancel();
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
    stopLive,
    () =>
      !playing && !document.querySelector("dialog[open]") && modeRef.current !== "live" &&
      !composing.current &&
      !panelRef.current?.open,
    () => canvasIntent.current,
  );
  function submit() {
    const text = wordsRef.current;
    if (!text.trim()) {
      setStatus("等待补充具体改法");
      return;
    }
    const key = draftOwner.current;
    const snapshot = draftTargets.current.get(key);
    draft("");
    void edit(text, key, groupRef.current, snapshot);
  }
  async function layout() {
    if (!panel || !strokes.length || generating) return;
    const snapshot = panel,
      { page } = findOwner(model.current, snapshot.key);
    if (!page) return;
    const columnSample = model.current.source!=="generated" && isRowSample(page);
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
          columnSample,
          objects: page.objects
            .filter((o) => o.type !== "background" && o.id !== "notes" && !slideValue(o).hidden)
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
      if (columnSample) {
        if (data.layout !== "columns") throw Error("还没识别出三列，请补画三个并排的图框");
        if (panelRef.current !== snapshot || model.current.currentPageId!==page.id) return;
        mutate(d=>arrangeColumns(d,findOwner(d,snapshot.key).page!,snapshot.prompt,snapshot.stamp));
        dismiss();
        select(undefined);
        setStatus("");
        message("assistant","已将三组文字按列排好。点击图片占位框可一起选择三张图。");
        return;
      }
      mutate((d) => groupSlideChanges(d,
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
        ), page.id, snapshot.stamp, "layout",
      ));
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
  const notes = page.objects.find(o=>o.id==="notes" && !slideValue(o).hidden);
  const waiting: PendingStep[] = [...pending];
  for (const command of queued) {
    const {key,kind} = command.intent;
    if (key) waiting.push({...command.action,key,keys:command.intent.group?.keys ?? [key],
      status:kind==="gallery"?"等待选图":kind==="scan"?"等待扫描":kind==="capture"?"等待截图":kind==="file"?"等待文件":"等待设置",
      resume:panel?.waiting ? undefined : anchor=>resume(command,anchor)});
  }
  if (panel?.waiting) {
    const status = isParameter(panel.kind) ? "等待调整" + parameterName(panel.kind) : {
      gallery: "等待选图",
      capture: readingMaterial ? "正在识别" : panelObject?.component==="button" ? "等待录屏" : "等待截图",
      scan: readingMaterial ? "正在识别" : "等待扫描",
      file: readingMaterial ? "正在读取" : "等待文件",
      pictures: "等待配图",
      sketch: generating ? "正在排版" : "等待草图",
      color: "等待选色", font: "等待字体", icon: "等待图标",
    }[panel.kind];
    waiting.push({ ...panel.stamp, key:panel.key, status, busy: readingMaterial || generating,
      keys: panel.group?.keys ?? panel.ownerKeys ?? panel.targets?.map(id => ownerKey(page.id,id)) ?? [panel.key],
      label: panel.group ? panel.group.label : panel.ownerKeys ? (panelObject?.type==="background" ? "全部背景" : "全部主标题") : panel.kind === "file" ? "卖点" : panel.kind === "sketch" ? "页面布局" : undefined });
  }
  // History hover is a read-only view. Keep the editing page, draft and
  // widget alive until the user actually opens a recorded adjustment.
  const previewKey = previewKeys?.find(key => key.startsWith(ownerKey(page.id))) ?? previewKeys?.[0];
  const canvasPage = previewKey ? findOwner(deck,previewKey).page ?? page : page;
  const otherPage = canvasPage.id !== page.id;
  const canvasIndex = deck.pages.indexOf(canvasPage);
  const preview = previewKeys?.filter(k => k.startsWith(ownerKey(canvasPage.id))).map(k => k.split("/")[1]);
  // A verbatim label match is presentation-only. Never send it as a target hint.
  const match = speech && words.trim() && speech.key.startsWith(page.id+"/")
    ? slideTargets(page).items.map(({value})=>({object:value,label:slideTargetName(page,value)}))
        .filter(t=>words.includes(t.label)).sort((a,b)=>b.label.length-a.label.length)[0]
    : undefined;
  const speakingOwner = speech ? findOwner(deck,speech.key) : undefined;
  const spokenObject = match?.object ?? (speakingOwner?.page?.id===page.id ? speakingOwner.object : undefined);
  const speechGroup = speech && !match ? boundGroup.current : undefined;
  const speechIds = speechGroup?.keys.filter(k=>k.startsWith(page.id+"/")).map(k=>k.split("/")[1]);
  const mention = match?.label;
  const prefix = spokenObject && !mention && !slideValue(spokenObject).hidden
    ? speechGroup?.label ?? slideTargetName(page, spokenObject, language === "en") : undefined;
  const hasAction = words.trim() && (!mention || !words.trim().endsWith(mention));
  const activeIds = waiting.filter(step => step.busy)
    .flatMap(step => step.keys).filter(key => key.startsWith(page.id + "/")).map(key => key.split("/")[1]);
  if (spokenObject && (speech?.pointed || hasAction)) activeIds.push(...(speechIds ?? [spokenObject.id]));
  useLayoutEffect(() => {
    const field = input.current;
    if (speech && field && document.activeElement !== field) field.scrollTop = field.scrollHeight;
  }, [speech, words]);
  function locate(step: Step) {
    const batch = step.entry.batch;
    const keys = batch && !batch.action ? (step.object.type==="background" ? backgroundOwners : titleOwners)(model.current) : undefined;
    const key = keys?.find(k => k.startsWith(model.current.currentPageId + "/")) ?? step.key;
    navigate(findOwner(model.current,key).page!.id);
    const group = batch?.action === "selection" ? describeSelection(model.current,batch.targets ?? batch.keys) : undefined;
    select(group?.keys[0] ?? key,group);
    return { keys, key: group?.keys[0] ?? key, group };
  }
  function adjust(step: Step, kind: StepControl, historyAnchor: HTMLButtonElement) {
    if (panel?.open && panel.historyAnchor === historyAnchor) {
      dismiss();
      return;
    }
    if (kind==="pictures" && !columnIds.every(id=>{
      const slot=findOwner(model.current,ownerKey(deck.pages[step.pageIndex].id,id)).object;
      return slot && !slideValue(slot).hidden;
    })) return setStatus("请先恢复三列图位");
    const {key, keys, group} = locate(step);
    const {batch, prompt, id} = step.entry;
    if (kind === "text") {
      dismiss();
      input.current?.focus({preventScroll:true});
      return;
    }
    const targetKey = kind === "sketch" ? ownerKey(model.current.currentPageId, "background") : key;
    showPanel(targetKey, kind, prompt, {targets:batch?.targets, ownerKeys:keys, group, historyAnchor, sourceStep:batch?.id ?? id});
  }
  function reverse(step: Step) {
    const keys = step.entry.batch?.keys ?? [step.key];
    const next = undoSlideObject(model.current, step.key, step.undo ? -1 : 1);
    if (next === model.current) return;
    keys.forEach(k => jobs.current.delete(k));
    mutate(() => next);
    if (!keys.some(k => k.startsWith(ownerKey(model.current.currentPageId)))) {
      navigate(findOwner(next,step.key).page!.id);
    }
    if (panel && (panel.group?.keys ?? panel.ownerKeys ?? [panel.key]).some(k => keys.includes(k))) dismiss();
    message("assistant", (step.undo ? "已撤销" : "已重做") +
      (step.entry.batch && !step.entry.batch.action ? (step.object.type==="background" ? "整组背景" : "整组主标题") : "第 " + (step.pageIndex + 1) + " 页的" + stepLabel(step)) + "修改。");
  }
  const shownPanel = panel && panelObject && (!panel.historyAnchor || panel.open) && panel.key.startsWith(page.id + "/");
  const drawing = shownPanel && panel.kind==="sketch" && panel.open;
  function openPictures(id:string) {
    const key=ownerKey(page.id,id);
    if (panel?.kind==="pictures" && panel.key===key) return dismiss();
    select(key);
    showPanel(key,"pictures","三列配图",{open:true});
  }
  function adoptPictures(urls:string[]) {
    if (!panel || panelRef.current!==panel || panel.kind!=="pictures") return;
    const current = findOwner(model.current,panel.key).page;
    if (!current || current.id!==model.current.currentPageId ||
      current.objects.some(o=>columnIds.includes(o.id) && o.version!==panel.versions[o.id]))
      return setStatus("图位已更新，请重新选择图片");
    mutate(d=>fillColumnPictures(d,current,urls,panel.stamp));
    dismiss();
    select(undefined);
    setStatus("");
    message("assistant","已插入三张图片。");
  }
  const parameterKind = panel && isParameter(panel.kind) ? panel.kind : undefined;
  const parameterValue = panelObject && parameterKind
    ? parameterDraft ?? currentParameter(panelObject,parameterKind) : undefined;
  // Preview only on the active canvas. No thumbnail, history or persistence changes until confirmation.
  const previewPage = panel?.open && parameterKind && panelObject && parameterDraft !== undefined
    ? {...page,objects:page.objects.map(o => o !== panelObject && !panel.group?.keys.includes(ownerKey(page.id,o.id)) ? o : {
        ...o, entries:o.entries.map((entry,i) => i !== o.index ? entry : {
          ...entry, value:{...entry.value,...parameterPatch(o,parameterKind,parameterDraft)},
        }),
      })} : page;
  useEffect(() => {
    if (!panel || (!panel.open && !panel.waiting) ||
        (panel.open && !parameterKind && !panel.historyAnchor && !["color","font","icon","pictures","sketch"].includes(panel.kind))) return;
    const close = (e: KeyboardEvent) => {
      if (document.querySelector(".vx-dialog[open]") || e.key !== "Escape" || e.isComposing || e.defaultPrevented) return;
      if (!panel.open || panel.historyAnchor || panel.kind==="pictures" || panel.kind==="sketch") dismiss();
      else closeParameter();
    };
    window.addEventListener("keydown",close);
    return () => window.removeEventListener("keydown",close);
  },[panel,parameterKind]);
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
  // Keep one shortcut per adjustable property. An undo discards its shortcut
  // when no earlier applied revision still owns that property.
  function openChoice(panel: Panel, command: Command) {
    const kind = command.intent.kind;
    if (!isParameter(kind) && kind !== "color" && kind !== "font") return;
    setQueued(previous => {
      const rest = previous.filter(c => c !== command);
      if (panel.waiting && (isParameter(panel.kind) || panel.kind === "color" || panel.kind === "font")) {
        rest.push({raw:panel.prompt, fallback:panel.key, action:panel.stamp,
          intent:{kind:panel.kind, pageId:page.id, key:panel.key, explicitPage:false}});
      }
      return rest;
    });
    showPanel(panel.key,kind,command.raw,{open:true,stamp:command.action});
  }
  function otherActions(panel: Panel, object: NonNullable<typeof panelObject>) {
    if (panel.group || panel.ownerKeys || panel.historyAnchor ||
        !(isParameter(panel.kind) || ["color","font","icon"].includes(panel.kind))) return;
    const controls = new Map<Panel["kind"], SlideRevision>();
    for (const entry of object.entries.slice(1,object.index+1)) {
      if (entry.batch) continue;
      for (const kind of revisionKinds(entry)) {
        if (isParameter(kind) || kind === "color" || kind === "font" || kind === "icon") controls.set(kind,entry);
      }
    }
    for (const c of queued) if (c.intent.key === panel.key) controls.delete(c.intent.kind as Panel["kind"]);
    controls.delete(panel.kind);
    const value = slideValue(object);
    const extra = Array.from(controls,([kind,entry]) => {
      const label = isParameter(kind) ? parameterName(kind) + " " + parameterLabel(kind,currentParameter(object,kind))
        : kind === "color" ? colorLabel(value.color) : kind === "font" ? fontLabel(value.fontFamily) : value.text ?? "图标";
      return chip(kind,label,kind === "icon" ? "document" : kind,
        kind === "color" ? value.color : kind === "font" ? value.fontFamily : undefined,
        false,() => showPanel(panel.key,kind,entry.prompt,{sourceStep:entry.id}));
    });
    for (const command of queued) {
      const {key,kind,group} = command.intent;
      if (key !== panel.key || group || controls.has(kind as Panel["kind"]) || kind === panel.kind ||
          !(isParameter(kind) || kind === "color" || kind === "font")) continue;
      const label = isParameter(kind) ? parameterName(kind) : kind === "color" ? "颜色" : "字体";
      extra.push(chip(command.action.id+"-"+kind,label,kind,undefined,false,() => openChoice(panel,command)));
    }
    return extra.length ? <div className="ld-action-stack">{extra}</div> : undefined;
  }
  return (
    <section
      className="ld-editor input-controls-theme"
      data-prototype={page.prototype?.platform}
      aria-label={page.prototype?"原型 Live 编辑":"PPT Live 编辑"}
      data-chat={chat}
      data-source={deck.source}
      onClick={e => {
        // Let the slide consume marquee drags first. Ignore controls and portaled dialogs.
        if (!(e.target instanceof Element) || !e.currentTarget.contains(e.target)) return;
        if (e.target.closest(
          ".ld-object, .pe-widget-pair, .ld-steps, .ld-composer, .ld-chat-composer, .ld-ink-layer, .proto-preview, button, input, textarea, a"
        )) return;
        clearCanvasSelection();
      }}
    >
      {chat && (
        <aside className="ld-chat" aria-label="任务对话"
          onFocusCapture={() => { canvasIntent.current = false; }}>
          <h3>{deck.source === "generated" ? "任务对话" : "产品演示对话"}</h3>
          <div role="log" ref={chatLog}>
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
          {notes && <button type="button" className="ld-speaker-notes" aria-label="本页讲稿"
            aria-pressed={selected===ownerKey(page.id,notes.id)}
            onClick={()=>select(ownerKey(page.id,notes.id))}
            onPointerEnter={()=>{hovered.current=ownerKey(page.id,notes.id)}}
            onPointerLeave={()=>{hovered.current=undefined}}>
            <strong>第 {index+1} 页讲稿</strong>
            <span>{slideValue(notes).text}</span>
          </button>}
          <ChatComposer
            ref={chatMic}
            text={deck.drafts.chat ?? ""}
            onChange={chatDraft}
            onMicStart={stopLive}
            onSend={text => {
              chatDraft("");
              void edit(text,activeOwner(),groupRef.current,model.current,false,true);
            }}
          />
        </aside>
      )}
      <header className="ld-header">
        {onResults && <button className="ld-button ld-return" aria-label="返回任务成果" title="返回任务成果" onClick={onResults}><ArrowLeft size={18}/></button>}
        <strong className="ld-heading">{name}</strong>
        {page.prototype && <button className="ld-button proto-play" onClick={()=>{chatMic.current?.cancel();stopLive();setPlaying(true)}}>预览</button>}
        {playing && <PrototypePreview deck={deck} index={index} onClose={()=>setPlaying(false)}/>}
        {onResults && !page.prototype && <GeneratedActions deck={deck} name={name} index={index}
          onPlay={()=>{chatMic.current?.cancel(); stopLive();}}/>}
        <VideoExport source={()=>deckMovie(name,deck,index,target.page?.id===page.id?target.object?.id:undefined)}
          onOpen={()=>{chatMic.current?.cancel();stopLive()}}/>
        <button
          className="ld-button"
          aria-label={chat ? "收起对话" : "展开对话"}
          aria-expanded={chat}
          aria-pressed={chat}
          onClick={() => setChat(!chat)}
        >
          <PanelRight size={20} />
        </button>
      </header>
      <div className="ld-workspace">
        {page.prototype?.platform==="mini" ? <PrototypeMap pages={deck.pages} current={canvasPage.id} onOpen={navigate}/> :
        <nav className="ld-thumbnails" aria-label={page.prototype?"原型页面":"幻灯片页面"}>
          {deck.pages.map((p, i) => {
            const scan = p.objects.find(o => o.role === "flow");
            const heading = p.objects.find(o => o.role === "title");
            const title = (p.theme==="generated" || p.id === "workflow") && heading ? slideValue(heading).text ?? p.name
              : scan && !slideValue(scan).hidden ? scan.label : p.name;
            return (
            <button
              className="ld-button"
              key={p.id}
              aria-label={`第 ${i + 1} 页 ${title}`}
              aria-current={p.id === canvasPage.id ? "page" : undefined}
              onClick={() => navigate(p.id)}
            >
              <small>{i + 1}</small>
              <SlideCanvas page={p} total={deck.pages.length} thumbnail />
            </button>
          );})}
        </nav>}
        <div className="ld-center">
          <div
            className="pe-stage ld-stage"
            onPointerLeave={() => {
              canvasIntent.current = false;
              hovered.current = undefined;
              setHover(undefined);
            }}
          >
            <div className="ld-paper-host" ref={paper} onPointerMoveCapture={point} onPointerDownCapture={point} data-step-preview={!!preview?.length || undefined}>
              {drawing ? null : preview?.length ? preview.map(id => (
                <ArtifactHoverLabel key={ownerKey(canvasPage.id,id)} targetId={id} />
              )) : hover && <ArtifactHoverLabel key={canvasPage.id} targetId={hover} />}
              <SlideCanvas
                key={"slide-" + canvasPage.id}
                page={otherPage ? canvasPage : previewPage}
                total={deck.pages.length}
                renderPictureChip={otherPage || drawing ? undefined : id=><span className="input-controls-theme">
                  {chip(id,"图片","photo","图片",panel?.kind==="pictures" && panelObject?.id===id,()=>openPictures(id))}
                </span>}
                selected={
                  !drawing && !preview?.length && !spokenObject && target.page?.id === page.id ? group?.keys.map(k => k.split("/")[1]) ?? target.object?.id : undefined
                }
                highlight={drawing ? undefined : preview?.length ? preview : speechIds ?? spokenObject?.id ?? hover}
                busy={drawing || preview?.length ? undefined : activeIds}
                onHover={otherPage ? undefined : (id) => {
                  canvasIntent.current = !!id;
                  hovered.current = id ? ownerKey(page.id, id) : undefined;
                  setHover(id);
                }}
                onFollow={!otherPage && !drawing && page.prototype?.platform==="mini" && page.prototype.destination!==index+1
                  ? ()=>navigate(deck.pages[page.prototype!.destination-1].id) : undefined}
                onSelect={otherPage ? undefined : pickObject}
                onSelectRange={otherPage ? undefined : ids => {
                  hovered.current = undefined;
                  setHover(undefined);
                  pickKeys(ids.map(id=>ownerKey(page.id,id)));
                }}
              />
              {drawing && <SlideSketch key={panel.stamp.id} owner={panel.key} marker={panel.marker}
                dark={page.theme==="dark-product"} strokes={strokes} busy={generating}
                onChange={ink=>{setStatus("");setStrokes(ink)}} onDone={()=>void layout()} onClose={dismiss}/>}
            </div>
            {shownPanel && !panel.open && !otherPage && !panel.historyAnchor &&
              turnControls.some(c => c.action.id === panel.stamp.id) &&
              turnControls.map(({intent,action,raw}) => {
                const {key,kind} = intent;
                if (!key || key === panel.key || intent.pageId !== page.id ||
                    !(isParameter(kind) || kind==="color" || kind==="font")) return null;
                const target = findOwner(deck,key).object;
                if (!target || controlRevision(target,kind)?.id !== action.id) return null;
                const value = slideValue(target);
                return <ObjectWidget key={action.id} paper={paper} target={target.id} fitPanel
                  kind={kind} open={false}
                  label={isParameter(kind) ? parameterName(kind)+" "+parameterLabel(kind,currentParameter(target,kind))
                    : kind==="color" ? colorLabel(value.color) : fontLabel(value.fontFamily)}
                  value={kind==="color" ? value.color : kind==="font" ? value.fontFamily : undefined}
                  onToggle={() => {
                    select(key);
                    showPanel(key,kind,raw,{stamp:action,open:true});
                  }}/>;
              })}
            {shownPanel && !drawing && (
              <ObjectWidget
                hidden={otherPage}
                fitPanel
                spot={panel.marker}
                pinAnchor={!!parameterKind && panel.open}
                historyAnchor={panel.historyAnchor}
                centered={!panel.historyAnchor && panel.kind === "scan"}
                triggerMode={panel.kind==="pictures" ? "none" : "chip"}
                width={panel.kind==="pictures" ? widgetWidths.photo : parameterKind ? widgetWidths[parameterKind] : panel.kind === "scan" ? 280 :
                  page.theme==="generated" && !panel.open && !panel.ownerKeys && !window.matchMedia("(any-pointer: fine)").matches ? 160 : undefined}
                paper={paper}
                target={panelObject.id}
                groupTargets={panel.group?.keys}
                key={panel.stamp.id}
                label={
                  parameterKind && parameterValue !== undefined ? parameterName(parameterKind) + " " + parameterLabel(parameterKind,parameterValue) :
                  panel.kind === "scan" ? "扫描手绘流程" : panel.kind === "color"
                    ? colorLabel(slideValue(panelObject).color)
                    : panel.kind === "font" ? fontLabel(slideValue(panelObject).fontFamily)
                    : panel.kind === "gallery" ? "图库" : panel.kind === "capture"
                      ? panelObject.component==="button" ? "录屏参考" : panelObject.role==="background" ? "截图参考" : "截取产品图"
                      : panel.kind === "file"
                        ? "参考本地文件"
                        : panel.kind === "sketch"
                          ? "布局草图"
                          : (slideValue(panelObject).text ?? "图标")
                }
                kind={
                  parameterKind ? parameterKind : panel.kind === "scan" ? "scanner" : panel.kind === "color"
                    ? "color"
                    : panel.kind === "font" ? "font"
                    : panel.kind === "gallery" ? "photo" : panel.kind === "capture"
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
                  const choice = queued.find(c => c.intent.key === panel.key && c.intent.kind === panel.kind);
                  if (!panel.open && choice) return openChoice(panel,choice);
                  if (panel.open) return closeParameter();
                  setPanel({ ...panel, open:true, versions:Object.fromEntries(page.objects.map(o=>[o.id,o.version])) });
                  setColor(slideValue(panelObject).color);
                  setFont(slideValue(panelObject).fontFamily ? [slideValue(panelObject).fontFamily!] : []);
                }}
                actions={panel.kind==="pictures" ? undefined : panel.ownerKeys && (panel.kind==="color" || panel.kind==="font") ? <>
                  <span className="ld-batch-scope" title={panelObject.type==="background"?"全部页面背景":undefined}>
                    {panelObject.type==="background" ? `${panel.ownerKeys.length} 页` : `全部 ${panel.ownerKeys.length} 页主标题`}
                  </span>
                  {panelObject.type!=="background" && chip(panel.key+"-alternate",panel.kind==="font" ? colorLabel(slideValue(panelObject).color) : fontLabel(slideValue(panelObject).fontFamily),
                    panel.kind==="font" ? "color":"font",panel.kind==="font" ? slideValue(panelObject).color : slideValue(panelObject).fontFamily,
                    false,()=>showPanel(panel.key,panel.kind==="font"?"color":"font",panel.prompt,{ownerKeys:panel.ownerKeys, sourceStep:panel.sourceStep ?? panel.stamp.id}))}
                </> : otherActions(panel,panelObject)}
              >
                {parameterKind && parameterValue !== undefined ? (
                  <SlideParameterWidget kind={parameterKind} value={parameterValue}
                    onChange={setParameterDraft} onDone={adoptParameter} onClose={closeParameter}/>
                ) : panel.kind === "color" ? (
                  <AuxiliaryPanel
                    title={(panel.ownerKeys ? (panelObject.type==="background"?"所有页背景":"所有页主标题") : panel.group?.label ?? panelObject.label) + "颜色"}
                    onClose={() => setPanel({ ...panel, waiting: false, open: false })}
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
                  <AuxiliaryPanel title={(panel.ownerKeys ? "所有页主标题" : panel.group?.label ?? panelObject.label)+"字体"}
                    onClose={()=>setPanel({...panel,waiting:false,open:false})}>
                    <FontWidget key={panel.key+String(panel.open)} owner={panel.key} language="zh-CN"
                      binding={{id:panel.key,kind:"font",origin:"manual",value:font}}
                      onEvent={e=>{
                        if(e.owner!==panel.key || e.id!==panel.key) return;
                        if(e.type==="change" && e.value) setFont(e.value);
                        if(e.type==="close") {
                          if(font[0]) adoptStyle({fontFamily:font[0]},"font");
                          else setPanel({...panel,waiting:false,open:false});
                        }
                      }}/>
                  </AuxiliaryPanel>
                ) : panel.kind === "scan" ? (
                  <FlowScanner onReading={setReadingMaterial} owner={panel.key} bounds={panelObject.entries[0].value.box} onClose={closeScan} onAdopt={value => {
                    if (!alive.current || panelRef.current !== panel || model.current.currentPageId !== page.id) return;
                    const saved = patch(panel.key, value, panel.prompt, "scan", panel.versions[panelObject.id], panel.stamp);
                    closeScan();
                    if (saved) message("assistant", value.flowNodes
                      ? `已在第 ${index + 1} 页生成 ${value.flowNodes.length} 步流程图。`
                      : `未能识别单行流程，已在第 ${index + 1} 页保留扫描图。`);
                    else if (findOwner(model.current, panel.key).object?.version !== panel.versions[panelObject.id])
                      setStatus("流程图已更改，请重新扫描。");
                  }} />
                ) : (panel.kind === "capture" || panel.kind==="gallery") && page.prototype?.platform==="mini" && (panelObject.role==="background" || panelObject.component==="button") ? (
                  <MiniReference gallery={panel.kind==="gallery"} canvas={paper.current} menuSample={page.objects.some(o=>o.id==="product" && slideValue(o).src==="./assets/xiaoyi-work/hotpot.svg")}
                    language={language} motion={panelObject.component==="button"} owner={panel.key}
                    onCancel={dismiss} onAdopt={delta=>{
                      if (!alive.current || panelRef.current!==panel || page.id!==model.current.currentPageId) return;
                      if (patch(panel.key,delta,panel.prompt,"reference",panel.versions[panelObject.id],panel.stamp)) {
                        dismiss();select(undefined);setStatus("");
                        message("assistant",delta.pulse?"已把录屏中的跳动节奏应用到按钮。":"已根据截图调整卡片和强调色。");
                      } else setStatus("本页未更改，请重新选择参考。");
                    }}/>
                ) : panel.kind === "capture" ? (
                  <ProductCapture
                    onReading={setReadingMaterial}
                    focusOnOpen={false}
                    currentProduct={slideValue(panelObject).src}
                    onError={setStatus}
                    onClose={() => {
                      dismiss();
                      message("assistant", "已取消截图，当前页面保持原样。");
                    }}
                    onAdopt={(subject) => {
                      if (!alive.current || panelRef.current !== panel || model.current.currentPageId !== page.id) return;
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
                          panel.versions[panelObject.id], panel.stamp,
                        )
                      )
                        message("assistant", "已替换本页产品图。");
                      else setStatus("对象已更新，请重新截图");
                      dismiss();
                    }}
                  />
                ) : panel.kind === "file" ? (
                  <SellingPointFile
                    onReading={setReadingMaterial}
                    prompt={panel.prompt}
                    targets={panel.targets as CaptionTarget[]}
                    includeDescriptions={panel.includeDescriptions}
                    close={() => {
                      dismiss();
                      message("assistant", "已取消选择参考资料。");
                    }}
                    status={setStatus}
                    adopted={(rows, name) => {
                      if (!alive.current || panelRef.current !== panel || model.current.currentPageId !== page.id) return;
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
                      mutate((d) => groupSlideChanges(d,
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
                        ), page.id, snapshot.stamp, "file", name, snapshot.targets,
                      ));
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
                ) : panel.kind === "pictures" ? (
                  <ColumnPictures index={columnIds.indexOf(panelObject.id)}
                    existing={columnIds.map(id=>slideValue(page.objects.find(o=>o.id===id)!).src)}
                    onDone={adoptPictures} onClose={dismiss}/>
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
                                "icon", undefined, adjustmentStamp(panel),
                              );
                              setPanel({ ...panel, waiting: false, open: false });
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
          {page.prototype?.platform!=="mini" && <nav className="ld-page-nav" aria-label="翻页">
            <button
              className="ld-button"
              aria-label="上一页"
              disabled={canvasIndex === 0}
              onClick={() => navigate(deck.pages[canvasIndex - 1].id)}
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              第 {canvasIndex + 1} 页 / 共 {deck.pages.length} 页
            </span>
            <button
              className="ld-button"
              aria-label="下一页"
              disabled={canvasIndex === deck.pages.length - 1}
              onClick={() => navigate(deck.pages[canvasIndex + 1].id)}
            >
              <ChevronRight size={18} />
            </button>
          </nav>}
        </div>
        <ModificationSteps deck={deck} pending={waiting} open={stepsOpen}
          toggle={() => {
            if (panel?.historyAnchor) dismiss();
            setStepsOpen(!stepsOpen);
            setPreviewKeys(undefined);
          }}
          onAnchorHidden={dismiss}
          preview={setPreviewKeys} locate={locate} adjust={adjust} reverse={reverse}
          active={panel?.open && panel.sourceStep ? {id: panel.sourceStep, kind:panel.kind} : undefined}/>
      </div>
      <footer className="ld-bottom">
        <div className="ld-status" role="status">
          {status || (understanding ? "正在理解…" : "")}
        </div>
        <div
          className="ld-composer"
          data-live={mode === "live" || undefined}
          onFocusCapture={() => {
            canvasIntent.current = false;
          }}
        >
          <div className="ld-input-row">
            {prefix && <strong className="ld-target-prefix">{prefix}</strong>}
            <div className="ld-entry">
              {mention && <SpokenText words={words} mention={mention} />}
              <textarea
                ref={input}
                aria-label={page.prototype?"原型修改要求":"PPT 修改要求"}
                placeholder={prefix ? "" : "说说你想怎么改…"}
                value={words}
                rows={1}
                onChange={(e) => typeDraft(e.target.value)}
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
            </div>
            <button
              className="ld-button ld-send ic-chip-surface"
              data-optical="ambiguous-recommendation"
              aria-label="发送修改要求"
              disabled={!words.trim() || mode !== "off"}
              onClick={submit}
            >
              <ComposerSurface><ArrowUp size={19} strokeWidth={2.3} aria-hidden="true" /></ComposerSurface>
            </button>
            <button
              className="ld-button ld-live ic-chip-surface"
              data-optical={mode === "off" ? "ambiguous-recommendation" : "expanded"}
              role="switch"
              aria-label={mode === "live" ? "关闭 Live" : "开启 Live"}
              aria-checked={mode === "live"}
              onClick={() => {
                if (mode === "off") start("live");
                else stopLive();
              }}
            >
              <ComposerSurface>
                <AudioLines size={21} strokeWidth={2.3} aria-hidden="true" />
                <span className="ld-live-label">
                  {mode === "push-to-talk" ? (phase === "stopping" ? "转写中" : "正在说话") : mode === "live" ? (phase === "starting" ? "Live · 连接中" : "Live · 收音中") : "Live"}
                </span>
              </ComposerSurface>
            </button>
          </div>
        </div>
      </footer>
    </section>
  );
}

function ComposerSurface({children}: {children: React.ReactNode}) {
  return (
    <span className="ic-optical-core">
      <span className="ic-optical-mist" aria-hidden="true" />
      <span className="ic-optical-well" aria-hidden="true" />
      <span className="ic-optical-fresnel" aria-hidden="true" />
      {children}
    </span>
  );
}

// The textarea remains the sole editable value. Restore native selection,
// caret and IME rendering whenever the user focuses it.
function SpokenText({words, mention}: {words: string; mention: string}) {
  const at = words.indexOf(mention);
  const line = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (line.current) line.current.scrollTop = line.current.scrollHeight;
  }, [words]);
  if (at < 0) return null;
  return (
    <div className="ld-spoken-text" aria-hidden="true" ref={line}>
      {words.slice(0,at)}<strong>{mention}</strong>{words.slice(at + mention.length)}
    </div>
  );
}
