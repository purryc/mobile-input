import { toCanvas } from "html-to-image";

export interface Focus {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Scene = {
  image: HTMLCanvasElement;
  targets: Focus[];
  title: string;
  target: string;
  style: string;
  color: string;
  label: string;
  side: string;
  arrow: boolean;
  at: number;
  motion: string;
  seconds: number;
  enter: string;
  reveal: number;
  duration: number;
  caption: string;
  voice?: { name: string; buffer: AudioBuffer };
};

export async function snapshot(
  root: HTMLElement,
  title: string,
  caption: string,
  labels: Map<string, string>,
  initial?: string,
): Promise<Scene> {
  const bounds = root.getBoundingClientRect();
  const targets: Focus[] = [];
  for (const el of root.querySelectorAll<HTMLElement>("[data-slide-object],[data-video-id]")) {
    const id = el.dataset.slideObject ?? el.dataset.videoId!;
    const name = labels.get(id);
    if (!name || el.classList.contains("ld-background") || el.dataset.transparent) continue;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    targets.push({
      id,
      name,
      x: rect.left - bounds.left,
      y: rect.top - bounds.top,
      w: rect.width,
      h: rect.height,
    });
  }
  await Promise.all(Array.from(root.querySelectorAll("img"), (img) => img.decode()));
  const image = await toCanvas(root, { pixelRatio: 1, skipFonts: true, backgroundColor: "#fff" });
  const target = targets.find((o) => o.id === initial) ?? targets.find((o) => o.id === "title") ?? targets[0];
  return {
    title,
    image,
    targets,
    caption,
    target: target?.id ?? "",
    style: "方框",
    color: "#f29e24",
    label: "",
    side: "左上方",
    arrow: false,
    at: 20,
    motion: "固定",
    seconds: 1.2,
    enter: "无",
    reveal: 0.6,
    duration: 5,
  };
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
function ease(t: number) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}

// One compositor for preview, scrubbing and encoded frames. Geometry is measured
// from the read-only render, never from a selected object or a sidebar thumbnail.
export function paint(canvas: HTMLCanvasElement, s: Scene, time: number, captions: boolean) {
  const c = canvas.getContext("2d")!,
    { width: w, height: h } = canvas;
  const target = s.targets.find((o) => o.id === s.target);
  const elapsed = time - Math.min(s.at * 0.01 * s.duration, s.duration - 1 / 30);
  const progress = ease(elapsed / s.seconds);
  const enter = s.enter === "无" ? 1 : ease(time / s.reveal);
  c.fillStyle = "#0e1629";
  c.fillRect(0, 0, w, h);
  c.save();
  if (captions && s.caption.trim()) {
    const k = (h - 70) / h;
    c.translate((w * (1 - k)) / 2, 4);
    c.scale(k, k);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
  }
  if (target) {
    const scale =
      s.motion === "固定"
        ? 1
        : 1 + 0.16 * (s.motion === "拉回" ? 1 - progress : s.motion === "平移" ? 1 : progress);
    const dx = clamp(w / 2 - (target.x + target.w / 2) * scale, w - w * scale, 0);
    const dy = clamp(h / 2 - (target.y + target.h / 2) * scale, h - h * scale, 0);
    const pan = s.motion === "平移" ? progress : 1;
    c.translate(dx * pan + ((w - w * scale) / 2) * (1 - pan), dy * pan + ((h - h * scale) / 2) * (1 - pan));
    c.scale(scale, scale);
  }
  c.globalAlpha = enter;
  c.translate(
    s.enter === "从左向右" ? -w * 0.06 * (1 - enter) : 0,
    s.enter === "从下向上" ? h * 0.08 * (1 - enter) : 0,
  );
  c.drawImage(s.image, 0, 0, w, h);
  if (target && elapsed >= 0) {
    const x = Math.max(3, target.x - 5),
      y = Math.max(3, target.y - 5);
    const b = Math.max(1, Math.min(w - 3, target.x + target.w + 5) - x),
      d = Math.max(1, Math.min(h - 3, target.y + target.h + 5) - y);
    c.strokeStyle = s.color;
    c.lineWidth = 4;
    c.lineCap = "round";
    c.beginPath();
    if (s.style === "圈选") c.ellipse(x + b / 2, y + d / 2, b * 0.51, d * 0.57, 0, 0, Math.PI * 2);
    else if (s.style === "下划线") {
      c.moveTo(x, y + d);
      c.lineTo(x + b, y + d);
    } else c.roundRect(x, y, b, d, 9);
    if (s.style === "聚光") {
      c.rect(-w, -h, w * 3, h * 3);
      c.fillStyle = "#0008";
      c.fill("evenodd");
    }
    c.stroke();
    if (s.label.trim()) {
      c.font = "bold 24px sans-serif";
      const lw = Math.min(w - 24, c.measureText(s.label).width + 24);
      const lx = clamp(s.side.startsWith("左") ? x : x + b - lw, 8, w - lw - 8);
      const below = s.side.includes("下") ? y + d + 60 < h || y < 60 : y < 60;
      const ly = clamp(below ? y + d + 14 : y - 54, 6, h - 46);
      c.fillStyle = s.color;
      c.beginPath();
      c.roundRect(lx, ly, lw, 40, 7);
      c.fill();
      if (s.arrow) {
        const ax = clamp(x + b / 2, lx + 14, lx + lw - 14),
          ay = below ? ly : ly + 40;
        c.beginPath();
        c.moveTo(ax - 10, ay);
        c.lineTo(ax, ay + (below ? -12 : 12));
        c.lineTo(ax + 10, ay);
        c.fill();
      }
      const n = parseInt(s.color.slice(1), 16);
      c.fillStyle =
        (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 149 ? "#111827" : "white";
      c.fillText(s.label, lx + 12, ly + 29, lw - 24);
    }
  }
  c.restore();
  if (captions && s.caption.trim()) {
    c.save();
    c.font = "500 30px sans-serif";
    c.textAlign = "center";
    const lines: string[] = [];
    let line = "";
    for (const ch of s.caption.trim().replace(/\s+/g, " ")) {
      if (c.measureText(line + ch).width > w * 0.88) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
    lines.push(line);
    const text = lines[Math.min(lines.length - 1, Math.floor((time / s.duration) * lines.length))];
    const len = c.measureText(text).width + 32;
    c.fillStyle = "#0e1629";
    c.beginPath();
    c.roundRect((w - len) / 2, h - 57, len, 49, 8);
    c.fill();
    c.fillStyle = "white";
    c.fillText(text, w / 2, h - 22);
    c.restore();
  }
}

export async function exportMovie(
  scenes: Scene[],
  captions: boolean,
  signal: AbortSignal,
  progress: (value: number) => void,
) {
  const {
    Output,
    Mp4OutputFormat,
    BufferTarget,
    CanvasSource,
    AudioBufferSource,
    canEncodeVideo,
    canEncodeAudio,
  } = await import("mediabunny");
  const canvas = document.createElement("canvas");
  canvas.width = scenes[0].image.width;
  canvas.height = scenes[0].image.height;
  const fps = 30,
    bitrate = 4_000_000;
  if (!(await canEncodeVideo("avc", { width: canvas.width, height: canvas.height, bitrate })))
    throw Error("请使用支持 H.264 编码的新版 Chrome 或 Safari 导出");
  const target = new BufferTarget();
  const movie = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new CanvasSource(canvas, { codec: "avc", bitrate });
  movie.addVideoTrack(video, { frameRate: fps });
  const audio = scenes.some((s) => s.voice)
    ? new AudioBufferSource({ codec: "aac", bitrate: 128000 })
    : undefined;
  if (audio) {
    if (!(await canEncodeAudio("aac", { sampleRate: 48000, numberOfChannels: 1 })))
      throw Error("浏览器不支持 AAC 编码，请更换浏览器或移除旁白");
    movie.addAudioTrack(audio);
  }
  signal.throwIfAborted();
  await movie.start();
  const total = scenes.reduce((a, s) => a + Math.round(s.duration * fps), 0);
  let frame = 0;
  try {
    for (const scene of scenes) {
      const count = Math.round(scene.duration * fps);
      if (audio) {
        const mix = new OfflineAudioContext(1, (count * 48000) / fps, 48000);
        if (scene.voice) {
          const voice = mix.createBufferSource();
          voice.buffer = scene.voice.buffer;
          voice.connect(mix.destination);
          voice.start();
        }
        await audio.add(await mix.startRendering());
      }
      for (let f = 0; f < count; f++) {
        signal.throwIfAborted();
        paint(canvas, scene, f / fps, captions);
        await video.add(frame / fps, 1 / fps, { keyFrame: f === 0 });
        frame++;
        if (frame % 10 === 0) {
          progress(Math.floor((100 * frame) / total));
          await new Promise((r) => setTimeout(r, 0));
        }
      }
    }
    signal.throwIfAborted();
    await movie.finalize();
    return new Blob([target.buffer!], { type: "video/mp4" });
  } catch (error) {
    await movie.cancel().catch(() => {});
    throw error;
  }
}
