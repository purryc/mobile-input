import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, RotateCcw, X } from "lucide-react";
import { slideValue, type LiveDeck } from "../../../../packages/core/live-deck";
import { SlideCanvas } from "./SlideCanvas";

// Preview never writes form values or navigation to the task or its history.
export function PrototypePreview({
  deck,
  index,
  onClose,
}: {
  deck: LiveDeck;
  index: number;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [stack, setStack] = useState([index]);
  const [values, setValues] = useState(new Map<string, string>());
  const [finished, setFinished] = useState(false);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const current = stack.at(-1)!;
  const page = deck.pages[current];
  const brand = slideValue(page.objects.find((o) => o.id === "brand")!);
  function restart() {
    setStack([0]);
    setValues(new Map());
    setFinished(false);
  }
  return (
    <dialog
      className="proto-preview"
      ref={dialog}
      aria-label="原型预览"
      onCancel={onClose}
    >
      <header>
        <button
          aria-label="后退"
          disabled={stack.length < 2}
          onClick={() => {
            setStack(stack.slice(0, -1));
            setFinished(false);
          }}
        >
          <ChevronLeft size={16} />
        </button>
        <b>{brand.hidden ? "原型" : brand.text}</b>
        <span>
          交互预览
          {page.prototype?.platform === "web" &&
            ` · ${current + 1} / ${deck.pages.length}`}
        </span>
        <button aria-label="重新开始" onClick={restart}>
          <RotateCcw size={16} />
        </button>
        <button onClick={onClose}>
          <X size={16} />
          返回编辑
        </button>
      </header>
      <main>
        <SlideCanvas
          key={page.id}
          page={page}
          interactive={{
            values,
            set: (key, value) => setValues(new Map(values).set(key, value)),
            advance: () => {
              const next = page.prototype!.destination - 1;
              if (next === current) {
                setFinished(true);
                return;
              }
              if (next === 0) return restart();
              setFinished(false);
              setStack([...stack, next]);
            },
          }}
        />
      </main>
      {finished && <footer role="status">已模拟点击，未提交数据</footer>}
    </dialog>
  );
}
