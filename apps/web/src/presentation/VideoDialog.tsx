import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Download,
  FileVideo,
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  Pencil,
  Play,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { uiText as tr, uiLanguage } from "../i18n";
import { paint, snapshot, exportMovie, type Scene } from "./video-render";
import type { Movie } from "./VideoExport";

const colors = ["#f29e24", "#ec505a", "#955bea", "#3180f0", "#10a78e", "#1a212e"];
const clock = (n: number) =>
  [Math.floor(n / 60), Math.floor(n % 60)].map((v) => String(v).padStart(2, "0")).join(":");
function Options({
  label,
  value,
  items,
  change,
}: {
  label: string;
  value: string;
  items: string[];
  change: (s: string) => void;
}) {
  return (
    <div className="vx-options" role="group" aria-label={tr(label)}>
      {items.map((item) => (
        <button key={item} aria-pressed={value === item} onClick={() => change(item)}>
          {tr(item)}
        </button>
      ))}
    </div>
  );
}
function Select({
  label,
  value,
  items,
  change,
}: {
  label: string;
  value: string;
  items: [string, string][];
  change: (s: string) => void;
}) {
  return (
    <label className="vx-select">
      <select aria-label={tr(label)} value={value} onChange={(e) => change(e.target.value)}>
        {items.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
      <ChevronDown size={16} />
    </label>
  );
}
function Slider({
  label,
  min,
  max,
  step,
  value,
  change,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  change: (n: number) => void;
}) {
  const fill = (100 * (value - min)) / (max - min || 1);
  return (
    <input
      type="range"
      aria-label={tr(label)}
      min={min}
      max={max}
      step={step}
      value={value}
      style={{
        background:
          "linear-gradient(to right,currentColor " +
          fill +
          "%,#dce6f3 " +
          fill +
          "%) center / 100% 4px no-repeat",
      }}
      onChange={(e) => change(e.target.valueAsNumber)}
    />
  );
}
function seconds(label: string, value: number, change: (n: number) => void, min = 0.1, max = 5) {
  return (
    <label className="vx-number">
      <input
        aria-label={tr(label)}
        type="number"
        step=".1"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          if (e.target.value && e.target.validity.valid) change(e.target.valueAsNumber);
        }}
      />
      {tr("秒")}
    </label>
  );
}
export default function VideoDialog({ movie, close }: { movie: Movie; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    stage = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [scenes, setScenes] = useState<Scene[]>([]),
    [index, choose] = useState(movie.initial),
    [time, seek] = useState(0);
  const [playing, play] = useState(false),
    [full, expand] = useState(false),
    [captions, toggle] = useState(true),
    [mute, mutePreview] = useState(false);
  const [progress, report] = useState<number>(),
    [error, fail] = useState(""),
    [loading, load] = useState(0),
    [retry, restart] = useState(0);
  const [name, rename] = useState(movie.name.replace(/\.(pptx?|md|html?|docx?|png|jpe?g)$/i, ""));
  const [language, languageChange] = useState(uiLanguage());
  const tracks = useRef(new Map<string, Pick<Scene, "voice" | "duration" | "caption">[]>());
  const [decoding, setDecoding] = useState(false);
  const startFromBeginning = useRef(true);
  function changeLanguage(next: string) {
    play(false);
    tracks.current.set(
      language,
      scenes.map(({ caption, duration, voice }) => ({ caption, duration, voice })),
    );
    languageChange(next === "en" ? "en" : "zh-CN");
    const alternate = tracks.current.get(next);
    const list = scenes.map((s, i) => ({
      ...s,
      ...(alternate?.[i] ?? { voice: undefined, caption: "", duration: 5 }),
    }));
    setScenes(list);
    jump(index, list[index].duration * 0.5);
  }
  const abort = useRef<AbortController | null>(null),
    audio = useRef<AudioContext | null>(null);
  const rendering = progress !== undefined,
    scene = scenes[index],
    width = movie.portrait ? 720 : 1280,
    height = movie.portrait ? 1440 : 720;
  const duration = scenes.reduce((sum, s) => sum + s.duration, 0);
  const offset = scenes.slice(0, index).reduce((sum, s) => sum + s.duration, 0);
  const output =
    (name
      .trim()
      .replace(/[\\/:*?"<>|]/g, "_")
      .replace(/\.mp4$/i, "") || "Xiaoyi Work") + ".mp4";
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => {
      abort.current?.abort();
      void audio.current?.close();
      el.close();
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    async function prepare() {
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      const list: Scene[] = [];
      for (const [i, src] of movie.frames.entries()) {
        if (cancelled) return;
        const root = stage.current!.children[i] as HTMLElement;
        await src.prepare?.(root);
        if (cancelled) return;
        list.push(await snapshot(root, src.title, src.caption, src.labels, src.selected));
        if (cancelled) return;
        load(i + 1);
      }
      if (!list.length) throw Error();
      setScenes(list);
      seek(list[index].duration * 0.5);
    }
    prepare().catch(() => {
      if (!cancelled) fail("画面加载失败，请重试");
    });
    return () => {
      cancelled = true;
    };
  }, [movie, retry]);
  useLayoutEffect(() => {
    if (scene && canvas.current) paint(canvas.current, scene, time, captions);
  }, [scene, time, captions]);
  useEffect(() => {
    if (!playing || !scene) return;
    const start = performance.now() - time * 1000;
    let raf = 0,
      voice: AudioBufferSourceNode | undefined;
    if (scene.voice && audio.current && !mute && time < scene.voice.buffer.duration) {
      voice = audio.current.createBufferSource();
      voice.buffer = scene.voice.buffer;
      voice.connect(audio.current.destination);
      voice.start(0, time);
    }
    function tick(now: number) {
      const t = (now - start) / 1000;
      if (t >= scene.duration) {
        if (index === scenes.length - 1) {
          play(false);
          seek(scene.duration);
        } else {
          choose(index + 1);
          seek(0);
        }
      } else {
        seek(Math.max(0, t));
        raf = requestAnimationFrame(tick);
      }
    }
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      voice?.stop();
      voice?.disconnect();
    };
  }, [playing, index, scene, mute]);
  function jump(i: number, t = 0) {
    startFromBeginning.current = true;
    play(false);
    choose(i);
    seek(t);
  }
  function scrub(n: number) {
    for (const [i, s] of scenes.entries()) {
      if (n < s.duration || i === scenes.length - 1) {
        jump(i, n);
        startFromBeginning.current = false;
        return;
      }
      n -= s.duration;
    }
  }
  function patch(p: Partial<Scene>, i = index) {
    startFromBeginning.current = true;
    play(false);
    setScenes((list) => list.map((s, j) => (j === i ? { ...s, ...p } : s)));
    if (i === index)
      seek(
        Math.min(
          p.duration ?? scene.duration,
          Math.max(time, (p.at ?? scene.at) * 0.01 * (p.duration ?? scene.duration) + 0.1),
        ),
      );
  }
  async function addVoice(file: File) {
    play(false);
    fail("");
    setDecoding(true);
    try {
      if (file.size > 25000000) throw Error();
      const ctx = (audio.current ??= new AudioContext());
      const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
      if (!dialog.current) return;
      if (buffer.duration > 300) throw Error();
      patch(
        { voice: { name: file.name, buffer }, duration: Math.max(1, Math.ceil(buffer.duration * 10) / 10) },
        index,
      );
    } catch {
      fail("请导入可播放的音频，单段不超过 5 分钟、25 MB");
    } finally {
      setDecoding(false);
    }
  }
  async function save() {
    play(false);
    fail("");
    report(0);
    const job = (abort.current = new AbortController());
    try {
      const blob = await exportMovie(scenes, captions, job.signal, report);
      if (job.signal.aborted) return;
      const a = document.createElement("a");
      a.download = output;
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      if (!job.signal.aborted)
        fail(
          e instanceof Error && (e.message.startsWith("请使用") || e.message.includes("AAC"))
            ? e.message
            : "导出失败，请使用新版 Chrome 重试",
        );
    } finally {
      if (dialog.current) report(undefined);
    }
  }
  const hasVoice = scenes.some((s) => s.voice);
  const minDuration = scene?.voice ? Math.max(1, Math.ceil(scene.voice.buffer.duration * 10) / 10) : 1;
  return (
    <dialog
      className="vx-dialog"
      ref={dialog}
      aria-label={tr("生成讲解视频")}
      data-full={full || undefined}
      onClick={(e) => {
        if (e.target === dialog.current && !rendering) close();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        if (full) expand(false);
        else close();
      }}
    >
      <div className="vx-sheet">
        <header>
          <Clapperboard size={23} />
          <b>{tr("生成讲解视频")}</b>
          <button aria-label={tr("关闭")} onClick={close}>
            <X size={22} />
          </button>
        </header>
        {!scene ? (
          <div className="vx-loading">
            {error ? (
              <>
                <span role="alert">{tr(error)}</span>
                <button
                  onClick={() => {
                    load(0);
                    fail("");
                    restart(retry + 1);
                  }}
                >
                  {tr("重试")}
                </button>
              </>
            ) : (
              <>
                <LoaderCircle />
                {tr("正在准备画面")} {loading} / {movie.frames.length}
              </>
            )}
            <div className="vx-stage" aria-hidden inert ref={stage}>
              {movie.frames.map((s, i) => (
                <div key={i} style={{ width, height }}>
                  {s.content}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <fieldset className="vx-body" disabled={rendering || decoding}>
              <section className="vx-left">
                <div className="vx-sequence">
                  <b>{tr("片段预览")}</b>
                  <Select
                    label="选择片段"
                    value={String(index)}
                    items={scenes.map((s, i) => [String(i), String(i + 1).padStart(2, "0") + "  " + s.title])}
                    change={(n) => jump(+n, scenes[+n].duration * 0.5)}
                  />
                  <button
                    disabled={!index}
                    aria-label={tr("上一片段")}
                    onClick={() => jump(index - 1, scenes[index - 1].duration * 0.5)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    disabled={index === scenes.length - 1}
                    aria-label={tr("下一片段")}
                    onClick={() => jump(index + 1, scenes[index + 1].duration * 0.5)}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <div className="vx-player">
                  <canvas ref={canvas} width={width} height={height} aria-label={scene.title} />
                  <div>
                    <button
                      aria-label={tr(playing ? "暂停" : "播放")}
                      onClick={() => {
                        void audio.current?.resume();
                        if (!playing) {
                          if (time >= scene.duration) jump(0);
                          else if (startFromBeginning.current) seek(0);
                          startFromBeginning.current = false;
                        }
                        play(!playing);
                      }}
                    >
                      {playing ? <Pause /> : <Play fill="currentColor" />}
                    </button>
                    <span>{clock(offset + time)}</span>
                    <Slider
                      label="播放位置"
                      min={0}
                      max={duration}
                      step={0.01}
                      value={offset + time}
                      change={scrub}
                    />
                    <span>{clock(duration)}</span>
                    <button
                      disabled={!hasVoice}
                      aria-label={tr(mute ? "取消静音" : "静音")}
                      onClick={() => mutePreview(!mute)}
                    >
                      {mute ? <VolumeX /> : <Volume2 />}
                    </button>
                    <button aria-label={tr(full ? "退出全屏" : "全屏预览")} onClick={() => expand(!full)}>
                      {full ? <Minimize /> : <Maximize />}
                    </button>
                  </div>
                </div>
                <div className="vx-track">
                  <span>{tr("旁白")}</span>
                  <Select
                    label="旁白语言"
                    value={language}
                    items={[
                      ["zh-CN", tr("中文")],
                      ["en", tr("英文")],
                    ]}
                    change={changeLanguage}
                  />
                  <label className="vx-file">
                    <span>{scene.voice?.name || tr("导入音频")}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      aria-label={tr("导入旁白")}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void addVoice(file);
                      }}
                    />
                  </label>
                  {scene.voice && (
                    <button aria-label={tr("移除旁白")} onClick={() => patch({ voice: undefined })}>
                      <X size={16} />
                    </button>
                  )}
                  <span>{tr("同步字幕")}</span>
                  <button
                    className="vx-toggle"
                    role="switch"
                    aria-label={tr("同步字幕")}
                    aria-checked={captions}
                    onClick={() => toggle(!captions)}
                  />
                </div>
                <input
                  className="vx-caption"
                  disabled={!captions}
                  aria-label={tr("片段字幕")}
                  value={scene.caption}
                  placeholder={tr("片段字幕")}
                  onChange={(e) => patch({ caption: e.target.value })}
                />
              </section>
              <section className="vx-right">
                <div>
                  <span>{tr("高亮对象")}</span>
                  <div className="vx-target">
                    <Select
                      label="高亮对象"
                      value={scene.target}
                      items={[
                        ["", tr("无")],
                        ...scene.targets.map((o) => [o.id, o.name] as [string, string]),
                      ]}
                      change={(target) => patch({ target })}
                    />
                    <span>{tr("触发时点")}</span>
                    <label className="vx-number">
                      <input
                        aria-label={tr("触发时点")}
                        type="number"
                        min={0}
                        max={100}
                        value={scene.at}
                        onChange={(e) => patch({ at: Math.max(0, Math.min(100, Number(e.target.value))) })}
                      />
                      %
                    </label>
                  </div>
                </div>
                <div>
                  <span>{tr("高亮样式")}</span>
                  <Options
                    label="高亮样式"
                    value={scene.style}
                    items={["圈选", "方框", "下划线", "聚光"]}
                    change={(style) => patch({ style })}
                  />
                </div>
                <div>
                  <span>{tr("高亮颜色")}</span>
                  <div className="vx-colors">
                    {colors.map((color) => (
                      <button
                        key={color}
                        aria-label={color}
                        style={{ background: color }}
                        aria-pressed={color === scene.color}
                        onClick={() => patch({ color })}
                      >
                        {color === scene.color && <Check size={15} />}
                      </button>
                    ))}
                    <label>
                      {scene.color.toUpperCase()}
                      <Pencil size={13} />
                      <input
                        type="color"
                        aria-label={tr("自定义颜色")}
                        value={scene.color}
                        onChange={(e) => patch({ color: e.target.value })}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <span>{tr("文字标注")}</span>
                  <div className="vx-annotation">
                    <input
                      aria-label={tr("文字标注")}
                      placeholder={tr("添加标注")}
                      maxLength={36}
                      value={scene.label}
                      onChange={(e) => patch({ label: e.target.value })}
                    />
                    <Select
                      label="标注位置"
                      value={scene.side}
                      items={["左上方", "右上方", "左下方", "右下方"].map((s) => [s, tr(s)])}
                      change={(side) => patch({ side })}
                    />
                    <Select
                      label="标注箭头"
                      value={String(scene.arrow)}
                      items={[
                        ["false", tr("无箭头")],
                        ["true", tr("箭头")],
                      ]}
                      change={(a) => patch({ arrow: a === "true" })}
                    />
                  </div>
                </div>
                <hr />
                <div>
                  <span>{tr("镜头运动")}</span>
                  <Options
                    label="镜头运动"
                    value={scene.motion}
                    items={["固定", "平移", "拉近", "拉回"]}
                    change={(motion) => patch({ motion })}
                  />
                </div>
                <div>
                  <span>{tr("运动时长")}</span>
                  <div className="vx-params">
                    <Slider
                      label="调节运动时长"
                      min={0.1}
                      max={5}
                      step={0.1}
                      value={scene.seconds}
                      change={(seconds) => patch({ seconds })}
                    />
                    {seconds("运动时长", scene.seconds, (seconds) => patch({ seconds }))}
                  </div>
                </div>
                <div>
                  <span>{tr("入场动画")}</span>
                  <div className="vx-params">
                    <Select
                      label="入场动画"
                      items={["无", "从下向上", "从左向右", "淡入"].map((s) => [s, tr(s)])}
                      value={scene.enter}
                      change={(enter) => {
                        patch({ enter });
                        seek(0);
                        play(true);
                      }}
                    />
                    {seconds("入场时长", scene.reveal, (reveal) => patch({ reveal }))}
                  </div>
                </div>
                <div>
                  <span>{tr("片段时长")}</span>
                  <div className="vx-params">
                    <Slider
                      label="调节片段时长"
                      min={minDuration}
                      max={Math.max(30, scene.duration)}
                      step={0.1}
                      value={scene.duration}
                      change={(duration) => patch({ duration })}
                    />
                    {seconds("片段时长", scene.duration, (duration) => patch({ duration }), minDuration, 300)}
                  </div>
                </div>
              </section>
            </fieldset>
            {error && <div role="alert">{tr(error)}</div>}
            <footer>
              <FileVideo size={21} />
              <label className="vx-name">
                <input
                  aria-label={tr("文件名")}
                  disabled={rendering}
                  value={name}
                  maxLength={100}
                  onChange={(e) => rename(e.target.value)}
                />
                .mp4
                <Pencil size={14} />
              </label>
              <button onClick={() => (rendering ? abort.current?.abort() : close())}>
                {tr(rendering ? "停止导出" : "取消")}
              </button>
              <button className="vx-save" disabled={rendering || decoding} onClick={save}>
                {rendering ? (
                  <>
                    <LoaderCircle />
                    {progress}%
                  </>
                ) : (
                  <>
                    <Download size={18} />
                    {tr("导出视频")}
                  </>
                )}
              </button>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}
