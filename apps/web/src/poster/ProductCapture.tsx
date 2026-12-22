import { useEffect, useRef, useState } from "react";

import { ScreenCaptureWidget } from "@mobile-input/controls";
import { Camera, Check, X } from "lucide-react";
import { workspaceCapture } from "../workbuddy-demo-workspace-capture";
import type { PosterSubject } from "../../../../packages/core/workbuddy-poster";

export function ProductCapture({
  onClose,
  onAdopt,
  onError,
  onReading,
  focusOnOpen,
  currentProduct,
}: {
  focusOnOpen: boolean;
  currentProduct?: string;
  onClose: () => void;
  onError: (message: string) => void;
  onReading?: (reading: boolean) => void;
  onAdopt: (value: PosterSubject) => void;
}) {
  const [browser, setBrowser] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [subjects, setSubjects] = useState<PosterSubject[]>([]);
  const [selected, setSelected] = useState(0);
  const job = useRef<AbortController | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  function report(message: string) {
    setError(message);
    onError(message);
  }
  function begin() {
    job.current?.abort();
    job.current = new AbortController();
    setError("");
    return job.current.signal;
  }
  useEffect(() => {
    if (focusOnOpen) close.current?.focus();
    return () => job.current?.abort();
  }, []);
  async function segment(blob: Blob) {
    const signal = begin();
    setBrowser(false);
    setBusy("正在识别产品主体…");
    onReading?.(true);
    try {
      const response = await fetch("/api/workbuddy-demo/poster-subjects", {
        method: "POST",
        signal,
        headers: { "Content-Type": "image/png" },
        body: blob,
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "识别失败，请重新框选。");
      signal.throwIfAborted();
      if (!result.length)
        throw Error("没有识别到主体，请缩小选区，只框住产品。");
      setSubjects(result);
      setSelected(0);
    } catch (e) {
      if (!signal.aborted) report((e as Error).message);
    } finally {
      if (!signal.aborted) {
        setBusy("");
        onReading?.(false);
      }
    }
  }
  async function native() {
    const signal = begin();
    setBusy("请框选产品");
    setSubjects([]);
    try {
      const result = await workspaceCapture.requestSystemCapture(
        undefined,
        signal,
      );
      signal.throwIfAborted();
      if (result.kind === "screenshot") await segment(result.blob);
      else if (result.kind === "cancelled") onClose();
      else {
        setBrowser(true);
        report("可使用浏览器选择共享画面后截图。");
      }
    } catch {
      if (!signal.aborted) report("截图未完成，请重试或使用浏览器截图。");
    } finally {
      if (!signal.aborted) setBusy("");
    }
  }
  return (
    <div className="pe-refinement pe-product-panel" data-owner="product">
      <section
        className="pe-capture"
        role="dialog"
        aria-label="截取产品图"
        onKeyDown={(e) => {
          if (e.key === "Escape" && !e.defaultPrevented) {
            e.stopPropagation();
            onClose();
          }
        }}
      >
        <header>
          <b>截取产品图</b>
          <button ref={close} aria-label="取消截图" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        {currentProduct && !subjects.length && <img className="pe-step-current-product" src={currentProduct} alt="当前产品图" />}
        {busy && <p role="status">{busy}</p>}
        {error && <p role="alert">{error}</p>}
        {!!subjects.length && (
          <>
            <div className="pe-subjects">
              {subjects.map((subject, i) => (
                <button
                  key={i}
                  aria-label={"主体 " + (i + 1)}
                  aria-pressed={i === selected}
                  onClick={() => setSelected(i)}
                >
                  <img src={subject.png} alt="" />
                </button>
              ))}
            </div>
            <div className="pe-actions">
              <button
                onClick={() => {
                  setSubjects([]);
                  setBrowser(false);
                }}
              >
                重新框选
              </button>
              <button onClick={() => onAdopt(subjects[selected])}>
                <Check size={15} />
                采用主体
              </button>
            </div>
          </>
        )}
        {!subjects.length && !busy && !browser && (
          <div className="pe-actions">
            <button onClick={() => void native()}>
              <Camera size={16} />
              系统截图
            </button>
            <button onClick={() => setBrowser(true)}>浏览器截图</button>
          </div>
        )}
        {browser && (
          <ScreenCaptureWidget
            screenIntent="screenshot"
            items={[]}
            language="zh"
            onAdd={(item) => void segment(item.blob)}
            onCancel={onClose}
            onRemove={() => {}}
            onConfirm={() => {}}
          />
        )}
      </section>
    </div>
  );
}
