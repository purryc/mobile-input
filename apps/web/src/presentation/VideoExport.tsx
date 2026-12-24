import { useState, type ReactNode, lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import { Play } from "lucide-react";
import { slideTargets, slideValue, type LiveDeck } from "../../../../packages/core/live-deck";
import { SlideCanvas } from "./SlideCanvas";
import { uiLanguage, uiText } from "../i18n";
import "./video-export.css";

const VideoDialog = lazy(() => import("./VideoDialog"));
export type FrameSource = {
  title: string;
  caption: string;
  labels: Map<string, string>;
  content: ReactNode;
  prepare?: (root: HTMLElement) => Promise<void>;
  selected?: string;
};
export type Movie = { name: string; frames: FrameSource[]; initial: number; portrait?: boolean };

export function deckMovie(name: string, deck: LiveDeck, initial: number, selected?: string): Movie {
  const frames = deck.pages.map((p, i) => {
    const targets = slideTargets(p),
      labels = new Map<string, string>();
    for (const obj of targets.items)
      labels.set(obj.id, targets.label(obj.id, uiLanguage() === "en") ?? obj.value.label);
    const copy = (role: string) => {
      const o = p.objects.find((o) => o.role === role && !slideValue(o).hidden);
      return o && slideValue(o).text;
    };
    const notes = p.objects.find((o) => o.id === "notes" && !slideValue(o).hidden);
    const title = copy("title")?.replace(/\s+/g, " ") || p.name;
    return {
      title,
      caption: (notes && slideValue(notes).text) || copy("subtitle") || title,
      labels,
      selected: i === initial ? selected : undefined,
      content: <SlideCanvas page={p} total={deck.pages.length} thumbnail />,
    };
  });
  return { name, frames, initial, portrait: deck.pages[0]?.prototype?.platform === "mini" };
}

export function VideoExport({
  source,
  onOpen,
  disabled,
}: {
  source: () => Movie;
  onOpen?: () => void;
  disabled?: boolean;
}) {
  const [movie, setMovie] = useState<Movie>();
  const label = uiText("播放与导出");
  return (
    <>
      <button
        type="button"
        className="vx-launch"
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={() => {
          const snapshot = source();
          onOpen?.();
          setMovie(snapshot);
        }}
      >
        <Play size={17} />
        <span>{label}</span>
      </button>
      {movie &&
        createPortal(
          <Suspense fallback={null}>
            <VideoDialog movie={movie} close={() => setMovie(undefined)} />
          </Suspense>,
          document.body,
        )}
    </>
  );
}
