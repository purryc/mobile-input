import {VideoExport,deckMovie,type FrameSource,type Movie} from "./presentation/VideoExport";
import { createPrototypeDeck } from "../../../packages/core/prototype-canvas";
import { Clarification, documentSemantics } from "./workbuddy-semantic";
import { displayFont } from "../../../packages/core/poster-adjustments";
import {controlLabel,valueLabel} from "../../../packages/core/workbuddy-demo-controls";
import {CaptureTile} from "@mobile-input/controls";
import {uiText, uiLanguage, useUILanguage} from "./i18n";
import {
  createElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as I from "lucide-react";
import type {
  DemoDraft,
  DemoMaterial,
  DemoRequest,
} from "../../../packages/core/workbuddy-demo-state";
import type {
  DemoArtifact,
  DemoOutput,
} from "../../../packages/core/workbuddy-demo-generation";
import { deckLayouts, type DeckPage } from "../../../packages/core/web-deck";
import {
  markdownLeaves,
} from "../../../packages/core/markdown-selection";
import { editResultByName, documentTargets, type DocumentBinding, updateMarkdown } from "../../../packages/core/artifact-result-edit";

import { ArtifactHoverLabel } from "./artifact-hover-label";
import { SlideCanvas } from "./presentation/SlideCanvas";
import { WebDeckPageFrame } from "./web-deck-page-frame";
import "./workbuddy-file-browser.css";
import "./workbuddy-direct-editor.css";
import "./workbuddy-demo-results.css";

const labels = { prototype:"交互原型", slides: "网页演示", document: "文档", image: "图片" };
const layoutNames = [
  "封面",
  "左图右文",
  "左文右图",
  "上下排列",
  "内容卡片",
  "大图",
];
function FileIcon({ kind }: { kind: DemoArtifact["kind"] }) {
  const Icon =
    kind === "slides"
      ? I.Presentation : kind === "prototype" ? I.PanelsTopLeft
      : kind === "image"
        ? I.Image
        : I.FileText;
  return <Icon size={21} />;
}
function LocalImage({
  blob,
  ...props
}: { blob: Blob } & React.ImgHTMLAttributes<HTMLImageElement>) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const value = URL.createObjectURL(blob);
    setUrl(value);
    return () => URL.revokeObjectURL(value);
  }, [blob]);
  return <img {...props} src={url} />;
}
function AttachmentDownload({ material }: { material: DemoMaterial }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const value = URL.createObjectURL(material.blob);
    setUrl(value);
    return () => URL.revokeObjectURL(value);
  }, [material.blob]);
  return (
    <a href={url} download={material.name}>
      <I.Paperclip size={13} />
      {material.name}
    </a>
  );
}
function EditableText({
  text,
  label,
  tag = "div",
  change,
}: {
  text: string;
  label: string;
  tag?: "div" | "h1";
  change: (text: string) => void;
}) {
  const ref = useRef<HTMLElement>(null),
    composing = useRef(false);
  useLayoutEffect(() => {
    if (ref.current && !composing.current && ref.current.innerText !== text)
      ref.current.textContent = text;
  }, [text]);
  const commit = () => {
    if (!composing.current && ref.current) {
      const next = ref.current.innerText;
      if (next !== text) change(next);
    }
  };
  return createElement(tag, {
    ref,
    role: "textbox",
    "aria-label": label,
    contentEditable: true,
    suppressContentEditableWarning: true,
    onInput: commit,
    onCompositionStart: () => {
      composing.current = true;
    },
    onCompositionEnd: () => {
      composing.current = false;
      commit();
    },
    onBlur: commit,
  });
}
function Slide({
  page,
  materials,
  change,
}: {
  page: DeckPage;
  materials: DemoMaterial[];
  change?: (patch: Partial<DeckPage>) => void;
}) {
  return (
    <WebDeckPageFrame
      page={page}
      title={
        change ? (
          <EditableText
            tag="h1"
            text={page.title}
            label={uiText("网页幻灯片标题")}
            change={(title) => change({ title })}
          />
        ) : (
          <h1 data-video-id="title">{page.title}</h1>
        )
      }
      body={
        change ? (
          <EditableText
            text={page.body}
            label={uiText("网页幻灯片正文")}
            change={(body) => change({ body })}
          />
        ) : (
          <div data-video-id="body">{page.body}</div>
        )
      }
      photos={page.photoIds.map((id) => {
        const material = materials.find((m) => m.id === id);
        return (
          material && (
            <div className="deck-photo-object" key={id}>
              <LocalImage
                blob={material.blob}
                alt={material.name}
                style={{ objectFit: page.photoFits?.[id] || page.imageFit }}
              />
            </div>
          )
        );
      })}
    />
  );
}
function resultMovie(a: DemoArtifact, materials: DemoMaterial[], initial: number): Movie {
  const name = a.title;
  if (a.liveDeck) return deckMovie(name, a.liveDeck, initial);
  if (a.kind === "prototype") return deckMovie(name, createPrototypeDeck(a.prototype, ""), initial);
  if (a.kind === "slides")
    return {
      name,
      initial,
      frames: a.deck.pages.map((page) => ({
        title: page.title,
        caption: page.notes || page.title,
        labels: new Map([
          ["title", uiText("标题")],
          ["body", uiText("正文")],
        ]),
        content: <Slide page={page} materials={materials} />,
      })),
    };
  if (a.kind === "image")
    return {
      name,
      initial: 0,
      frames: [
        {
          title: name,
          caption: name,
          labels: new Map([["image", uiText("图片")]]),
          prepare: a.tint ? (root) => renderTintedImage(root.querySelector("canvas")!, a) : undefined,
          content: (
            <div className="vx-picture" data-video-id="image">
              {a.tint ? <canvas /> : <img src={`data:${a.mime};base64,${a.data}`} alt="" />}
            </div>
          ),
        },
      ],
    };

  // Split the rendered Markdown by measured lines, keeping labels tied to the source block.
  const targets = documentTargets(a),
    frames: FrameSource[] = [];
  const ctx = document.createElement("canvas").getContext("2d")!;
  let used = 0,
    blocks: ReactNode[] = [],
    labels = new Map<string, string>(),
    title = "",
    caption = "";
  function finish() {
    frames.push({
      title: title || name,
      caption: caption || title || name,
      labels,
      content: <article className="vx-document">{blocks}</article>,
    });
    used = 0;
    blocks = [];
    labels = new Map();
    title = "";
    caption = "";
  }
  for (const {
    id,
    value: { unit, style },
  } of targets.items) {
    const text = markdownLeaves(unit.text)
      .map((l) => l.text)
      .join("");
    if (!text.trim()) continue;
    const size = unit.heading === 1 ? 46 : unit.heading ? 36 : 28;
    const family = style?.fontFamily ? displayFont(style.fontFamily) : "sans-serif";
    const weight = unit.heading ? 700 : 400;
    ctx.font = weight + " " + size + "px " + family;
    const lines: string[] = [];
    let line = "";
    for (const ch of text) {
      if (ch === "\n" || ctx.measureText(line + ch).width > 1090) {
        lines.push(line);
        line = "";
      }
      if (ch !== "\n") line += ch;
    }
    lines.push(line);
    const lineHeight = Math.ceil(size * 1.5);
    while (lines.length) {
      const count = Math.floor((608 - used) / lineHeight);
      if (count < 1 || (used && unit.heading && count === 1)) {
        finish();
        continue;
      }
      const part = lines.splice(0, count);
      if (!title) title = part[0].slice(0, 36);
      if (!caption && !unit.heading) caption = part.join("");
      labels.set(id, targets.label(id, uiLanguage() === "en") || id);
      blocks.push(
        <div
          key={id}
          data-video-id={id}
          style={{
            fontSize: size,
            lineHeight: lineHeight + "px",
            color: style?.color,
            fontFamily: family,
            fontWeight: weight,
          }}
        >
          {part.join("\n")}
        </div>,
      );
      used += part.length * lineHeight + 20;
    }
  }
  if (blocks.length || !frames.length) finish();
  return { name, initial: 0, frames };
}

function artifactBody(artifact: DemoArtifact): DemoOutput {
  if (artifact.kind === "prototype") return {kind:"prototype",prototype:artifact.prototype};
  if (artifact.kind === "slides")
    return { kind: "slides", deck: artifact.deck };
  if (artifact.kind === "document")
    return { kind: "document", markdown: artifact.markdown, blockIds:artifact.blockIds, styles:artifact.styles };
  return { kind: "image", mime: artifact.mime, data: artifact.data, tint:artifact.tint, hidden:artifact.hidden };
}
export function editDemoArtifact(
  artifact: DemoArtifact,
  next: DemoOutput,
): DemoArtifact {
  return {
    id: artifact.id,
    title: artifact.title,
    model: artifact.model,
    ...next,
    history: [...(artifact.history || []).slice(-29), artifactBody(artifact)],
    future: [],
  };
}
function saveDownload(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name.replace(/[\\/:*?"<>|]/g, "_");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
async function imageData(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
async function download(artifact: DemoArtifact, materials: DemoMaterial[]) {
  if (artifact.kind === "document") {
    saveDownload(
      new Blob([artifact.markdown], { type: "text/markdown;charset=utf-8" }),
      artifact.title + ".md",
    );
    return;
  }
  if (artifact.kind === "image") {
    if (artifact.hidden) return;
    if (artifact.tint) {
      const canvas = document.createElement("canvas");
      await renderTintedImage(canvas, artifact);
      const blob = await new Promise<Blob|null>(done => canvas.toBlob(done,"image/png"));
      if (!blob) throw Error("图片保存失败");
      return saveDownload(blob, artifact.title+".png");
    }
    const bytes = Uint8Array.from(atob(artifact.data), (c) => c.charCodeAt(0));
    saveDownload(
      new Blob([bytes], { type: artifact.mime }),
      artifact.title +
        (artifact.mime === "image/jpeg"
          ? ".jpg"
          : artifact.mime === "image/webp"
            ? ".webp"
            : ".png"),
    );
    return;
  }
  if (artifact.kind === "prototype") return;
  const photos = new Map(
    await Promise.all(
      materials
        .filter((m) => m.kind === "photo")
        .map(async (m) => [m.id, await imageData(m.blob)] as const),
    ),
  );
  const slides = artifact.deck.pages
    .map(
      (p) =>
        `<section class="${p.layout}" style="background:${p.background};color:${p.textColor};--primary:${p.primary}"><header><small>PRODUCT PRESENTATION</small><h1>${escape(p.title)}</h1></header><main>${p.photoIds.length ? `<div class="photos">${p.photoIds.map((id) => `<img src="${photos.get(id) || ""}" style="object-fit:${p.photoFits?.[id] || p.imageFit}" alt="${uiText("用户提供的图片")}">`).join("")}</div>` : ""}<div class="copy">${escape(p.body)}</div></main><details><summary>${uiText("讲稿")}</summary>${escape(p.notes)}</details></section>`,
    )
    .join("");
  saveDownload(
    new Blob(
      [
        `<!doctype html><html lang="${uiLanguage()}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(artifact.title)}</title><style>*{box-sizing:border-box}html{scroll-snap-type:y mandatory}body{margin:0;font:2vw/1.55 system-ui;background:#222}section{padding:5vh 7vw;width:100%;height:100vh;overflow:auto;display:flex;flex-direction:column;scroll-snap-align:start}h1{font-size:4vw;margin:1vh 0 4vh;white-space:pre-wrap}small{color:var(--primary);font-size:1vw;letter-spacing:.2em}main{display:flex;gap:5%;flex:1;min-height:0}.photos,.copy{flex:1;min-width:0;white-space:pre-wrap}.photos{display:flex;gap:1vw}.photos img{width:100%;min-width:0;flex:1;object-fit:contain}.image-right .photos{order:2}.stack main{flex-direction:column}.stack .photos{max-height:50%}.cover{justify-content:center}.full-image .photos{flex:2}details{font-size:14px;white-space:pre-wrap}summary{cursor:pointer}@media print{section{height:100vh;break-after:page}details{display:none}}</style>${slides}<script>addEventListener('keydown',e=>{if(['ArrowRight','ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();scrollBy(0,innerHeight)}if(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)){e.preventDefault();scrollBy(0,-innerHeight)}})</script></html>`,
      ],
      { type: "text/html;charset=utf-8" },
    ),
    artifact.title + ".html",
  );
}
type ImageOutput = Extract<DemoOutput,{kind:"image"}>;
async function renderTintedImage(canvas: HTMLCanvasElement, image: ImageOutput) {
  const source = new Image();
  source.src = "data:"+image.mime+";base64,"+image.data;
  await source.decode();
  canvas.width = source.naturalWidth;
  canvas.height = source.naturalHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source,0,0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = image.tint!;
  ctx.globalAlpha = .42;
  ctx.fillRect(0,0,canvas.width,canvas.height);
}
function TintedImage({image}:{image:ImageOutput & {title:string}}) {
  const ref=useRef<HTMLCanvasElement>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let current=true;
    const canvas=document.createElement("canvas");
    renderTintedImage(canvas,image).then(()=>{
      if (!current || !ref.current) return;
      const target=ref.current;
      target.width=canvas.width;
      target.height=canvas.height;
      target.getContext("2d")!.drawImage(canvas,0,0);
      setFailed(false);
    }).catch(()=>{if(current)setFailed(true)});
    return ()=>{current=false};
  },[image]);
  return failed ? <span role="alert">图片预览失败，请撤销后重试</span> :
    <canvas ref={ref} data-artifact-part="image" role="img" aria-label={image.title}/>;
}

function Markdown({
  doc, change, point, select, selectedId,
}: {
  doc: Extract<DemoArtifact,{kind:"document"}>;
  change: (text: string, id: string) => void;
  point: (id?:string) => void;
  select: (id:string) => void;
  selectedId?: string;
}) {
  const {markdown:text, styles} = doc;
  const targets = documentTargets(doc);
  const english = useUILanguage() === "en";
  const [editing, setEditing] = useState<string>();
  return (
    <div className="wbf-visual-editor wb-markdown-direct artifact-hover-host" data-artifact-scope={targets.scope}>
      <ArtifactHoverLabel />
      {targets.items.map(({id,part,value:{unit,i}}) => {
        const Block = (["p", "h1", "h2", "h3", "h4", "h5", "h6"] as const)[unit.heading] ?? "p";
        return <Block
          data-artifact-part={part}
          data-artifact-label={targets.label(id,english)}
          data-target={id}
          data-located={selectedId === id || undefined}
          onPointerEnter={() => point(id)}
          onPointerLeave={() => point()}
          onPointerCancel={() => point()}
          style={{color:styles?.[i]?.color,fontFamily:styles?.[i]?.fontFamily ? displayFont(styles[i].fontFamily!) : undefined}}
          key={id}
          className={
            "wbf-block md-unit" + (unit.heading ? " md-h" + unit.heading : "")
          }
          role="textbox"
          aria-label={uiText("Markdown 正文")}
          contentEditable
          suppressContentEditableWarning
          onFocus={() => {
            select(id);
            setEditing(id);
          }}
          onBlur={(e) => {
            const value = e.currentTarget.innerText;
            setEditing(undefined);
            if (value !== unit.text) {
              const content = unit.cell === undefined ? value : value.replace(/\n/g," ").replace(/(?<!\\)\|/g,"\\|");
              change(text.slice(0, unit.start) + content + text.slice(unit.end), id);
            }
          }}
        >
          {editing === id ? unit.text : markdownLeaves(unit.text).map((leaf, j) => (
            <span
              key={j}
              style={{
                fontWeight: leaf.marks.includes("bold") ? 700 : undefined,
                fontStyle: leaf.marks.includes("italic") ? "italic" : undefined,
                textDecoration: leaf.marks.includes("strike")
                  ? "line-through"
                  : leaf.marks.includes("underline")
                    ? "underline"
                    : undefined,
              }}
            >
              {leaf.text}
            </span>
          ))}
        </Block>;
      })}
    </div>
  );
}
export type ArtifactCommand = {
  capture: () => DocumentBinding | undefined;
  submit: (text:string, binding?:DocumentBinding) => Promise<boolean | "cancel">;
};
type CommandRef = {current: ArtifactCommand | null};
function ArtifactEditor({
  commandRef,
  artifact,
  materials,
  onChange,
}: {
  commandRef: CommandRef;
  artifact: DemoArtifact;
  materials: DemoMaterial[];
  onChange: (a: DemoArtifact) => void;
}) {
  const [pageIndex, setPageIndex] = useState(0),
    [playing, setPlaying] = useState(false),
    [settings, setSettings] = useState(false),
    [source, setSource] = useState(false),
    [zoom, setZoom] = useState(100),
    [error, setError] = useState("");
  const deck = artifact.kind === "slides" ? artifact.deck : null;
  const index = Math.min(pageIndex, (deck?.pages.length || 1) - 1),
    page = deck?.pages[index];
  const change = (body: DemoOutput) =>
    onChange(editDemoArtifact(artifact, body));
  const replacement = useRef<HTMLInputElement>(null);
  const hovered = useRef<string | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string>();
  const documentRoot = useRef<HTMLDivElement>(null);
  const semanticJob = useRef<AbortController | undefined>(undefined);
  useLayoutEffect(() => () => semanticJob.current?.abort(), [artifact]);
  useLayoutEffect(() => {
    const capture = () => artifact.kind === "document" ? {
      targets: documentTargets(artifact),
      pointedId: source ? undefined : hovered.current ?? selectedId,
    } : undefined;
    commandRef.current = {capture, async submit(raw, binding = capture()) {
      if (binding && binding.targets.scope !== artifact.id) {
        setError("已切换成果，请重新指定修改对象");
        return true;
      }
      let edit;
      if (artifact.kind==="document") {
        if (!binding) return "cancel";
        semanticJob.current?.abort();
        const job = new AbortController();
        semanticJob.current = job;
        setError("正在理解…");
        try {
          edit = await documentSemantics(artifact,raw,binding,job.signal);
        } catch (e) {
          if (!job.signal.aborted) setError(e instanceof Clarification || (e instanceof Error && e.message.startsWith("请")) ? e.message : "编辑模型未能完成，请重试");
          return "cancel";
        }
        if (job.signal.aborted) return "cancel";
        setError("");
      } else edit = editResultByName(artifact,raw,binding);
      if (!edit) return false;
      setError("error" in edit ? edit.error : "");
      if ("locate" in edit) {
        setSource(false);
        setSelectedId(edit.locate);
        requestAnimationFrame(() => {
          documentRoot.current?.querySelector(`[data-target="${CSS.escape(edit.locate)}"]`)?.scrollIntoView({block:"nearest"});
        });
      }
      if ("pickImage" in edit) replacement.current?.click();
      if ("next" in edit) {
        setSource(false);
        setSelectedId(edit.targetId);
        change(edit.next);
      }
      return true;
    }};
    return () => { commandRef.current = null; };
  });
  const patch = (patch: Partial<DeckPage>) =>
    deck &&
    page &&
    change({
      kind: "slides",
      deck: {
        ...deck,
        pages: deck.pages.map((p) =>
          p.id === page.id ? { ...p, ...patch } : p,
        ),
      },
    });
  const history = (redo: boolean) => {
    setError("");
    const from = redo ? artifact.future : artifact.history,
      target = from?.at(-1);
    if (target)
      onChange({
        id: artifact.id,
        title: artifact.title,
        model: artifact.model,
        ...target,
        history: redo
          ? [...(artifact.history || []), artifactBody(artifact)]
          : from!.slice(0, -1),
        future: redo
          ? from!.slice(0, -1)
          : [...(artifact.future || []), artifactBody(artifact)],
      });
  };
  useEffect(() => {
    if (!playing) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPlaying(false);
      if (["ArrowRight", "ArrowDown", " "].includes(e.key)) {
        e.preventDefault();
        setPageIndex((i) => Math.min(i + 1, (deck?.pages.length || 1) - 1));
      }
      if (["ArrowLeft", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        setPageIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [playing, deck?.pages.length]);
  return (
    <div className="wbf-document">
      <div className="wbf-file-meta">
        <span>
          <FileIcon kind={artifact.kind} />
          <b>{artifact.title}</b>
        </span>
        <span />
        <VideoExport source={()=>resultMovie(artifact,materials,index)} disabled={artifact.kind==="image"&&artifact.hidden}/>
        <button
          disabled={artifact.kind === "image" && artifact.hidden}
          aria-label={uiText("下载成果")}
          onClick={() =>
            void download(artifact, materials).catch(() =>
              setError("下载失败，请重试"),
            )
          }
        >
          <I.Download size={16} />{uiText("下载")}</button>
      </div>
      {(artifact.kind !== "image" || !!artifact.history?.length || !!artifact.future?.length) && (
        <nav className="deck-editor-toolbar">
          <button
            aria-label={uiText("撤销成果编辑")}
            disabled={!artifact.history?.length}
            onClick={() => history(false)}
          >
            <I.Undo2 size={17} />
          </button>
          <button
            aria-label={uiText("重做成果编辑")}
            disabled={!artifact.future?.length}
            onClick={() => history(true)}
          >
            <I.Redo2 size={17} />
          </button>
          {deck ? (
            <>
              <button onClick={() => setSettings(!settings)}>{uiText("页面设置")}<I.ChevronDown size={14} />
              </button>
              <button onClick={() => setPlaying(true)}>
                <I.PlayCircle size={17} />{uiText("放映")}</button>
            </>
          ) : artifact.kind === "document" && (
            <button aria-pressed={source} onClick={() => setSource(!source)}>
              {uiText(source ? "返回文档" : "编辑 Markdown")}
            </button>
          )}
        </nav>
      )}
      {deck && page ? (
        <section className="web-deck-editor">
          {settings && (
            <div className="demo-page-settings">
              <select
                aria-label={uiText("页面布局")}
                value={page.layout}
                onChange={(e) =>
                  patch({ layout: e.target.value as DeckPage["layout"] })
                }
              >
                {deckLayouts.map((l, i) => (
                  <option key={l} value={l}>
                    {uiText(layoutNames[i])}
                  </option>
                ))}
              </select>
              {(["background", "primary", "textColor"] as const).map(
                (key, i) => (
                  <label key={key}>
                    {uiText(["背景", "主色", "文字"][i])}
                    <input
                      type="color"
                      aria-label={uiText(["页面背景色", "页面主色", "页面文字色"][i])}
                      value={page[key]}
                      onChange={(e) => patch({ [key]: e.target.value })}
                    />
                  </label>
                ),
              )}
            </div>
          )}
          <div className="deck-editor-body">
            <aside>
              <button
                disabled={deck.pages.length >= 20}
                onClick={() => {
                  const next = {
                    ...page,
                    id: crypto.randomUUID(),
                    title: uiText("新页面"),
                    body: "",
                    notes: "",
                    photoIds: [],
                  };
                  change({
                    kind: "slides",
                    deck: { ...deck, pages: [...deck.pages, next] },
                  });
                  setPageIndex(deck.pages.length);
                }}
              >{uiText("添加页面")}</button>
              {deck.pages.map((p, i) => (
                <button
                  key={p.id}
                  aria-label={`第 ${i + 1} 页 ${p.title}`}
                  className={i === index ? "active" : ""}
                  onClick={() => setPageIndex(i)}
                >
                  <small>{i + 1}</small>
                  <Slide page={p} materials={materials} />
                </button>
              ))}
              <div className="deck-page-actions">
                {[-1, 1].map((offset) => (
                  <button
                    key={offset}
                    aria-label={uiText(offset < 0 ? "页面上移" : "页面下移")}
                    disabled={
                      index + offset < 0 || index + offset >= deck.pages.length
                    }
                    onClick={() => {
                      const pages = [...deck.pages];
                      [pages[index], pages[index + offset]] = [
                        pages[index + offset],
                        pages[index],
                      ];
                      change({ kind: "slides", deck: { ...deck, pages } });
                      setPageIndex(index + offset);
                    }}
                  >
                    {offset < 0 ? (
                      <I.ChevronUp size={16} />
                    ) : (
                      <I.ChevronDown size={16} />
                    )}
                  </button>
                ))}
                <button
                  aria-label={uiText("删除页面")}
                  disabled={deck.pages.length < 2}
                  onClick={() =>
                    change({
                      kind: "slides",
                      deck: {
                        ...deck,
                        pages: deck.pages.filter((p) => p.id !== page.id),
                      },
                    })
                  }
                >
                  <I.Trash2 size={16} />
                </button>
              </div>
            </aside>
            <main>
              <div className="deck-canvas-scroll">
                <div
                  className="deck-canvas-scale"
                  style={{ width: zoom + "%" }}
                >
                  <Slide
                    key={page.id}
                    page={page}
                    materials={materials}
                    change={patch}
                  />
                </div>
              </div>
              <textarea
                className="deck-notes"
                aria-label={uiText("本页讲稿")}
                value={page.notes}
                onChange={(e) => patch({ notes: e.target.value })}
              />
            </main>
          </div>
          <footer className="deck-editor-bottom">
            <span>{uiLanguage() === "en" ? `Page ${index + 1} / ${deck.pages.length}` : `第 ${index + 1} 页 / 共 ${deck.pages.length} 页`}</span>
            <button aria-label={uiText("播放")} onClick={() => setPlaying(true)}>
              <I.PlayCircle size={20} />
            </button>
            <button
              aria-label={uiText("缩小画布")}
              disabled={zoom <= 50}
              onClick={() => setZoom(zoom - 10)}
            >
              −
            </button>
            <output>{zoom}%</output>
            <button
              aria-label={uiText("放大画布")}
              disabled={zoom >= 160}
              onClick={() => setZoom(zoom + 10)}
            >
              ＋
            </button>
          </footer>
        </section>
      ) : artifact.kind === "document" ? (
        <div className="wbf-scroll">
          <div className="wbf-content">
            <div className="wbf-text-page" ref={documentRoot}>
              {source ? (
                <textarea
                  aria-label={uiText("Markdown 源文档")}
                  value={artifact.markdown}
                  onChange={(e) =>
                    change(updateMarkdown(artifact,e.target.value))
                  }
                />
              ) : (
                <Markdown
                  doc={artifact}
                  point={id => {hovered.current = id;}}
                  select={setSelectedId}
                  selectedId={selectedId}
                  change={(markdown,id) => change(updateMarkdown(artifact,markdown,id))}
                />
              )}
            </div>
          </div>
        </div>
      ) : artifact.kind === "image" ? (
        <div className="wbf-image-preview demo-generated-image artifact-hover-host">
          <ArtifactHoverLabel />
          <input ref={replacement} type="file" hidden accept="image/png,image/jpeg,image/webp"
            onChange={async e=>{
              const input=e.currentTarget, file=input.files?.[0];
              input.value="";
              if(!file)return;
              try {
                if (!["image/png","image/jpeg","image/webp"].includes(file.type)) throw Error();
                const url=await imageData(file);
                const img=new Image();
                img.src=url;
                await img.decode();
                if (input===replacement.current) change({kind:"image",mime:file.type,data:url.split(",")[1]});
              } catch {setError("图片读取失败，请重新选择 PNG、JPEG 或 WebP 图片");}
            }}/>
          {artifact.hidden ? null : artifact.tint ? <TintedImage image={artifact}/> :
          <img data-artifact-part="image"
            src={`data:${artifact.mime};base64,${artifact.data}`}
            alt={artifact.title}
          />}
        </div>
      ) : null}
      {error && <p role="alert">{uiText(error)}</p>}
      {playing && page && deck && (
        <div className="deck-playback" role="dialog" aria-label={uiText("演示文稿放映")}>
          <Slide page={page} materials={materials} />
          <header>
            <b>{artifact.title}</b>
            <span>
              {index + 1} / {deck.pages.length}
            </span>
          </header>
          <footer>
            <button
              disabled={index === 0}
              onClick={() => setPageIndex(index - 1)}
            >{uiText("上一页")}</button>
            <button onClick={() => setPlaying(false)}>{uiText("退出放映")}</button>
            <button
              disabled={index === deck.pages.length - 1}
              onClick={() => setPageIndex(index + 1)}
            >{uiText("下一页")}</button>
          </footer>
        </div>
      )}
    </div>
  );
}
export function DemoTaskView({
  commandRef,
  draft,
  composer,
  onOpenLive,
  onStop,
  onRetry,
  onArtifact,
}: {
  commandRef: CommandRef;
  draft: DemoDraft;
  composer: ReactNode;
  onOpenLive: (request:string,file:string)=>void;
  onStop: (id: string) => void;
  onRetry: (request: DemoRequest) => void;
  onArtifact: (request: string, artifact: DemoArtifact) => void;
}) {
  const messages = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = messages.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [draft.requests[0]?.id]);
  const [selected, setSelected] = useState(""),
    [closed, setClosed] = useState(false);
  const files = draft.requests.flatMap((request) =>
    (request.artifacts || []).map((artifact) => ({ request, artifact })),
  );
  const chosen = files.find((f) => f.artifact.id === selected) || files[0];
  const newest = files[0]?.artifact.id;
  useEffect(() => {
    if (newest) {
      setSelected(newest);
      setClosed(false);
    }
  }, [newest]);
  return (
    <>
      <header className="demo-task-heading">
        <span>{draft.requests.at(-1)?.text.slice(0, 42) || uiText("新任务")}</span>
        {files.length > 0 && closed && (
          <button onClick={() => setClosed(false)}>
            <I.PanelRightOpen size={17} />{uiText("查看成果")}</button>
        )}
      </header>
      <div className="wb-task-layout">
        <section className="wb-task-chat">
          <div
            className="wb-messages"
            ref={messages}
            role="region"
            aria-label={uiText("发送的请求")}
          >
            {[...draft.requests].reverse().map((request) => (
              <article key={request.id} className="demo-task-turn">
                <div className="wb-message user">
                  <div className="wb-message-text">{request.text}</div>
                </div>
                <div className="demo-request-materials">
                  {request.captures?.filter(c=>c.kind==='recording').map(c=><div key={c.id} className="demo-snapshot-capture"><CaptureTile item={c}/></div>)}
                  {request.materials.map((m) => (
                    <AttachmentDownload key={m.id} material={m} />
                  ))}
                </div>
                <details className="demo-request-details">
                  <summary>{uiText("查看参数与发送记录（")}{draft.requests.length}）
                  </summary>
                  <dl>
                    {request.controls?.map(c=><div key={c.id}><dt>{controlLabel(c.kind,uiLanguage())} · {c.origin==='recommended'?'推荐 / Suggested':'用户指定 / User specified'}</dt><dd>{valueLabel(c,uiLanguage())}{['expert','skills','connectors'].includes(c.kind)?' · 演示选项 / Demo only':''}</dd></div>)}
                    {request.parameters.map((p) => (
                      <div key={p.id}>
                        <dt>
                          {p.scope === "全文" ? uiText("全文") : p.scope} · {uiText(p.role)}
                        </dt>
                        <dd>{p.value || p.label}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
                <div className="wb-message assistant">
                  <strong>
                    <img src="./assets/xiaoyi-work/logo.png" alt="" />
                    {uiText("小艺Work")}
                  </strong>
                  <div className="deck-job" role="status">
                    {request.status === "running" ? (
                      <>
                        <I.LoaderCircle size={17} className="demo-spin" />
                        {uiText(request.stage || "准备材料")}
                        <button onClick={() => onStop(request.id)}>{uiText("停止生成")}</button>
                      </>
                    ) : request.status === "complete" ? (
                      uiText("已生成，可打开预览和编辑。")
                    ) : request.status === "failed" ||
                      request.status === "stopped" ? (
                      <>
                        <p role="alert">
                          {uiText(request.error || "生成已停止，输入已保留。")}
                        </p>
                        <button onClick={() => onRetry(request)}>{uiText("重试生成")}</button>
                      </>
                    ) : (
                      <>
                        <span>{uiText("已保存的请求")}</span>
                        <button onClick={() => onRetry(request)}>{uiText("生成成果")}</button>
                      </>
                    )}
                  </div>
                  {(request.artifacts || []).map((a) => (
                    <button
                      className="wb-file-card"
                      key={a.id}
                      aria-label={uiText("打开 ") + a.title}
                      onClick={() => {
                        setSelected(a.id);
                        setClosed(false);
                      }}
                    >
                      <span className={"wb-file-symbol " + a.kind}>
                        <FileIcon kind={a.kind} />
                      </span>
                      <span>
                        {a.title}
                        <small>
                          {uiText(labels[a.kind])} ·{" "}
                          {a.kind === "slides" || a.kind === "prototype"
                            ? "HTML"
                            : a.kind === "document"
                              ? "Markdown"
                              : a.mime.split("/")[1].toUpperCase()}
                        </small>
                      </span>
                      <I.PanelRightOpen size={18} />
                    </button>
                  ))}
                  {!!request.artifacts?.length && (
                    <small className="demo-model-label">
                      {[...new Set(request.artifacts.map((a) => a.model))].join(
                        " · ",
                      )}
                    </small>
                  )}
                </div>
              </article>
            ))}
          </div>
          <div className="demo-task-compose">{composer}</div>
        </section>
        {chosen && !closed && (
          <aside
            className="wb-file-panel wbf-results wbf-replica-artifact"
            aria-label={uiText("成果预览")}
          >
            <div className="wb-preview-tabs" role="tablist">
              {files.map(({ artifact }) => (
                <div key={artifact.id}>
                  <button
                    role="tab"
                    aria-selected={chosen.artifact.id === artifact.id}
                    className={
                      chosen.artifact.id === artifact.id ? "active" : ""
                    }
                    onClick={() => setSelected(artifact.id)}
                  >
                    {artifact.title}
                  </button>
                </div>
              ))}
              <button aria-label={uiText("收起成果预览")} onClick={() => setClosed(true)}>
                <I.PanelRightClose size={16} />
              </button>
            </div>
            {chosen.artifact.liveDeck?.source === "generated" ? (
              <div className="wbf-document">
                <div className="wbf-file-meta">
                  <span><FileIcon kind={chosen.artifact.kind}/><b>{chosen.artifact.title}</b></span>
                  <VideoExport key={chosen.artifact.id} source={()=>deckMovie(chosen.artifact.title,chosen.artifact.liveDeck!,0)} disabled={chosen.request.status==="running"}/>
                  <button disabled={chosen.request.status==="running"}
                    onClick={()=>onOpenLive(chosen.request.id,chosen.artifact.id)}>
                    <I.Pencil size={16}/>Live Edit
                  </button>
                </div>
                <div className="ld-results-preview">
                  {chosen.artifact.liveDeck.pages.map(p=><SlideCanvas key={p.id} page={p} thumbnail/>)}
                </div>
              </div>
            ) : <ArtifactEditor
              commandRef={commandRef}
              key={chosen.artifact.id}
              artifact={chosen.artifact}
              materials={chosen.request.materials}
              onChange={(a) => onArtifact(chosen.request.id, a)}
            />}
          </aside>
        )}
      </div>
    </>
  );
}
