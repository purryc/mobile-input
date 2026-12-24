import { useEffect, useRef, useState } from "react";
import { AuxiliaryPanel, type CaptureMaterial } from "@mobile-input/controls";
import { DemoScanner } from "../workbuddy-demo-scanner";
import type { SlideBox, SlideValue } from "../../../../packages/core/live-deck";

export function FlowScanner({ owner, bounds, onClose, onAdopt, onReading }: {
  owner: string;
  bounds: SlideBox;
  onClose: () => void;
  onReading: (reading: boolean) => void;
  onAdopt: (value: Partial<SlideValue>) => void;
}) {
  const [pending, setPending] = useState<CaptureMaterial>();
  // Crop can call onAdd and onConfirm within the same callback.
  const latest = useRef<CaptureMaterial | undefined>(undefined);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const reader = useRef<AbortController | undefined>(undefined);
  const request = useRef(0);
  useEffect(() => () => { request.current++; reader.current?.abort(); }, []);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing && !e.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onClose]);

  function replace(item?: CaptureMaterial) {
    request.current++;
    latest.current = item;
    setPending(item);
    setError("");
  }

  async function confirm() {
    const item = latest.current;
    if (!item || reader.current) return;
    const controller = new AbortController();
    reader.current = controller;
    setReading(true);
    onReading(true);
    const ticket = ++request.current;
    try {
      const bitmap = await createImageBitmap(item.blob);
      try {
        if (request.current !== ticket) return;
        // Bound the stored raster while preserving the entire cropped sheet.
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        let flowNodes: string[] | undefined;
        try {
          const body = await new Promise<Blob | null>(resolve=>canvas.toBlob(resolve,"image/png"));
          if (body && !controller.signal.aborted) {
            const response = await fetch("/api/workbuddy-demo/slide-flow", {method:"POST", body, signal:controller.signal});
            if (response.ok) {
              const {nodes} = await response.json();
              if (Array.isArray(nodes) && nodes.length>=2 && nodes.length<=6 && nodes.every(n=>typeof n==="string")) flowNodes=nodes;
            }
          }
        } catch { /* Retain the scan when recognition is unavailable. */ }
        if (request.current !== ticket || controller.signal.aborted) return;
        const fit = Math.min(bounds.width / canvas.width, bounds.height / canvas.height);
        const width = canvas.width * fit, height = canvas.height * fit;
        onAdopt({
          src: canvas.toDataURL("image/webp", 0.95), hidden: false,
          imageWidth: canvas.width, imageHeight: canvas.height,
          outline: undefined, imageViewport: undefined, flowNodes,
          box: flowNodes ? bounds : {x:bounds.x + (bounds.width-width)/2, y:bounds.y + (bounds.height-height)/2, width, height},
        });
      } finally {
        bitmap.close();
      }
    } catch {
      if (request.current === ticket) setError("图片无法读取，请重新拍摄或导入。");
    } finally {
      reader.current = undefined;
      if (request.current === ticket) {setReading(false);onReading(false);}
    }
  }

  return <AuxiliaryPanel title="拍照 / 文档扫描" onClose={onClose}>
    {reading ? <div className="ld-reading" role="status">正在识别手写流程…</div> : <DemoScanner ownerId={owner} initialCameraMode="scan" language="zh-CN"
      items={pending ? [pending] : []}
      onAdd={replace}
      onRemove={id => { if (latest.current?.id === id) replace(); }}
      onCancel={onClose}
      onConfirm={confirm}
    />}
    {!reading && <small>确认后将扫描图发送至 OpenAI 识别流程。</small>}
    {error && <p role="alert">{error}</p>}
  </AuxiliaryPanel>;
}
