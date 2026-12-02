import { useEffect, useRef, useState } from "react";
import type { Refinement } from "../../../../packages/core/poster-adjustments";
type Request = { session: Refinement; color: string; value: string };
type Job = Request & { error?: string };

// Extend the studio key light across the print column on dark stock. A single
// broad wash avoids separate patches behind individual words or badges.
function lightForPrint(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  const sample = ctx.getImageData(
    Math.round(w * 0.2),
    Math.round(h * 0.18),
    1,
    1,
  ).data;
  const luminance = 0.213 * sample[0] + 0.715 * sample[1] + 0.072 * sample[2];
  if (luminance >= 155) return;
  const strength = Math.min(0.86, (175 - luminance) / 170);
  const light = ctx.createLinearGradient(0, 0, w * 0.92, h * 0.14);
  light.addColorStop(0, "rgba(244,240,244," + strength + ")");
  light.addColorStop(0.36, "rgba(240,235,237," + strength * 0.9 + ")");
  light.addColorStop(0.78, "rgba(236,230,233," + strength * 0.28 + ")");
  light.addColorStop(1, "rgba(236,230,233,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
}
// One request per mounted poster. Keep the old paper on screen until decoding succeeds.
export function useBackgroundGeneration(
  adopt: (job: Request, image: string) => void,
) {
  const active = useRef<AbortController | null>(null);
  const [job, setJob] = useState<Job>();
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  function stop() {
    active.current?.abort();
    active.current = null;
    setJob(undefined);
  }
  async function generate(request: Request) {
    active.current?.abort();
    const ctl = new AbortController();
    active.current = ctl;
    setJob(request);
    try {
      const res = await fetch("/api/workbuddy-demo/poster-background", {
        method: "POST",
        signal: ctl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          color: request.color,
          prompt: request.session.prompt,
        }),
      });
      const result = await res.json();
      if (!res.ok || !result.data)
        throw Error(result.error || "背景生成失败，请重试");
      const img = new Image();
      img.src = "data:" + result.mime + ";base64," + result.data;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 960;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error("无法读取新背景");
      const scale = Math.max(720 / img.width, 960 / img.height);
      ctx.drawImage(
        img,
        (720 - img.width * scale) / 2,
        (960 - img.height * scale) / 2,
        img.width * scale,
        img.height * scale,
      );
      lightForPrint(ctx);
      if (ctl.signal.aborted) return;
      adopt(request, canvas.toDataURL("image/webp", 0.9));
      setJob(undefined);
    } catch (e) {
      if (!ctl.signal.aborted)
        setJob({
          ...request,
          error: e instanceof Error ? e.message : "连接失败，请重试",
        });
    }
  }
  return { job, generate, stop };
}
