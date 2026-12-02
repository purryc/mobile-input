import { useEffect, useRef, useState, type RefObject } from "react";
import {
  sceneState,
  type Sketch,
  type SceneEdit,
  type Box,
} from "../../../../packages/core/poster-scene";
import type {
  Poster,
  PosterSubject,
} from "../../../../packages/core/workbuddy-poster";
import { posterReference } from "./SketchPlacement";

function placedSubject(sketch: Sketch, subject: PosterSubject): Box {
  const b = sketch.box,
    theta = (sketch.angle * Math.PI) / 180;
  const w =
    Math.abs(b.width * Math.cos(theta)) + Math.abs(b.height * Math.sin(theta));
  const h =
    Math.abs(b.width * Math.sin(theta)) + Math.abs(b.height * Math.cos(theta));
  const scale = Math.min(
    w / subject.width,
    h / subject.height,
    720 / subject.width,
    960 / subject.height,
  );
  const width = subject.width * scale,
    height = subject.height * scale;
  return {
    width,
    height,
    x: Math.min(720 - width, Math.max(0, b.x + (b.width - width) / 2)),
    y: Math.min(960 - height, Math.max(0, b.y + (b.height - height) / 2)),
  };
}
async function foreground(mime: string, data: string, signal: AbortSignal) {
  const image = new Image();
  image.src = "data:" + mime + ";base64," + data;
  await image.decode();
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error("无法读取生成图像"))),
      "image/png",
    ),
  );
  const r = await fetch("/api/workbuddy-demo/poster-subjects", {
    method: "POST",
    signal,
    headers: { "Content-Type": "image/png" },
    body: blob,
  });
  const items = await r.json();
  if (!r.ok || !Array.isArray(items) || !items.length)
    throw Error(items.error || "未分离出新增主体，请调整草图后重试。");
  return (items as PosterSubject[]).sort(
    (a, b) => b.width * b.height - a.width * a.height,
  )[0];
}
function artVersion(p: Poster) {
  return JSON.stringify([
    p.title.index,
    p.title.entries.at(-1)?.id,
    p.product.index,
    p.product.entries.at(-1)?.id,
    Object.entries(p.features ?? {}).map(([k, t]) => [
      k,
      t.index,
      t.entries.at(-1)?.id,
    ]),
    p.adjustments?.map((a) => [a.id, a.enabled, a.value]),
    p.scene?.map((s) => [s.id, s.enabled]),
  ]);
}
export function useSketchEdit(
  paper: RefObject<HTMLDivElement | null>,
  poster: Poster,
  commit: (edit: SceneEdit) => void,
) {
  const [draft, setDraft] = useState<Sketch>();
  const [phase, setPhase] = useState<"drawing" | "placing" | "busy">("drawing");
  const [status, setStatus] = useState("");
  const job = useRef<AbortController | null>(null),
    model = useRef(poster);
  model.current = poster;
  useEffect(() => () => job.current?.abort(), []);
  function close() {
    job.current?.abort();
    job.current = null;
    setDraft(undefined);
    setStatus("");
  }
  function begin(s: Sketch) {
    close();
    setDraft(s);
    setPhase("drawing");
  }
  async function generate() {
    if (
      !draft ||
      !paper.current ||
      job.current ||
      !draft.strokes.some((s) => s.length > 1)
    )
      return;
    const ctl = new AbortController();
    job.current = ctl;
    const version = artVersion(model.current);
    setPhase("busy");
    setStatus(
      draft.mode === "layout" ? "正在按草图重排布局…" : "正在合成新增对象…",
    );
    try {
      const [reference, marked] = await Promise.all([
        posterReference(paper.current, false),
        posterReference(paper.current, true),
      ]);
      const { boxes, hidden } = sceneState(model.current);
      for (const id of hidden) delete boxes[id];
      const r = await fetch("/api/workbuddy-demo/poster-compose", {
        method: "POST",
        signal: ctl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: draft.mode,
          prompt: draft.prompt,
          reference,
          marked,
          objects: boxes,
        }),
      });
      const result = await r.json();
      if (!r.ok || result.error)
        throw Error(result.error || "生成失败，请重试。");
      const base = {
        id: crypto.randomUUID(),
        target: draft.objectId,
        at: Date.now(),
        enabled: true,
        prompt: draft.prompt,
        sketch: draft,
      };
      let edit: SceneEdit;
      if (draft.mode === "layout") {
        if (!result.boxes || !Object.keys(result.boxes).length)
          throw Error("未返回新布局。");
        edit = { ...base, kind: "layout", boxes: result.boxes };
      } else {
        const subject = await foreground(
          result.image.mime,
          result.image.data,
          ctl.signal,
        );
        edit = {
          ...base,
          kind: "add",
          subject,
          box: placedSubject(draft, subject),
        };
      }
      ctl.signal.throwIfAborted();
      if (version !== artVersion(model.current))
        throw Error("海报已更新，请在当前画面上重新生成。");
      commit(edit);
      setDraft(undefined);
      setStatus("");
    } catch (e) {
      if (!ctl.signal.aborted) {
        setPhase("placing");
        setStatus(e instanceof Error ? e.message : "生成失败，可以重试。");
      }
    } finally {
      if (job.current === ctl) job.current = null;
    }
  }
  return { draft, setDraft, phase, setPhase, status, begin, close, generate };
}
