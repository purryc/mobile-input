import {
  createPoster,
  originalTitle,
  posterTaskName,
} from "../../../../packages/core/workbuddy-poster";
import type { DemoArtifact } from "../../../../packages/core/workbuddy-demo-generation";

import { drawInitialFeatureBadges } from "./feature-art";

export const assets = "./assets/xiaoyi-work/poster/";
export function titleLines(title: string) {
  if (title.includes("\n")) return title.split("\n");
  const comma = title.search(/[，,：:]/);
  if (comma > 0 && comma < title.length - 1)
    return [title.slice(0, comma + 1), title.slice(comma + 1)];
  const chars = Array.from(title);
  const mid = chars.length > 6 ? Math.ceil(chars.length / 2) : chars.length;
  return [chars.slice(0, mid).join(""), chars.slice(mid).join("")].filter(
    Boolean,
  );
}
export function titleSize(lines: string[]) {
  return Math.min(
    80,
    430 / Math.max(1, ...lines.map((s) => Array.from(s).length)),
  );
}

export async function generatePoster(
  prompt: string,
  signal: AbortSignal,
): Promise<DemoArtifact> {
  const poster = createPoster(prompt);
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 960;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("海报画布未能打开，请重试。");
  async function draw(name: string, x: number, y: number) {
    const response = await fetch(assets + name, { signal });
    if (!response.ok) throw Error("海报素材未能加载，请重试。");
    const bitmap = await createImageBitmap(await response.blob());
    try {
      ctx!.drawImage(bitmap, x, y);
    } finally {
      bitmap.close();
    }
  }
  await draw("poster-without-badges.png", 0, 0);
  drawInitialFeatureBadges(ctx, poster);
  const title = poster.title.entries[0].value;
  if (title !== originalTitle) {
    await draw("title-clean.png", 45, 126);
    const lines = titleLines(title),
      size = titleSize(lines);
    ctx.font = "900 " + size + 'px "PingFang SC", sans-serif';
    ctx.textBaseline = "top";
    lines.forEach((line, i) => {
      ctx.fillStyle = i ? "#d99da6" : "#3d3536";
      ctx.fillText(line, 45, 125 + i * 82, 430);
    });
  }
  signal.throwIfAborted();
  return {
    kind: "image",
    id: crypto.randomUUID(),
    title: posterTaskName,
    model: "fold-pc-template",
    poster,
    mime: "image/png",
    data: canvas.toDataURL("image/png").split(",")[1],
  };
}
