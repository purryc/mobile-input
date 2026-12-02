import {useSketchEdit} from "./useSketchEdit";
import {SketchPlacement, strokeFrame} from "./SketchPlacement";
import {sceneState, sketchIntent,type SceneId,type SceneEdit,type Box,type Sketch} from "../../../../packages/core/poster-scene";
import {AuxiliaryPanel, SketchWidget, InlineChip} from "@mobile-input/controls";
import { PosterSteps, StepEditor } from "./PosterSteps";
import { displayValue, currentStepValue, hoverAction, swatch, posterSteps, stepLabel, type EditStep } from "./poster-steps";
import { useSpaceVoice } from "./useSpaceVoice";
import { PosterVoice, unfinishedInstruction, type PosterVoiceMode } from "./poster-voice";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Pencil, Trash2, FileImage, PanelRight, Mic, Square } from "lucide-react";
import {
  type RecognitionEngine,
  type SpeechPhase,
} from "../../../../packages/core/workbuddy-demo-speech";
import {
  editClauses,
  branchPosterHistory,
  featureTrack,
  featureRows,
  targetLabel,
  iconNames,
  replacementValue,
  type FeatureTarget,
  editTarget,
  posterTargets,
  featureReply,
  recordEdit,
  titleValue,
  type Poster,
  type PosterTarget,
  type PosterSubject,
} from "../../../../packages/core/workbuddy-poster";
import { PosterCanvas } from "./PosterCanvas";
import { ProductCapture } from "./ProductCapture";
import { featureIcons } from "./FeatureLayers";
import { usePointerDock } from "./usePointerDock";
import { usePosterSelection, type PosterSelection, type SelectionOwner } from "./usePosterSelection";
import { RefinementPanel } from "./RefinementPanel";
import {
  interpret,
  applyAdjustment,
  adjustmentForHistory,
  toggleAdjustment,
  type Refinement,
  type Property,
} from "../../../../packages/core/poster-adjustments";
import { posterColors } from "../../../../packages/core/poster-adjustments";
import { ObjectWidget } from "./ObjectWidget";
import "./poster.css";
import { useBackgroundGeneration } from "./useBackgroundGeneration";
import {
  isPrinted,
} from "../../../../packages/core/poster-print";
import { paletteDefinition } from "../../../../packages/core/poster-adjustments";

import { PosterConversation } from "./PosterConversation";
import { usePosterQuestions } from "./usePosterQuestions";
import { isPosterQuestion, writeTurn } from "./poster-conversation";
import {SellingPointFile} from './SellingPointFile';
import {sellingPointFileTargets, type CaptionTarget, type SourcedCaption} from '../../../../packages/core/poster-file-source';

type Props = { name: string; poster: Poster; change: (fn: (p: Poster) => Poster) => void };
type DraftOwner = SceneId | SelectionOwner;
const isSelection = (id?: DraftOwner): id is SelectionOwner => !!id?.startsWith("selection:");

type Browser = Window & {
  SpeechRecognition?: new () => RecognitionEngine;
  webkitSpeechRecognition?: new () => RecognitionEngine;
};

export function PosterEditor({ name, poster, change }: Props) {
  const [chat, setChat] = useState(false),
    [words, setDraftText] = useState("");
  const wordsRef = useRef("");
  function setWords(value: string) {
    wordsRef.current = value;
    setDraftText(value);
  }
  const [phase, setPhase] = useState<SpeechPhase>("idle"),
    [message, setMessage] = useState("");
  const [hover, setHover] = useState<PosterTarget>(),
    [hint, setHint] = useState<PosterTarget>();
  const [editing, setEditing] = useState(false),
    [productPrompt, setProductPrompt] = useState("");
  const [capture, setCapture] = useState(false),
    [focusCapture, setFocusCapture] = useState(false),
    [resolved, setResolved] = useState<PosterTarget>();
  const [choice, setChoice] = useState<{
    target: FeatureTarget;
    prompt: string;
    id: string;
  }>();
  const [sellingSource,setSellingSource] = useState<{id:string; prompt:string; targets:CaptionTarget[]; version:string; status:string}>();
  const sourceVersion = (p:Poster, targets:CaptionTarget[]) => JSON.stringify(targets.map(t=>[featureTrack(p,t),p.scene?.filter(e=>e.target===t)]));
  const [preview, setPreview] = useState<{
    session: Refinement;
    phase: "resolving" | "chip";
    label: string;
    color?: string;
  }>();
  const [tentative, setTentative] = useState<PosterTarget>();
  const [earlyCandidates, setEarlyCandidates] = useState<PosterTarget[]>([]);
  const [styleOpen, setStyleOpen] = useState(true),
    [iconOpen, setIconOpen] = useState(true);
  const steps = useMemo(() => posterSteps(poster), [poster]);
  const [stepId, setStepId] = useState<string>();
  const [stepHover, setStepHover] = useState<EditStep>();
  const review = stepHover ?? steps.find(step => step.id === stepId);
  const colorTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pendingColor = useRef<
    { session: Refinement; value?: string; committed: boolean } | undefined
  >(undefined);
  const [session, setSession] = useState<Refinement>();
  const [clarify, setClarify] = useState<{
    raw: string;
    targets: PosterTarget[];
  }>();
  const panel = useRef<HTMLDivElement>(null);
  const lastTarget = useRef<PosterTarget | undefined>(undefined);
  const lastProperty = useRef<Property | undefined>(undefined);
  const pointerTime = useRef(0);
  const model = useRef(poster);
  model.current = poster;
  const pointer = usePointerDock(false);
  const [selected, setSelected] = useState<SceneId>();
  const [utteranceTarget, setUtteranceTarget] = useState<SceneId>();
  const selectedRef = useRef<SceneId | undefined>(undefined);
  const [voiceMode, setVoiceMode] = useState<PosterVoiceMode>("off");
  const voiceModeRef = useRef<PosterVoiceMode>("off");
  const [objectStatus, setObjectStatus] = useState<{target: SceneId; text: string}>();
  const canvasPresent = useRef(false);
  const canvasVoiceIntent = useRef(false);
  const [hotExtra,setHotExtra]=useState<SceneId>();
  const [hoverEditor,setHoverEditor]=useState<EditStep>();
  const placedSketch=useRef(new Set<string>());
  const pointOnPoster=useRef<{x:number;y:number}|undefined>(undefined);
  const rememberedPoint=useRef<{x:number;y:number}|undefined>(undefined);
  const showResultFor=useRef<string|undefined>(undefined);
  const draftOwner = useRef<DraftOwner>(undefined);
  const drafts = useRef(new Map<DraftOwner | undefined, { text: string; point?: typeof rememberedPoint.current }>());
  const selections = useRef(new Map<SelectionOwner, PosterSelection>());
  const [selection, setSelection] = useState<PosterSelection>();
  const currentSelection = () => isSelection(draftOwner.current) ? selections.current.get(draftOwner.current) : undefined;
  const voicePhase = useRef<SpeechPhase>("idle");
  const scene=useMemo(()=>sceneState(poster),[poster.scene]);
  const sketch=useSketchEdit(pointer.paper,poster,commitScene);
  function commitScene(edit:SceneEdit){
    change(p=>{
      const base=edit.target.startsWith("extra-")?p:branchPosterHistory(p,edit.target as PosterTarget);
      return {...writeTurn(base,{id:edit.id,kind:"edit",status:"ready",prompt:edit.prompt,
        reply:edit.kind==="delete"?"已删除对象。":edit.kind==="layout"?"已根据草图重排布局。":"已按草图合成新增对象。"}),
        scene:[...(base.scene??[]).filter(e=>e.target!==edit.target||e.enabled),edit],log:[...p.log,edit.prompt]};
    });
    clearCanvasTools();setMessage("");setHover(undefined);setHotExtra(undefined);
  }
  function clearCanvasTools(){
    if(sellingSource)editReply(sellingSource.id,sellingSource.prompt,"已取消读取卖点文件，原文案保持不变。");
    setSellingSource(undefined);
    showResultFor.current=undefined;finishColor(true);setSession(undefined);setChoice(undefined);setProductPrompt("");setCapture(false);
    setHoverEditor(undefined);setStepId(undefined);setStepHover(undefined);setClarify(undefined);
  }
  function startSketch(mode:Sketch["mode"],prompt:string,prior?:Sketch,area?:Box){
    clearCanvasTools();pointer.park();setMessage("");
    const point=rememberedPoint.current??pointOnPoster.current??{x:480,y:470};
    rememberedPoint.current=undefined;
    if(prior)placedSketch.current.add(prior.objectId);
    sketch.begin(prior ? {...prior,prompt} : {mode,prompt,strokes:[],angle:0,objectId:mode==="layout"?"background":"extra-"+crypto.randomUUID() as SceneId,
      box:mode==="layout"?{x:10,y:12,width:700,height:936}:area??{x:Math.min(500,Math.max(0,point.x-110)),y:Math.min(700,Math.max(0,point.y-130)),width:220,height:260}});
  }
  function deleteObject(target:SceneId){
    if(target==="background"||scene.hidden.has(target))return;
    if(target==="title"){epoch.current++;clearTimeout(timer.current);setEditing(false);}
    sketch.close();
    commitScene({id:crypto.randomUUID(),target,prompt:"删除"+(target.startsWith("extra-")?"新增对象":targetLabel(target as PosterTarget)),at:Date.now(),enabled:true,kind:"delete"});
  }
  function sceneAction(step:EditStep,action:"open"|"undo"|"redo"){
    const edit=step.scene;if(!edit)return;
    if(action==="open"&&edit.kind!=="delete"){startSketch(edit.sketch.mode,edit.prompt,edit.sketch);return;}
    if(action==="open"){setMessage(edit.enabled?"此对象已删除，可通过本行撤销恢复。":"此对象已恢复。");return;}
    clearCanvasTools();sketch.close();
    change(p=>({...writeTurn(p,{id:crypto.randomUUID(),kind:"edit",status:"ready",prompt:(action==="undo"?"撤销":"重做")+stepLabel(step),
      reply:action==="undo"?"已撤销这一步。":"已重做这一步。"}),scene:p.scene?.map(e=>e.id===edit.id?{...e,enabled:action==="redo"}:e)}));
  }
  const dockTarget = () => pointer.positionRef.current?.target ?? pointed.current;
  const asPosterTarget = (id?: DraftOwner) => isSelection(id) || id?.startsWith("extra-") ? undefined : id as PosterTarget | undefined;
  const scopedTarget = () => asPosterTarget(draftOwner.current);
  const recentPoint = () =>
    Date.now() - pointerTime.current < 2800 ? asPosterTarget(dockTarget()) : undefined;
  const composing = pointer.composing;
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined),
    linger = useRef<ReturnType<typeof setTimeout>>(undefined);
  const epoch = useRef(0),
    speech = useRef<PosterVoice | null>(null);
  const pointed = useRef<PosterTarget | undefined>(undefined),
    bound = useRef<PosterTarget | undefined>(undefined);
  const carry = useRef(""),
    incomplete = useRef<PosterTarget | undefined>(undefined);
  const handler = useRef<(text: string, voice: boolean) => void>(() => {});
  const voiceDraftOwner = useRef<DraftOwner>(undefined);
  const recordingTarget = useRef<PosterTarget | undefined>(undefined);
  const glowTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function activateDraft(owner?: DraftOwner, point?: typeof rememberedPoint.current) {
    if (voicePhase.current !== "idle" || owner === draftOwner.current) return;
    drafts.current.set(draftOwner.current, {text: wordsRef.current, point: rememberedPoint.current});
    const saved = drafts.current.get(owner);
    draftOwner.current = owner;
    setSelection(isSelection(owner) ? selections.current.get(owner) : undefined);
    rememberedPoint.current = saved?.point ?? point;
    bound.current = scopedTarget();
    incomplete.current = undefined;
    setTentative(undefined);
    setEarlyCandidates([]);
    setWords(saved?.text ?? "");
  }

  function selectTarget(owner?: DraftOwner) {
    if (owner !== draftOwner.current) {
      clearCanvasTools();
      sketch.close();
      if (voicePhase.current === "idle") activateDraft(owner, pointOnPoster.current);
      else {
        draftOwner.current = owner;
        setSelection(isSelection(owner) ? selections.current.get(owner) : undefined);
      }
      setObjectStatus(undefined);
    }
    selectedRef.current = isSelection(owner) ? undefined : owner;
    setSelected(selectedRef.current);
    lastTarget.current = asPosterTarget(owner);
  }
  function openPointedDraft(owner = dockTarget()) {
    selectTarget(owner);
    pointer.park();
    // Leave focus on the canvas so Space remains an intentional voice gesture.
    pointer.paper.current?.focus({preventScroll:true});
  }

  const marquee = usePosterSelection(pointer.paper,
    () => !sketch.draft && !composing.current && voicePhase.current === "idle",
    () => {
      clearCanvasTools();
      pointer.park();
      activateDraft();
      setHover(undefined);
      setHotExtra(undefined);
    },
    (next, point) => {
      if (next.targets.length === 1) {
        openPointedDraft(next.targets[0]);
        return;
      }
      selections.current.set(next.id, next);
      activateDraft(next.id, {x:next.box.x + next.box.width / 2, y:next.box.y + next.box.height / 2});
      pointer.park();
      pointer.paper.current?.focus({preventScroll:true});
    }
  );
  const active =
    review?.target ??
    tentative ??
    preview?.session.target ??
    resolved ??
    scopedTarget() ??
    hover ??
    (styleOpen ? session?.target : undefined) ??
    (capture ? "product" : undefined) ??
    (iconOpen ? choice?.target : undefined) ??
    asPosterTarget(pointer.position?.target) ??
    (incomplete.current ? hint : undefined);
  const questions = usePosterQuestions(poster, change);
  const voiceTargetHandlers = useRef({
    target: (): SceneId | undefined => undefined,
    bind: (_target?: string) => {},
  });
  voiceTargetHandlers.current = {
    target: () => canvasPresent.current ? hotExtra ?? pointed.current ?? selectedRef.current : selectedRef.current,
    bind: target => {
      const owner = target as SceneId | undefined;
      selectTarget(owner);
      setUtteranceTarget(owner);
      voiceDraftOwner.current = owner;
    },
  };
  const productTurn = useRef("");
  const editReply = (id: string, prompt: string, reply: string, status: "pending" | "failed" | "ready" = "ready") =>
    change(p => writeTurn(p, {id, prompt, reply, kind:"edit", status}));

  useEffect(() => {
    const browser = window as Browser;
    const dictation = new PosterVoice(
      () => {
        const Engine = browser.SpeechRecognition || browser.webkitSpeechRecognition;
        if (!Engine) throw Error("unavailable");
        return new Engine();
      },
      {
        mode: next => { voiceModeRef.current = next; setVoiceMode(next); },
        phase: next => { voicePhase.current = next; setPhase(next); },
        error: setMessage,
        text: text => {
          if (!text.trim()) setUtteranceTarget(undefined);
          if (voiceModeRef.current !== "off") { setWords(text); return; }
          const owner = voiceDraftOwner.current;
          const saved = drafts.current.get(owner);
          const retained = [saved?.text, text].filter(Boolean).join(" ");
          drafts.current.set(owner, {...saved, text:retained});
          setWords(owner === draftOwner.current ? retained : drafts.current.get(draftOwner.current)?.text ?? "");
        },
        target: () => voiceTargetHandlers.current.target(),
        bind: target => voiceTargetHandlers.current.bind(target),
        preview: (text, target) => {
          if (text.trim()) voiceDraftOwner.current = target as DraftOwner;
          recordingTarget.current = asPosterTarget(target as DraftOwner);
          const resolved = previewInput(editClauses(text).at(-1) || "");
          if (text.trim()) setUtteranceTarget(resolved ?? target as SceneId | undefined);
          if (resolved) {
            setHint(resolved);
            setObjectStatus({target:resolved,text:unfinishedInstruction(text) ? "等待补充" : "等待执行"});
          }
        },
        commit: (text, target) => {
          recordingTarget.current = asPosterTarget(target as DraftOwner);
          bound.current = recordingTarget.current;
          const selectedNow = selectedRef.current;
          const preserveSelection = target !== undefined && target !== selectedNow;
          handler.current(text, true);
          // A completed utterance still edits its original object; a later click owns presentation.
          if (preserveSelection) {
            clearCanvasTools();
            draftOwner.current = selectedNow;
            selectedRef.current = selectedNow;
            setSelected(selectedNow);
            lastTarget.current = asPosterTarget(selectedNow);
            setResolved(undefined);
          }
          recordingTarget.current = undefined;
          bound.current = undefined;
        },
      },
    );
    speech.current = dictation;
    const hide = () => { if (document.hidden && voicePhase.current !== "idle") dictation.cancel(); };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      dictation.cancel();
      colorTimers.current.forEach(clearTimeout);
      pendingColor.current = undefined;
      clearTimeout(glowTimer.current);
      epoch.current++;
      clearTimeout(timer.current);

      clearTimeout(linger.current);
    };
  }, []);
  useEffect(()=>{
    if(!showResultFor.current)return;
    const step=[...steps].reverse().find(s=>s.applied && s.prompt===showResultFor.current && !s.scene);
    if(step){showResultFor.current=undefined;if(step.property!=="text" && selectedRef.current===step.target)setHoverEditor(step);}
  },[steps]);
  function enter(target: PosterTarget) {
    clearTimeout(linger.current);
    setHotExtra(undefined);
    pointed.current = target;
    setHover(target);
  }
  function leave() {
    pointed.current = undefined;
    clearTimeout(linger.current);
    linger.current = setTimeout(() => {
      const focus = document.activeElement;
      const owner =
        focus && pointer.paper.current?.contains(focus)
          ? (focus.closest<SVGElement>("[data-target]")?.dataset.target ??
            focus.closest<HTMLElement>("[data-owner]")?.dataset.owner)
          : undefined;
      setHotExtra(undefined);setHover(owner as PosterTarget | undefined);
    }, 230);
  }
  function saveFeature(target: FeatureTarget, value: string, raw: string, id: string) {
    change((p) => ({
      ...writeTurn(branchPosterHistory(p,target), {id, prompt:raw, reply:targetLabel(target)+"已改为「"+value+"」。", kind:"edit", status:"ready"}),
      log: [...p.log, raw],
      features: {
        ...p.features,
        [target]: recordEdit(featureTrack(p, target), value, raw),
      },
    }));
    incomplete.current = undefined;
    setChoice(undefined);
    setIconOpen(false);
    setObjectStatus(undefined);
    setMessage("");
    setHint(target);
  }
  const background = useBackgroundGeneration(
    ({ session, color, value }, image) => {
      change((p) => {
        const next = applyAdjustment(writeTurn(p, { id:session.id, prompt:session.prompt, reply:"新背景已采用。", kind:"edit", status:"ready" }), session, value || color, image);
        model.current = next;
        return next;
      });
    },
  );
  function generatePaper(s: Refinement, value: string) {
    const color =
      s.property === "palette"
        ? paletteDefinition.options.find((o) => o.id === value)?.swatches?.[2]
        : value;
    if (color) {
      if (background.job && background.job.session.id !== s.id) stopBackground();
      editReply(s.id,s.prompt,"正在生成新背景。","pending");
      void background.generate({
        session: s,
        color,
        value,
      });
    }
  }
  function stopBackground() {
    const active = background.job;
    if (active && !active.error) editReply(active.session.id, active.session.prompt, "已停止生成，保留原背景。");
    background.stop();
  }
  function apply(s: Refinement, v: number | string) {
    if (String(v).toLowerCase() === currentStepValue(model.current,s).toLowerCase() && s.property !== "text") return;
    if (s.target === "background" && typeof v === "string") {
      generatePaper(s, v);
      return;
    }
    change((p) => {
      const next = applyAdjustment(writeTurn(p,{id:s.id, prompt:s.prompt, reply:targetLabel(s.target)+"已更新。", kind:"edit", status:"ready"}), s, v);
      model.current = next;
      return next;
    });
  }
  function finishColor(commit: boolean) {
    colorTimers.current.forEach(clearTimeout);
    colorTimers.current = [];
    const pending = pendingColor.current;
    if (commit && pending && !pending.committed && pending.value)
      apply(pending.session, pending.value);
    pendingColor.current = undefined;
    setPreview(undefined);
  }
  function previewInput(clause: string) {
    if (isPosterQuestion(clause)) {
      setTentative(undefined);
      setEarlyCandidates([]);
      return;
    }
    const deictic = /这个|这里|这台|这行|这枚|\bthis\b|\bhere\b/i.test(clause);
    const point = recordingTarget.current ?? bound.current ?? scopedTarget();
    const target = clause
      ? editTarget(clause, point, model.current)
      : undefined;
    setTentative(target);
    setEarlyCandidates(target ? [] : posterTargets(clause, model.current));
    const pending = pendingColor.current;
    if (pending && !pending.committed && voicePhase.current !== "idle" && clause) {
      const revision = interpret(
        model.current,
        clause,
        point,
        bound.current ?? scopedTarget() ?? pending.session.target,
      );
      if (
        revision.kind === "style" &&
        revision.property === "color" &&
        revision.value !== undefined &&
        (revision.target === pending.session.target
          ? revision.value !== pending.value
          : /不对|改口|我是说|我指的是/.test(clause))
      )
        finishColor(false);
    }
    return target;
  }
  function resolveColor(session: Refinement, value?: string) {
    const label = value
      ? (Object.keys(posterColors).find((k) => posterColors[k] === value) ??
        value)
      : "选择颜色";
    setStyleOpen(value === undefined);
    const resolved = { session, label, color: value };
    const pending = { session, value, committed: false };
    pendingColor.current = pending;
    setPreview({ ...resolved, phase: "resolving" });
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const after = (ms: number, fn: () => void) =>
      setTimeout(() => {
        if (pendingColor.current === pending) fn();
      }, ms);
    colorTimers.current = [
      after(reduced ? 0 : 100, () =>
        setPreview({ ...resolved, phase: "chip" }),
      ),
      after(reduced ? 0 : 190, () => {
        if (value) apply(session, value);
        pending.committed = true;
      }),
      after(reduced ? 0 : 460, () => {
        setPreview(undefined);
        setSession(session);
        pendingColor.current = undefined;
      }),
    ];
  }
  function applySelection(group: PosterSelection, raw: string, turnId: string) {
    const targets = group.targets.filter(target => !scene.hidden.has(target));
    const note = (reply: string) => {
      editReply(turnId, raw, reply);
      setMessage(reply);
    };
    if (!targets.length) {
      note("这块区域还没有对象。可以说「在这里添加一个图案，我来画一下」。");
      return;
    }
    const command = raw.replace(/[「『“"][^」』”"]*[」』”"]/gu, "");
    if (/(?:不要|不用|无需|别改)|keep .*unchanged/i.test(command)) {
      note("已保留选区原样。");
      return;
    }
    if (/(?:删除|去掉|删掉|移除|^remove |^delete )/i.test(command) && command === raw) {
      if (targets.includes("title")) {
        epoch.current++;
        clearTimeout(timer.current);
        setEditing(false);
      }
      finishColor(true);
      const at = Date.now();
      const edits = targets.map((target, index): SceneEdit => ({
        id: crypto.randomUUID(), target, kind: "delete", prompt: raw, at: at + index, enabled: true,
      }));
      change(p => {
        let next = p;
        for (const edit of edits) {
          if (!edit.target.startsWith("extra-")) next = branchPosterHistory(next, edit.target as PosterTarget);
          next = {...next, scene:[...(next.scene ?? []).filter(item => item.target !== edit.target || item.enabled), edit]};
        }
        return {...writeTurn(next, {id:turnId, kind:"edit", status:"ready", prompt:raw, reply:`已删除 ${edits.length} 个对象。`}), log:[...next.log, raw]};
      });
      pointer.park();
      setMessage(`已删除 ${edits.length} 个对象。`);
      return;
    }
    const edits = targets.flatMap(target => {
      const object = asPosterTarget(target);
      if (!object) return [];
      const plan = interpret(model.current, raw, object, object, object);
      if (plan.kind !== "style" || !["color", "font", "size"].includes(plan.property) || plan.value === undefined) return [];
      const { property, value } = plan;
      if (String(value).toLowerCase() === currentStepValue(model.current, {target:object, property}).toLowerCase()) return [];
      return [{ session: {id:crypto.randomUUID(), target:object, property, prompt:raw}, value }];
    });
    if (!edits.length) {
      note("批量修改可以指定颜色、字体或字号，也可以删除所选对象。");
      return;
    }
    finishColor(true);
    const reply = `已更新 ${edits.length} 个对象。`;
    change(p => {
      const updated = edits.reduce((next, {session, value}) => applyAdjustment(next, session, value), p);
      return writeTurn(updated, {id:turnId, kind:"edit", status:"ready", prompt:raw, reply});
    });
    setMessage(reply);
  }

  function commitText(text: string, voice: boolean, forced?: PosterTarget) {
    setStepId(undefined);
    setStepHover(undefined);
    setTentative(undefined);
    setEarlyCandidates([]);
    let carriedTarget = voice && carry.current ? incomplete.current : undefined;
    let openedSketch = false;
    const joined = voice ? carry.current + text : text;
    carry.current = "";
    const fileTargets = sellingPointFileTargets(joined, model.current, forced ?? (voice ? recordingTarget.current : undefined) ?? bound.current ?? scopedTarget());
    if(fileTargets.length && !isPosterQuestion(joined)) {
      clearCanvasTools();sketch.close();selectTarget(fileTargets[0]);
      const id=crypto.randomUUID();
      setSellingSource({id,prompt:joined,targets:fileTargets,version:sourceVersion(model.current,fileTargets),status:"等待选择文件"});
      editReply(id,joined,"请选择卖点文件，完成选择后将依据材料更新文案。");
      setHint(fileTargets[0]);setMessage("");return;
    }
    if(sellingSource)clearCanvasTools();
    // Questions can quote edit commands. Route the complete question before the edit parser splits it.
    const sentences = joined.match(/(?:「[^」]*」|『[^』]*』|“[^”]*”|"[^"]*"|[^。！？!?])+[。！？!?]*/gu) ?? [];
    const clauses = sentences.flatMap(sentence => isPosterQuestion(sentence) ? [sentence.trim()] : editClauses(sentence));
    for (const raw of clauses) {
      showResultFor.current=undefined;
      const turnId = crypto.randomUUID();
      const replyInChat = (reply: string) => {
        editReply(turnId, raw, reply);
        setMessage(reply);
      };
      if (isPosterQuestion(raw)) {
        setChat(true);
        void questions.ask(turnId, raw);
        bound.current = undefined;
        continue;
      }
      const group = currentSelection();
      const point = (voice ? recordingTarget.current : undefined) ?? bound.current ?? scopedTarget();
      const named = group ? posterTargets(raw, model.current) : [];
      const batch = group && !forced && named.length !== 1;
      const sketchMode=sketchIntent(raw);
      if (sketchMode) {
        openedSketch = true;
        startSketch(sketchMode, raw, undefined, sketchMode === "add" && batch ? group.box : undefined);
        continue;
      }
      if (/^(?:我来|我想|我会|让我)?画一[下张]|^I.ll sketch/i.test(raw) && (openedSketch || sketch.draft)) continue;
      if (batch) {
        applySelection(group, raw, turnId);
        continue;
      }
      const owner = draftOwner.current;
      const extra = owner?.startsWith("extra-") ? owner as SceneId : !owner && voice ? hotExtra : undefined;
      if(/(?:删除|去掉|删掉|移除|^remove |^delete )/i.test(raw) && !/[「『“"]/.test(raw) && !/(不|不要|无需).{0,3}(删除|去掉|删掉|移除)/.test(raw)){
        const target=editTarget(raw,undefined,model.current)??extra??point;
        if(target && target!=="background")deleteObject(target);else replyInChat("请指向要删除的对象。");
        continue;
      }
      if(extra && !editTarget(raw,undefined,model.current)){
        const previous=scene.extras.get(extra);
        if(previous){startSketch("add",raw,previous.sketch);continue;}
      }
      const fallback =
        (voice ? recordingTarget.current : undefined) ?? bound.current ?? scopedTarget() ?? carriedTarget ?? incomplete.current ?? lastTarget.current;
      // A spoken row number can resolve a pending feature choice in the same input.
      const row =
        clarify && !forced && featureReply(raw, clarify.targets, model.current);
      if (row && clarify) {
        commitText(clarify.raw, voice, row);
        continue;
      }
      const plan = interpret(
        model.current,
        raw,
        point,
        fallback,
        forced,
        lastProperty.current,
      );
      carriedTarget = undefined;
      bound.current = undefined;
      if (!forced && /^(?:我觉得|似乎|好像|也许|或许|有点|是不是)/.test(raw) && !/(?:请|帮我|直接)(?:把|改|换|调)/.test(raw)) {
        const reply = "想听调整建议，还是直接修改？可以问我怎么改，或说出目标和改法。";
        replyInChat(reply);
        setChat(true);
        continue;
      }
      if (pendingColor.current && plan.kind !== "pick") {
        const supersedes =
          plan.kind === "style" &&
          plan.property === "color" &&
          (plan.target === pendingColor.current.session.target ||
            /不对|改口|我是说|我指的是/.test(raw));
        finishColor(!supersedes);
      }
      if (plan.kind === "pick") {
        const options = panel.current?.querySelectorAll<HTMLButtonElement>(
          ".ic-agent-color-presets button, .ic-demo-control-option",
        );
        const item = options?.[plan.index];
        if (item) {
          const hex = item.getAttribute("aria-label")?.match(/#[0-9a-f]{6}$/i)?.[0];
          if (hex && session?.property === "color") {
            apply(session,hex);
            setStyleOpen(false);
          } else item.click();
        }
        else replyInChat("当前没有这个选项。");
        continue;
      }
      if (plan.kind === "message") {
        replyInChat(plan.message);
        continue;
      }
      sketch.close();setHoverEditor(undefined);setProductPrompt("");
      setSession(undefined);
      setClarify(undefined);
      setChoice(undefined);
      setCapture(false);
      clearTimeout(glowTimer.current);
      setResolved(undefined);
      if (plan.kind === "choose") {
        setHint(undefined);
        editReply(turnId, raw, "要修改哪一处？");
        setClarify({ raw, targets: plan.targets });
        setMessage("");
        continue;
      }
      const target = plan.target;
      if(target && scene.hidden.has(target) && plan.kind!=="history"){
        replyInChat("这个对象已删除，可以先从修改步骤撤销删除。");
        continue;
      }
      if (target) {
        if (target !== selectedRef.current) {
          draftOwner.current = target;
          setSelection(undefined);
          selectedRef.current = target;
          setSelected(target);
        }
        setObjectStatus(undefined);
        if (target !== lastTarget.current) lastProperty.current = undefined;
        lastTarget.current = target;
        setHint(target);
      }
      if (target && plan.kind !== "history") {
        setResolved(target);
        glowTimer.current = setTimeout(() => setResolved(undefined), 900);
      }
      if (plan.kind === "product") {
        const followup = /^(?:我(?:来|会|要)?|再)?截/.test(raw);
        productTurn.current = turnId;
        editReply(turnId, raw, "请截取要替换的产品图，检查主体后点击采用。");
        setProductPrompt((prev) => (prev && followup ? prev + raw : raw));
        setFocusCapture(false);
        setCapture(true);
        setObjectStatus({target:"product", text:"等待截图"});
        incomplete.current = "product";
        lastProperty.current = undefined;
        setMessage("");
        continue;
      }
      if (plan.kind === "history") {
        moveHistory(plan.target, plan.redo, plan.paletteOnly, plan.colorOnly, raw);
        continue;
      }
      if (plan.kind === "style") {
        if (plan.target === "background" && plan.value !== undefined)
          stopBackground();
        lastProperty.current = plan.property;
        const next = {
          id: turnId,
          target: plan.target,
          property: plan.property,
          prompt: raw,
        };
        if (plan.value === undefined) editReply(turnId, raw, "请在"+targetLabel(plan.target)+"旁选择所需参数。");
        if(plan.property==="text" && typeof plan.value==="string"){showResultFor.current=raw;apply(next,plan.value);continue;}
        if (plan.property === "color" || plan.property === "fill" || plan.property === "stroke")
          resolveColor(
            next,
            typeof plan.value === "string" ? plan.value : undefined,
          );
        else {
          if (plan.value !== undefined) apply(next, plan.value);
          setSession(next);
          setStyleOpen(true);
        }
        incomplete.current = undefined;
        setMessage("");
        continue;
      }
      lastProperty.current = undefined;
      if (isPrinted(target) || target === "subtitle" || target === "background")
        continue;
      if (!target) {
        replyInChat("请指向要改的对象，或说出它的名称。");
        continue;
      }
      const value =
        (/写成|写为|改成|改为|换成|换为|设为|标题用|标题叫|标题写/.test(raw)
          ? replacementValue(raw) || titleValue(raw)
          : "") ||
        (incomplete.current === "title" && !/标题|这里|改一下/.test(raw)
          ? raw.replace(/[。！]$/, "")
          : "");
      if (/(?:不要|不用|无需)(?:再)?(?:改|换)/.test(raw)) {
        setHint(undefined);
        continue;
      }
      if (target !== "title" && target !== "product") {
        const proposed =
          replacementValue(raw) ||
          (incomplete.current === target && !/改|换|这行|这个/.test(raw)
            ? raw.replace(/[。！]$/, "")
            : "");
        if (target.startsWith("caption")) {
          if (proposed){showResultFor.current=raw;saveFeature(target, proposed, raw, turnId);}
          else {
            incomplete.current = target;
            if (voice && /改成|改为|换成/.test(raw)) carry.current = raw;
            setHint(target);
            setObjectStatus({target, text:"等待补充"});
            editReply(turnId,raw,"这行卖点要改成什么？");
          }
        } else {
          const name = iconNames.find(
            (name) =>
              name ===
              proposed
                .replace(/^(?:一个|一枚)/, "")
                .replace(/(?:的)?图标$/, ""),
          );
          if (name){showResultFor.current=raw;saveFeature(target, name, raw, turnId);}
          else {
            setIconOpen(true);
            editReply(turnId, raw, "请选择要使用的图标。");
            setChoice({ target, prompt: raw, id:turnId });
            setHint(target);
            setMessage("");
          }
        }
      } else if (target === "title" && value) {
        showResultFor.current=raw;
        clearTimeout(timer.current);

        const version = ++epoch.current;
        setEditing(false);
        setMessage("");
        setHint("title");
        incomplete.current = undefined;
        setEditing(true);
        timer.current = setTimeout(
          () => {
            if (version !== epoch.current) return;
            timer.current = undefined;
            change((p) => ({
              ...writeTurn(branchPosterHistory(p,"title"), {id:turnId, prompt:raw, reply:"主标题已改为「"+value+"」。", kind:"edit", status:"ready"}),
              title: recordEdit(p.title, value, raw),
              log: [...p.log, raw],
            }));
            setEditing(false);
            if (incomplete.current === "title") incomplete.current = undefined;
            setHint((h) => (h === "title" ? undefined : h));
          },
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? 0
            : 1500,
        );
      } else {
        incomplete.current = target;
        setHint(target);
        if (voice && /标题.*(?:改成|改为|换成|[「『“])/.test(raw))
          carry.current = raw;
        setObjectStatus({target, text:"等待补充"});
        editReply(turnId,raw,target === "title" ? "想把标题改成什么？" : "想怎样修改这台电脑？");
      }
      bound.current = undefined;
    }
  }
  function adoptSellingPoints(rows:SourcedCaption[],name:string) {
    const request=sellingSource;
    if(!request)return;
    if(!Array.isArray(rows) || rows.length!==request.targets.length || new Set(rows.map(r=>r.target)).size!==request.targets.length || rows.some(r=>!request.targets.includes(r.target) || !r.text || !r.evidence)) {
      setMessage("未能核对卖点内容，请重新选择文件。");return;
    }
    change(p=>{
      if(sourceVersion(p,request.targets)!==request.version)
        return writeTurn(p,{id:request.id,prompt:request.prompt,reply:"卖点已被其他操作更新，本次文件结果未覆盖当前文案。请重新选择文件。",kind:"edit",status:"failed"});
      let next=p;
      for(const row of rows) {
        const prompt=request.prompt+"（参考文件："+name+"；原文："+row.evidence+"）";
        next=branchPosterHistory(next,row.target);
        next={...next,features:{...next.features,[row.target]:recordEdit(featureTrack(next,row.target),row.text,prompt)},log:[...next.log,prompt]};
      }
      return writeTurn(next,{id:request.id,prompt:request.prompt,reply:"已根据「"+name+"」更新卖点：\n"+rows.map(r=>targetLabel(r.target)+"："+r.text+"\n依据："+r.evidence).join("\n"),kind:"edit",status:"ready"});
    });
    setSellingSource(undefined);setObjectStatus(undefined);setMessage("");
  }
  handler.current = commitText;
  function draftChanged(value: string) {
    previewInput(editClauses(value).at(-1) ?? "");
  }
  function contentTrack(p: Poster, target: PosterTarget) {
    if (isPrinted(target) || target === "subtitle" || target === "background")
      return undefined;
    return target === "title" || target === "product"
      ? p[target]
      : featureTrack(p, target);
  }
  function historyEntry(
    p: Poster,
    target: PosterTarget,
    redo: boolean,
    paletteOnly = false,
    colorOnly = false,
  ) {
    const track = contentTrack(p, target);
    const other =
      !paletteOnly && track && (redo || track.index > 0)
        ? track.entries[track.index + (redo ? 1 : 0)]
        : undefined;
    const adjustment = adjustmentForHistory(
      p,
      target,
      redo,
      paletteOnly,
      colorOnly,
    );
    if (
      adjustment &&
      (!other || (redo ? adjustment.at <= other.at : adjustment.at >= other.at))
    )
      return { id: adjustment.id, prompt: adjustment.prompt };
    return other ? { id: undefined, prompt: other.prompt } : undefined;
  }
  function moveHistory(
    target: PosterTarget,
    redo: boolean,
    paletteOnly = false,
    colorOnly = false,
    prompt = (redo ? "重做" : "撤销") + targetLabel(target),
  ) {
    const candidates=posterSteps(model.current).filter(s=>(s.scene?.target??s.target)===target && s.applied!==redo);
    const latest=redo?candidates[0]:candidates.at(-1);
    if(latest?.scene && !colorOnly && !paletteOnly){sceneAction(latest,redo?"redo":"undo");return;}
    const result = {id:crypto.randomUUID(), prompt, reply:"已"+(redo ? "重做" : "撤销")+targetLabel(target)+"修改。", kind:"edit", status:"ready"} as const;
    if (target === "background") stopBackground();
    setSession(undefined);
    setMessage("");
    const entry = historyEntry(
      model.current,
      target,
      redo,
      paletteOnly,
      colorOnly,
    );
    if (!entry) {
      editReply(result.id, prompt, "当前没有可"+(redo ? "重做" : "撤销")+"的修改。");
      setMessage("没有可" + (redo ? "重做" : "撤销") + "的修改。");
      return;
    }
    if (entry.id) {
      const id = entry.id;
      change((p) => {
        const next = toggleAdjustment(writeTurn(p,result), id, redo);
        model.current = next;
        return next;
      });
      return;
    }
    if (isPrinted(target) || target === "subtitle" || target === "background")
      return;
    if (target === "title") {
      ++epoch.current;
      clearTimeout(timer.current);
      setEditing(false);
    } else if (target === "product") {
      setProductPrompt("");
      setCapture(false);
    }
    change((p) => {
      const feature = target !== "title" && target !== "product";
      const track = feature ? featureTrack(p, target) : p[target];
      const index = track.index + (redo ? 1 : -1);
      if (index < 0 || index >= track.entries.length) return p;
      return {
        ...writeTurn(p,result),
        ...(feature
          ? { features: { ...p.features, [target]: { ...track, index } } }
          : { [target]: { ...track, index } }),
        log: [
          ...p.log,
          (redo ? "重做" : "撤销") + targetLabel(target) + "修改",
        ],
      };
    });
  }
  function adopt(value: PosterSubject, raw = productPrompt, id = productTurn.current) {
    change((p) => ({
      ...writeTurn(branchPosterHistory(p,"product"), {id, prompt:raw, reply:"已采用新主体并替换产品图。", kind:"edit", status:"ready"}),
      product: recordEdit(p.product, value, raw),
      log: [...p.log, raw],
    }));
    showResultFor.current=raw;
    setObjectStatus(undefined);
    setCapture(false);
    setProductPrompt("");
    setHint(undefined);
    setHover(undefined);
  }
  function openStep(id?: string) {
    const step = steps.find(item => item.id === id);
    if (step?.property === "text") {
      clearCanvasTools();
      selectTarget(step.target);
      input.current?.focus({preventScroll:true});
      return;
    }
    setStepId(id);
    if (!id) return;
    showResultFor.current=undefined;sketch.close();setHoverEditor(undefined);setProductPrompt("");
    setStepHover(undefined);
    finishColor(true);
    setSession(undefined);
    setChoice(undefined);
    setClarify(undefined);
    setCapture(false);
    pointer.park();
  }
  function commitStep(step: EditStep, value: string | PosterSubject) {
    const id = crypto.randomUUID();
    const prompt = "调整" + stepLabel(step) + (typeof value === "string" ? "为「" + value + "」" : "");
    if (typeof value !== "string") { adopt(value, prompt, id); return; }
    if (currentStepValue(model.current,step) === value) return;
    if (step.property === "product") return;
    if (step.target === "title" && step.property === "text") {
      ++epoch.current;
      clearTimeout(timer.current);
      setEditing(false);
      change(p => ({ ...writeTurn(branchPosterHistory(p,"title"), {id, prompt, reply:"主标题已更新。",kind:"edit",status:"ready"}),
        title:recordEdit(p.title,value,prompt), log:[...p.log,prompt] }));
    } else if (step.property === "icon" || (step.property === "text" && step.target.startsWith("caption"))) {
      saveFeature(step.target as FeatureTarget,value,prompt,id);
    } else {
      apply({id, prompt, target:step.target,property:step.property},step.property === "size" ? Number(value) : value);
    }
  }
  function beginVoice(mode: "live" | "push-to-talk") {
    if (composing.current || voicePhase.current !== "idle") return;
    if (mode === "push-to-talk") {
      selectTarget(hotExtra ?? pointed.current ?? selectedRef.current);
      pointer.paper.current?.focus({preventScroll:true});
    }
    drafts.current.set(draftOwner.current, {text:wordsRef.current, point:rememberedPoint.current});
    voiceDraftOwner.current = draftOwner.current;
    carry.current = "";
    setMessage("");
    speech.current?.start(mode, selectedRef.current);
  }
  function toggle() {
    if (voiceModeRef.current !== "off") { speech.current?.cancel(); return; }
    beginVoice("live");
  }
  useSpaceVoice(() => beginVoice("push-to-talk"), () => { void speech.current?.release(); },
    () => { if (voiceModeRef.current !== "off") speech.current?.cancel(); },
    () => !composing.current && !sketch.draft && voiceModeRef.current === "off" &&
      (canvasPresent.current || !!pointer.paper.current?.contains(document.activeElement)),
    () => canvasPresent.current && canvasVoiceIntent.current);
  const job = background.job;
  useEffect(() => {
    if (job?.error) editReply(job.session.id,job.session.prompt,job.error,"failed");
  }, [job?.error,job?.session.id]);

  const paperActions = job && (
    <span className="pe-bg-actions" role="status">
      {job.error || "正在生成背景"}
      {job.error && (
        <button onClick={() => generatePaper(job.session,job.value)}>重试</button>
      )}
      <button onClick={stopBackground}>{job.error ? "关闭" : "停止"}</button>
    </span>
  );
  const hoverId=hotExtra??hover;
  const hoverTarget = hoverEditor?.scene?.target ?? hoverEditor?.target ?? selected;
  const featureIcon = featureRows.find(row => row.icon === hoverTarget)?.icon;
  const replaceIcon: EditStep | undefined = featureIcon && {
    id: "replace-" + featureIcon, target: featureIcon, property: "icon",
    value: targetLabel(featureIcon), prompt: "替换图标", at: 0, applied: false, affected: [featureIcon],
  };
  const hoverStep = hoverEditor ?? hoverAction(steps, hoverTarget) ?? replaceIcon;
  const colorChip = !!hoverStep && swatch(hoverStep.property);
  const hoverToken = hoverStep && (colorChip
    ? {...hoverStep, value: currentStepValue(poster, hoverStep)}
    : hoverStep);
  const showHover=!!hoverEditor && !selection && !marquee.marquee && hoverTarget && hoverTarget!=="background" && !scene.hidden.has(hoverTarget) && !sketch.draft && !review && !session && !preview && !choice && !productPrompt && !clarify && !editing && !!hoverEditor;
  function placeSketch(){
                const draft=sketch.draft!;
                if(draft.mode==="add" && !placedSketch.current.has(draft.objectId)){
                  const f=strokeFrame(draft),ratio=f.width*328/(f.height*192);
                  const width=Math.min(draft.box.width,draft.box.height*ratio),height=width/ratio;
                  sketch.setDraft({...draft,box:{width,height,x:draft.box.x+(draft.box.width-width)/2,y:draft.box.y+(draft.box.height-height)/2}});
                }
                placedSketch.current.add(draft.objectId);sketch.setPhase("placing");

  }
  function submitDraft() {
    if (composing.current || voicePhase.current !== "idle") return;
    const pending = wordsRef.current.trim();
    if (!pending) return;
    drafts.current.delete(draftOwner.current);
    commitText(pending, false);
    setWords("");
    bound.current = undefined;
  }

  function sendButton(parked: boolean) {
    return <button type="button" className="pe-send" aria-label={parked ? "发送底部修改要求" : "发送修改要求"}
      disabled={phase !== "idle" || !words.trim() || parked && !!draftOwner.current}
      onMouseDown={e => e.preventDefault()}
      onClick={() => { if (parked) pointer.park(); submitDraft(); }}>
      <ArrowUp size={17} aria-hidden="true"/>
    </button>;
  }
  function micButton() {
    return <button type="button" className="pe-mic pe-live" aria-pressed={voiceMode === "live"}
      aria-label={voiceMode === "live" ? "停止 Live" : "开启 Live"}
      disabled={voiceMode === "push-to-talk" || phase === "stopping"}
      onMouseDown={e => e.preventDefault()} onClick={toggle}>
      {voiceMode === "live" ? <Square size={14}/> : <Mic size={18}/>}
      <span>{voiceMode === "push-to-talk" ? "松开发送" : "Live"}</span>
    </button>;
  }
  const selectionBox = marquee.marquee ?? selection?.box;
  const selectionTargets = selection?.targets.flatMap(id => {
    const target = asPosterTarget(id);
    return target && !scene.hidden.has(target) ? [target] : [];
  });
  const pendingTarget = tentative ?? selected;
  const sketchName=sketch.draft?.mode==="layout"?"调整布局":"绘制新增对象";
  const composerTarget = utteranceTarget ?? selected;
  const composerTargetLabel = composerTarget?.startsWith("extra-") ? "新增对象" : composerTarget ? targetLabel(composerTarget as PosterTarget) : "";
  return (
    <section className="pe-editor input-controls-theme ic-glass-tokens" data-chat={chat} data-live-layout="true" data-voice-mode={voiceMode} aria-label="海报编辑"
      onFocusCapture={() => {canvasVoiceIntent.current=false;}}
      onPointerDownCapture={() => {canvasVoiceIntent.current=false;}}
      onKeyDownCapture={e => {if(e.code!=="Space")canvasVoiceIntent.current=false;}}>
      <header className="pe-heading pe-artifact-heading">
        <span><FileImage size={16}/>{name}</span>
        <button className="pe-chat-toggle" title={chat ? "收起对话" : "展开对话"}
          aria-label={chat ? "收起对话" : "展开对话"} aria-controls="poster-conversation"
          aria-pressed={chat} aria-expanded={chat} onMouseDown={e => e.preventDefault()}
          onClick={() => { pointer.park(); setChat(!chat); }}>
          <PanelRight size={17}/>
        </button>
      </header>
      {chat && <PosterConversation poster={poster} name={name} onRetry={questions.ask} pending={questions.pending} activeEdit={job?.session.id}
        onLocate={()=>{pointer.paper.current?.focus({preventScroll:true});}}/>}
      <div className="pe-stage">
        <div className="pe-fit">
          <div
            className="pe-paper"
            ref={pointer.paper}
            tabIndex={-1}
            data-sketching={!!sketch.draft}
            onPointerDown={marquee.down}
            onPointerUp={marquee.finish}
            onPointerCancel={marquee.cancel}
            onLostPointerCapture={marquee.cancel}
            onPointerEnter={() => {canvasPresent.current=true;}}
            onPointerLeave={() => {canvasPresent.current=false;canvasVoiceIntent.current=false; if (!marquee.dragged.current) marquee.cancel(); }}
            onKeyDown={event => { if (event.key === "Escape") marquee.cancel(); }}
            onClickCapture={event => {
              if (marquee.dragged.current && event.detail > 0) {
                event.preventDefault();
                event.stopPropagation();
                return;
              }
              rememberedPoint.current = pointOnPoster.current;
            }}
            onPointerMove={e => {
              canvasVoiceIntent.current = e.target instanceof Element && !e.target.closest('input,textarea,button,select,[contenteditable="true"],[role="slider"],.pe-widget-pair,.pe-steps');
              if (marquee.move(e)) return;
              pointerTime.current = Date.now();
              if(!sketch.draft && !pointer.positionRef.current?.expanded){const r=e.currentTarget.getBoundingClientRect();pointOnPoster.current={x:(e.clientX-r.left)/r.width*720,y:(e.clientY-r.top)/r.height*960};}
            }}
          >
            <PosterCanvas
              poster={poster}
              onExtra={(id,select)=>{if(sketch.draft)return;clearTimeout(linger.current);setHotExtra(id);setHover(undefined);
                if(select){openPointedDraft(id);}}}
              hotExtra={review?.scene?.target??hotExtra}
              waiting={editing}
              active={review?.target ?? (earlyCandidates.length ? undefined : active)}
              colorPhase={
                preview?.session.target === "title"
                  ? preview.phase
                  : tentative === "title"
                    ? "resolving"
                    : styleOpen &&
                        session?.property === "color" &&
                        session.target === "title"
                      ? "panel"
                      : undefined
              }
              resolved={
                review ? undefined : tentative ?? (earlyCandidates.length ? undefined : resolved)
              }
              tentative={review ? undefined : tentative}
              candidates={
                review?.affected ?? selectionTargets ?? (earlyCandidates.length ? earlyCandidates : clarify?.targets ?? (hover && selected && hover !== selected ? [hover] : undefined))
              }
              pickTarget={clarify ? target => commitText(clarify.raw, false, target) : undefined}
              onEnter={target=>{if(!sketch.draft)enter(target);}}
              onLeave={leave}
              onCompose={(target) => {
                if(sketch.draft)return;
                if((session?.target??hoverEditor?.target)!==target)clearCanvasTools();
                openPointedDraft(target);
              }}
            />
            {selectionBox && <div className="pe-marquee" data-dragging={!!marquee.marquee} aria-hidden="true"
              style={{left:selectionBox.x / 720 * 100 + "%", top:selectionBox.y / 960 * 100 + "%",
                width:selectionBox.width / 720 * 100 + "%", height:selectionBox.height / 960 * 100 + "%"}}/>}
            {sketch.draft && <span data-scene-id="sketch-location" style={{position:"absolute",pointerEvents:"none",left:(sketch.draft.box.x+sketch.draft.box.width/2)/720*100+"%",top:(sketch.draft.box.y+sketch.draft.box.height/2)/960*100+"%",width:1,height:1}}/>}
            {sketch.draft && sketch.phase!=="drawing" && <SketchPlacement sketch={sketch.draft} change={sketch.setDraft} busy={sketch.phase==="busy"}/>}

          </div>
        </div>
        {sellingSource && <ObjectWidget target={sellingSource.targets[0]} paper={pointer.paper} label="卖点参考文件" status={sellingSource.status}
          open={true} onToggle={clearCanvasTools}>
          <SellingPointFile key={sellingSource.id} prompt={sellingSource.prompt} targets={sellingSource.targets}
            close={clearCanvasTools} adopted={adoptSellingPoints} status={status=>setSellingSource(s=>s&&({...s,status}))}/>
        </ObjectWidget>}
        {pendingTarget && !sellingSource && !session && !preview && !choice && !productPrompt && !hoverEditor && !sketch.draft && !review && !scene.hidden.has(pendingTarget) && (
          <ObjectWidget target={pendingTarget} paper={pointer.paper} label={targetLabel(pendingTarget as PosterTarget) || "所选对象"}
            status={editing && pendingTarget === "title" ? "正在修改" : objectStatus?.target === pendingTarget ? objectStatus.text : undefined}
            actions={pendingTarget === selected && selected !== "background" ? <button type="button" className="pe-delete" aria-label="删除对象" onClick={()=>deleteObject(selected!)}><Trash2 size={15}/></button> : undefined}
            open={false} onToggle={() => input.current?.focus({preventScroll:true})}/>
        )}
        {sketch.draft && sketch.phase==="drawing" && <ObjectWidget target={sketch.draft.mode==="layout"?"background":"sketch-location"}
          paper={pointer.paper} kind="sketch" label={sketchName} open={true} onToggle={sketch.close}>
          <AuxiliaryPanel title={sketchName} onClose={sketch.close}>
            <div className="pe-sketchpad" data-mode={sketch.draft.mode}><SketchWidget ownerId={sketch.draft.objectId} strokes={sketch.draft.strokes} onActive={()=>{}}
              onChange={strokes=>sketch.setDraft(s=>s&&({...s,strokes}))} onAdopt={placeSketch}/><button className="pe-place-button ic-glass-action" disabled={!sketch.draft.strokes.some(line=>line.length>1)} onClick={placeSketch}>放到海报</button></div>
          </AuxiliaryPanel>
        </ObjectWidget>}
        {showHover && <ObjectWidget target={hoverTarget} paper={pointer.paper} label={hoverToken ? displayValue(hoverToken) : targetLabel(hoverTarget as PosterTarget)}
          triggerMode={hoverEditor || colorChip ? "chip" : hoverStep ? "edit-icon" : "none"}
          kind={colorChip ? "color" : hoverStep?.property ?? "document"} value={hoverToken?.value} open={!!hoverEditor}
          onHover={over=>{if(over)clearTimeout(linger.current);else if(!hoverEditor)leave();}}
          actions={<>
            {replaceIcon && colorChip && !hoverEditor && (
              <button type="button" className="pe-edit-icon" aria-label="替换图标" onClick={() => setHoverEditor(replaceIcon)}>
                <Pencil size={15} aria-hidden="true"/>
              </button>
            )}
            <button type="button" className="pe-delete" aria-label="删除对象" onClick={()=>deleteObject(hoverTarget)}><Trash2 size={15}/></button>
          </>}
          onToggle={()=>{if(hoverEditor)setHoverEditor(undefined);else if(hoverStep?.scene)sceneAction(hoverStep,"open");else if(hoverStep)setHoverEditor(hoverStep);
            else openPointedDraft(hoverTarget);}}>
          {hoverEditor&&<StepEditor keepOpen step={hoverEditor} poster={poster} close={()=>setHoverEditor(undefined)} commit={commitStep} captureReply={(id,reply,failed)=>editReply(id,"重新截取产品图",reply,failed?"failed":"ready")}/>}
        </ObjectWidget>}
        {job && (preview?.session ?? session)?.target !== "background" && (
          <ObjectWidget
            paper={pointer.paper}
            target="background"
            label="背景色"
            actions={undefined}
            open={false}
            onToggle={() => {
              setSession(job.session);
              setCapture(false);
              setIconOpen(false);
              setStyleOpen(true);
            }}
          />
        )}
        {(preview || session) && (
          <RefinementPanel
            key={(preview?.session ?? session!).id}
            session={preview?.session ?? session!}
            preview={preview}
            paper={pointer.paper}
            panel={panel}
            poster={poster}
            backgroundColor={job?.color}
            backgroundActions={undefined}
            status={job?.session.target === (preview?.session ?? session)?.target ? (job?.error ? "生成失败" : "正在生成") : preview ? "正在修改" : undefined}
            open={styleOpen}
            onToggle={() => {
              setStyleOpen(!styleOpen);
              setIconOpen(false);
              setCapture(false);
            }}
            onClose={() => setSession(undefined)}
            onCollapse={() => setStyleOpen(false)}
            onValue={(v) => {
              if (session) apply(model.current.adjustments?.some(a=>a.id===session.id)?{...session,id:crypto.randomUUID(),prompt:"调整"+targetLabel(session.target)+"为"+v}:session, v);
            }}
          />
        )}
        {productPrompt && !stepId && (
          <ObjectWidget
            paper={pointer.paper}
            target="product"
            width={360}
            label="截取产品图"
            status="等待截图"
            kind="screen"
            open={capture}
            onToggle={() => {
              setFocusCapture(true);
              setCapture(!capture);
              setStyleOpen(false);
              setIconOpen(false);
            }}
          >
            <ProductCapture
              focusOnOpen={focusCapture}
              key={productPrompt}
              onClose={() => {
                editReply(productTurn.current,productPrompt,"已取消截图，海报保留原图。");
                setCapture(false);
              }}
              onError={(reason) => editReply(productTurn.current,productPrompt,reason,"failed")}
              onAdopt={adopt}
            />
          </ObjectWidget>
        )}
        {choice && (
          <ObjectWidget
            paper={pointer.paper}
            target={choice.target}
            label="选择图标"
            width={248}
            open={iconOpen}
            onToggle={() => {
              setIconOpen(!iconOpen);
              setCapture(false);
              setStyleOpen(false);
            }}
          >
            <AuxiliaryPanel title="选择图标" onClose={()=>setChoice(undefined)}>
            <div
              className="pe-icon-options"
              role="group"
              aria-label="选择替换图标"
              onKeyDown={(e) => {
                if (e.key === "Escape") setIconOpen(false);
              }}
            >
              {iconNames.map((name) => {
                const Icon = featureIcons[name];
                return (
                  <button
                    key={name}
                    className="ic-glass-action"
                    aria-pressed={featureTrack(poster,choice.target).entries[featureTrack(poster,choice.target).index].value === name}
                    aria-label={name}
                    title={name}
                    onClick={() =>
                      saveFeature(choice.target, name, choice.prompt, choice.id)
                    }
                  >
                    <Icon size={18} />
                    {name}
                  </button>
                );
              })}
            </div>
            </AuxiliaryPanel>
          </ObjectWidget>
        )}
          {(message || sketch.status || job || sketch.draft && sketch.phase!=="drawing") && <div className="pe-fixed-status">
            <span role="status">{sketch.status || (job ? paperActions : message)}</span>
            {sketch.draft && sketch.phase!=="drawing" && <div className="pe-sketch-actions">
              {sketch.phase!=="busy" && <><button onClick={()=>sketch.setPhase("drawing")}>重画</button><button onClick={sketch.generate}>确认生成</button></>}
              <button onClick={sketch.close}>{sketch.phase==="busy"?"停止生成":"取消"}</button>
            </div>}
          </div>}
            {clarify && (
              <div className="pe-dock-pop">
                {(
                  <AuxiliaryPanel title={clarify.targets.length === 1 ? "海报中没有天空，要修改背景吗？" : "要修改哪一处？"} onClose={()=>setClarify(undefined)}>
                  <div
                    className="pe-target-choices"
                    role="group"
                    aria-label="选择修改对象"
                  >
                    {clarify.targets.map((t) => (
                      <button
                        key={t}
                        className="ic-glass-action"
                        onClick={() => commitText(clarify.raw, false, t)}
                      >
                        {targetLabel(t)}
                      </button>
                    ))}
                  </div>
                  </AuxiliaryPanel>
                )}
              </div>
            )}
        <PosterSteps poster={poster} steps={steps} openId={stepId} open={openStep}
          sceneAction={sceneAction} hover={setStepHover} history={moveHistory} commit={commitStep}
          captureReply={(id, reply, failed) => editReply(id, "重新截取产品图", reply, failed ? "failed" : "ready")} />
      </div>
      <div className="pe-dock-slot">
        <div ref={pointer.dock} className="pe-dock pe-dock-surface" data-mode="bottom" data-has-target={!!composerTarget}>
          {composerTarget && <div className="pe-composer-target" aria-label="当前编辑目标" data-target-id={composerTarget}>
            <InlineChip expanded={false} surfaceContext="artifact"
              token={{id:"composer-target",kind:composerTarget==="product"?"photo":"document",role:"编辑目标",phrase:composerTargetLabel,label:composerTargetLabel,value:composerTarget,semanticState:"default-selected",removable:true}}
              onOpen={() => {setHint(composerTarget as PosterTarget);pointer.paper.current?.focus({preventScroll:true});}}
              onRemove={() => {
                const pending=wordsRef.current;
                speech.current?.cancel();
                selectTarget();setUtteranceTarget(undefined);setHint(undefined);setTentative(undefined);setObjectStatus(undefined);
                recordingTarget.current=undefined;bound.current=undefined;lastTarget.current=undefined;
                setWords(pending);
              }}/>
          </div>}
          <div className="pe-field">
            {selection && <span className="pe-selection-label">{selection.targets.length ? `已选 ${selection.targets.length} 个对象` : "已选区域"}</span>}
            <input ref={input} aria-label="海报修改要求" placeholder="说说你想怎么改…"
              value={words} readOnly={phase !== "idle"}
              onCompositionStart={() => {composing.current=true;}}
              onCompositionEnd={e => {composing.current=false;draftChanged(e.currentTarget.value);}}
              onChange={e => {bound.current=scopedTarget();setWords(e.target.value);draftChanged(e.target.value);}}
              onKeyDown={e => {
                if(e.key === "Escape" && !composing.current && !e.nativeEvent.isComposing && voicePhase.current === "idle") {e.preventDefault();selectTarget();}
                if(e.key === "Enter" && !composing.current && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
                  e.preventDefault();submitDraft();
                }
              }}/>
          </div>
          {sendButton(false)}
          {micButton()}
        </div>
      </div>
    </section>
  );
}
