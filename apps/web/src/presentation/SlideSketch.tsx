import { AuxiliaryPanel, ImageWidget, SketchWidget } from "@mobile-input/controls";
import { Minus, Pencil, Plus, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { columnIds, columnNames, inkBounds, scaleInk, type Ink } from "../../../../packages/core/slide-sketch";
import "./slide-sketch.css";

export type Spot = { pageId: string; x: number; y: number };

export function SlideSketch({
  owner,
  marker,
  dark,
  strokes,
  onChange,
  busy,
  onDone,
  onClose,
}: {
  owner: string;
  marker?: Spot;
  dark: boolean;
  strokes: Ink;
  onChange: (ink: Ink) => void;
  busy: boolean;
  onDone: () => void;
  onClose: () => void;
}) {
  const [zoom, setZoom] = useState(100);
  const layer = useRef<HTMLDivElement>(null);
  const [titlePin, setTitlePin] = useState<Pick<Spot, "x" | "y">>();
  useLayoutEffect(() => {
    if (marker || strokes.length) return;
    const host = layer.current?.parentElement;
    const title = host?.querySelector<HTMLElement>('.ld-paper [data-role="title"]');
    if (!host || !title) return;
    // A voice-only layout request has no pointer. Anchor to the visible
    // heading text, which can be much shorter than its bounding box.
    const locate = () => {
      const page = host.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(title.firstElementChild ?? title);
      const text = range.getBoundingClientRect();
      if (!text.width || !page.width || !page.height) return;
      const x = text.right + 40 < page.right ? text.right + 11 : text.left - 35;
      setTitlePin({
        x: Math.max(5, x - page.left) / page.width,
        y: Math.min(page.height - 5, Math.max(28, text.top + text.height / 2 + 11 - page.top)) / page.height,
      });
    };
    locate();
    const observer = new ResizeObserver(locate);
    observer.observe(host);
    observer.observe(title);
    return () => observer.disconnect();
  }, [marker, strokes.length]);
  const pin = marker ?? titlePin;
  const bounds = inkBounds(strokes);
  const extent = Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top);
  function resize(next: number) {
    onChange(scaleInk(strokes, next / zoom));
    setZoom(next);
  }
  return (
    <div ref={layer} className="ld-ink-layer input-controls-theme">
      {busy && <div className="ld-layout-progress" role="status">正在重新排版…</div>}
      {!strokes.length && pin && (
        <span
          className="ld-ink-pin"
          aria-label="画笔起点"
          style={{ left: pin.x * 100 + "%", top: pin.y * 100 + "%" }}
        >
          <Pencil size={15} />
        </span>
      )}
      <div className="ld-ink-tools" role="toolbar" aria-label="布局草图">
        <SketchWidget
          ownerId={owner}
          busy={busy}
          strokes={strokes}
          onActive={() => {}}
          legacyInk={dark ? { rgb: 0xffffff, zh: "白色", en: "White" } : undefined}
          onChange={(ink) => {
            setZoom(100);
            onChange(ink);
          }}
          onAdopt={onDone}
        />
        <div className="ld-zoom">
          <button
            disabled={busy || !strokes.length || zoom <= 30}
            aria-label="缩小草图"
            onClick={() => resize(zoom - 10)}
          >
            <Minus size={16} />
          </button>
          <output>{zoom}%</output>
          <button
            disabled={busy || !strokes.length || zoom >= 300 || extent * (zoom + 10) > zoom}
            aria-label="放大草图"
            onClick={() => resize(zoom + 10)}
          >
            <Plus size={16} />
          </button>
        </div>
        <button className="ld-cancel-ink" aria-label="取消绘制" onClick={onClose}>
          <X size={17} />
        </button>
      </div>
    </div>
  );
}

const presets = ["work-scene", "annotation", "fold-forms"].map(
  (name) => "./assets/xiaoyi-work/live-deck-" + name + ".png",
);

async function readPhoto(file: File) {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const canvas = document.createElement("canvas");
    const factor = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * factor));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * factor));
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

export function ColumnPictures({
  index,
  existing,
  onDone,
  onClose,
}: {
  index: number;
  existing: (string | undefined)[];
  onDone: (urls: string[]) => void;
  onClose: () => void;
}) {
  const [selected, select] = useState(index);
  const [urls, setUrls] = useState(() => presets.map((src, i) => existing[i] || src));
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(() => !existing.every(Boolean));
  useEffect(() => {
    if (!preparing) return;
    let active = true;
    const images = urls.map(src => {
      const image = new Image();
      image.src = src;
      return image.decode();
    });
    Promise.all([Promise.allSettled(images), new Promise(resolve => setTimeout(resolve, 1050))])
      .then(([results]) => {
        if (!active) return;
        setError(results.some(r => r.status === "rejected"));
        setPreparing(false);
      });
    return () => { active = false; };
  }, [preparing, urls]);
  const file = useRef<HTMLInputElement>(null);
  async function replace(photo: File) {
    setLoading(true);
    setError(false);
    try {
      const src = await readPhoto(photo);
      setUrls(urls.map((url, i) => (i === selected ? src : url)));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuxiliaryPanel title="图片选择" onClose={onClose}>
      <input
        hidden
        type="file"
        ref={file}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const photo = e.target.files?.[0];
          if (photo) void replace(photo);
          e.target.value = "";
        }}
      />
      <div className="ld-column-pictures">
        {preparing ? (
          <div className="ld-image-progress" role="status">
            <span>正在加载推荐图片…</span>
            <div aria-hidden="true"><i/><i/><i/></div>
          </div>
        ) : <ImageWidget
          busy={loading}
          project={{ sample: true }}
          suggestions={urls.map((thumbnail, i) => ({
            id: columnIds[i],
            label: columnNames[i],
            thumbnail,
            selected: selected === i,
          }))}
          onToggleSuggestion={(id) => {
            select(columnIds.indexOf(id));
            setError(false);
          }}
          onChoose={() => file.current?.click()}
          onDone={() => onDone(urls)}
          canReset={!loading && urls.some((src, i) => src !== presets[i])}
          onReset={() => {
            setUrls(presets);
            setError(false);
          }}
        />}
        {error && <div role="alert">图片无法读取，请换一张。</div>}
      </div>
    </AuxiliaryPanel>
  );
}
