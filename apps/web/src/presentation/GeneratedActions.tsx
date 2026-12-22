import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Play, X } from "lucide-react";
import { slideValue, type LiveDeck } from "../../../../packages/core/live-deck";
import { SlideCanvas } from "./SlideCanvas";

// Copy the rendered objects, never concatenate model/user content into HTML.
function download(name: string, deck: LiveDeck, root: Element) {
  const doc = document.implementation.createHTMLDocument(name);
  const css = doc.createElement("style");
  css.textContent =
    "body{margin:0;background:#25272b;font-family:system-ui,sans-serif}html{scroll-snap-type:y mandatory}main>div{height:100dvh;display:grid;place-items:center;scroll-snap-align:start}section{position:relative;width:min(100vw,177.7778dvh);aspect-ratio:16/9;container-type:inline-size;overflow:hidden}section>div{position:absolute;display:flex;box-sizing:border-box;white-space:pre-wrap;overflow:auto;overflow-wrap:anywhere;font-size:var(--font)}h1,h2,p,ul{width:100%;font:inherit;min-width:0;margin:0;padding:0}ul{list-style-position:inside}img,svg{width:100%;height:100%}@media print{main>div{break-after:page} @page{size:16in 9in;margin:0}}";
  doc.head.append(css);
  const main = doc.createElement("main");
  doc.body.append(main);
  root.querySelectorAll(".ld-thumbnails .ld-paper").forEach((el, i) => {
    const page = deck.pages[i];
    const frame = doc.createElement("div");
    const section = doc.createElement("section");
    section.id = page.id;
    section.setAttribute(
      "aria-label",
      el.querySelector("h1")?.textContent || page.name,
    );
    section.style.background = (el as HTMLElement).style.background;
    el.querySelectorAll<HTMLElement>("[data-slide-object]").forEach((node) => {
      const item = node.cloneNode(true) as HTMLElement;
      item.id = page.id + "-" + node.dataset.slideObject;
      item.setAttribute(
        "aria-label",
        page.objects.find((o) => o.id === node.dataset.slideObject)!.label,
      );
      section.append(item);
    });
    frame.append(section);
    const speaker = page.objects.find(
      (o) => o.id === "notes" && !slideValue(o).hidden,
    );
    if (speaker) {
      const notes = doc.createElement("aside");
      notes.hidden = true;
      notes.id = page.id + "-notes";
      notes.textContent = slideValue(speaker).text ?? "";
      frame.append(notes);
    }
    main.append(frame);
  });
  const a = document.createElement("a");
  a.download = name.replace(/[\\/:*?"<>|]/g, "_") + ".html";
  a.href = URL.createObjectURL(
    new Blob(["<!doctype html>", doc.documentElement.outerHTML], {
      type: "text/html;charset=utf-8",
    }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function GeneratedActions({
  deck,
  index,
  name,
  onPlay,
}: {
  deck: LiveDeck;
  index: number;
  name: string;
  onPlay: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState<number>();
  const page = current === undefined ? undefined : deck.pages[current];
  const move = (delta: number) =>
    setCurrent((n) =>
      Math.max(0, Math.min(deck.pages.length - 1, (n ?? index) + delta)),
    );
  return (
    <div className="ld-actions">
      <button
        className="ld-button"
        aria-label="放映"
        title="放映"
        onClick={() => {
          onPlay();
          setCurrent(index);
          dialog.current?.showModal();
        }}
      >
        <Play size={17} />
      </button>
      <button
        className="ld-button"
        aria-label="下载 HTML"
        title="下载 HTML"
        onClick={(e) =>
          download(name, deck, e.currentTarget.closest(".ld-editor")!)
        }
      >
        <Download size={18} />
      </button>
      <dialog
        className="ld-show"
        aria-label="演示文稿放映"
        ref={dialog}
        onClose={() => setCurrent(undefined)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            move(e.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        {page && <SlideCanvas page={page} thumbnail />}
        <footer>
          <button
            className="ld-button"
            aria-label="上一张"
            onClick={() => move(-1)}
            disabled={!current}
          >
            <ChevronLeft />
          </button>
          {(current ?? 0) + 1} / {deck.pages.length}
          <button
            className="ld-button"
            aria-label="下一张"
            onClick={() => move(1)}
            disabled={current === deck.pages.length - 1}
          >
            <ChevronRight />
          </button>
          <button
            className="ld-button"
            aria-label="结束放映"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </footer>
      </dialog>
    </div>
  );
}
