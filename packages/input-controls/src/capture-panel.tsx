import {WidgetFooter, type WidgetResetProps} from "./widget-footer";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import {
  Camera,
  Square,
  Trash2,
  X,
  Play,
  RotateCcw,
} from "lucide-react";
import type { CaptureMaterial as DemoCapture } from "./types";
import { createPortal } from "react-dom";
import { useWidgetText, useWidgetEnvironment, useWidgetThemeStyle } from "./environment";

/**
 * Normalized rectangular crop coordinates in [0, 1] space.
 */
export type Crop = { x: number; y: number; w: number; h: number };

function isVideo(item: DemoCapture) {
  return item.kind === 'recording' || item.cameraMode === 'video';
}

/**
 * Computes a normalized bounding box from two pointer coordinates in [0, 1] space.
 * @param a Starting pointer coordinate.
 * @param b Current/ending pointer coordinate.
 * @returns Normalized Crop rectangle.
 */
export function normalizedCrop(
  a: { x: number; y: number },
  b: { x: number; y: number },
): Crop {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

/**
 * Renders the full-size media preview inside a modal or capture tile.
 * @param props.item Captured screenshot, scan, or recording material.
 */
function Preview({ item }: { item: DemoCapture }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(item.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [item.blob]);
  return isVideo(item) ? (
    <video controls playsInline src={url || undefined} aria-label={item.name} />
  ) : (
    <img src={url} alt={item.name} />
  );
}

/**
 * Renders a compact thumbnail for a confirmed capture material in the composer strip.
 * @param props.item Captured screenshot, scan, or recording material.
 */
function CaptureThumbnail({ item }: { item: DemoCapture }) {
  const [url, setUrl] = useState("");
  const [poster, setPoster] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(item.blob);
    setUrl(u);
    setPoster("");
    return () => URL.revokeObjectURL(u);
  }, [item.blob]);
  return (
    <div className="ic-demo-material-thumb">
      {isVideo(item) ? (
        <>
          <video
            style={{ display: poster ? "none" : undefined }}
            src={url || undefined}
            muted
            playsInline
            preload="auto"
            onLoadedMetadata={(e) => {
              e.currentTarget.currentTime = Math.min(
                0.05,
                e.currentTarget.duration || 0,
              );
            }}
            onSeeked={(e) => {
              const v = e.currentTarget;
              if (!v.videoWidth) return;
              const canvas = document.createElement("canvas");
              canvas.width = 216;
              canvas.height = 114;
              canvas.getContext("2d")!.drawImage(v, 0, 0, 216, 114);
              setPoster(canvas.toDataURL());
            }}
          />
          {poster && <img src={poster} alt="" />}
          <Play aria-hidden="true" size={22} />
        </>
      ) : (
        <img src={url || undefined} alt="" />
      )}
    </div>
  );
}

/**
 * Renders a capture material card in either the compact composer attachment bar or the panel list.
 * @param props.item Captured material metadata and Blob.
 * @param props.onRemove Optional callback to remove this material.
 * @param props.compact Whether to render the compact composer card variant.
 */
export function CaptureTile({
  item,
  onRemove,
  compact = false,
}: {
  item: DemoCapture;
  onRemove?: () => void;
  compact?: boolean;
}) {
  const uiText = useWidgetText();
  const { portalRoot } = useWidgetEnvironment();
  const themeStyle = useWidgetThemeStyle();
  const [preview, setPreview] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const closePreview = () => {
    setPreview(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  if (compact)
    return (
      <>
        <div className="ic-demo-material" data-capture-kind={item.kind}>
          <button type="button"
            ref={trigger}
            title={item.name}
            aria-label={uiText("查看 ") + item.name}
            onClick={() => setPreview(true)}
          >
            <CaptureThumbnail item={item} />
            <span>{item.name}</span>
          </button>
          {onRemove && (
            <button type="button"
              className="ic-demo-remove"
              aria-label={uiText("移除 ") + item.name}
              onClick={onRemove}
            >
              <X size={14} />
            </button>
          )}
        </div>
        {preview &&
          createPortal(
            <div
              className="input-controls-theme ic-demo-modal"
              style={themeStyle}
              role="dialog"
              aria-modal="true"
              aria-label={uiText("材料预览")}
              onKeyDown={(e) => {
                if (e.key === "Escape") closePreview();
              }}
            >
              <section>
                <header>
                  <b>{item.name}</b>
                  <button type="button"
                    autoFocus
                    aria-label={uiText("关闭预览")}
                    onClick={closePreview}
                  >
                    <X />
                  </button>
                </header>
                <Preview item={item} />
              </section>
            </div>,
            portalRoot ||
              trigger.current?.closest(".input-controls-theme") ||
              document.body,
          )}
      </>
    );
  return (
    <div className="ic-demo-capture-tile">
      <Preview item={item} />
      <span>
        {item.name}
        {item.duration ? ` · ${Math.round(item.duration)}s` : ""}
      </span>
      {onRemove && (
        <button type="button" aria-label={uiText("移除 ") + item.name} onClick={onRemove}>
          <Trash2 size={16} />
        </button>
      )}
    </div>
  );
}


import { browserCaptureAdapter, stopMedia, waitForFrame, type CaptureAdapter } from './capture-adapter';
export interface CapturePanelProps extends WidgetResetProps {
  ownerId?: string;
  /** Passive catalogs wait for interaction with the viewfinder or mode strip. */
  deferCameraUntilSelection?: boolean;
  /** Mount on a user gesture for a resolved screen intent. Omit to show the chooser. */
  screenIntent?: 'screenshot' | 'recording';
  /** Defaults to document scan. Video starts in preview and requires a separate recording action. */
  initialCameraMode?: DemoCapture['cameraMode'];
  onCancel?: () => void;
  mode: 'scanner' | 'capture';
  items: DemoCapture[];
  language: string;
  adapter?: CaptureAdapter;
  onAdd: (item: DemoCapture) => void;
  onRemove: (id: string) => void;
  onConfirm: () => void;
  onBusy?: (busy: boolean) => void;
}
/** Acquisition state is local. Pending and confirmed bytes remain controlled by the host. */
export function CapturePanel(props: CapturePanelProps) {
  const screenIntent = props.mode === 'capture' ? props.screenIntent : undefined;
  return <CaptureSession key={[props.ownerId, props.mode, screenIntent].join(':')} {...props} screenIntent={screenIntent}/>;
}
function CaptureSession({onReset, canReset, mode, screenIntent, initialCameraMode = 'scan', deferCameraUntilSelection = false, onCancel, items, language, adapter = browserCaptureAdapter, onAdd, onRemove, onConfirm, onBusy}: CapturePanelProps) {
  const t = (zh: string, en: string) => language === 'en' ? en : zh;
  const [phase, setPhase] = useState<'idle'|'loading'|'preview'|'recording'>(screenIntent ? 'loading' : 'idle');
  const [kind, setKind] = useState<'screenshot'|'recording'>(screenIntent ?? 'screenshot');
  const pendingScan = items.filter(item => item.kind === 'scanner' && !item.confirmed).at(-1);
  const [selectedMode, setCameraMode] = useState(pendingScan?.cameraMode ?? initialCameraMode);
  const [sourceRatio, setSourceRatio] = useState(16 / 9);
  const dialog = useRef<HTMLDialogElement>(null);
  const entry = useRef<HTMLButtonElement>(null);
  const screenActive = mode === 'capture' && phase !== 'idle';
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!screenActive || !element) return;
    element.showModal();
    return () => {
      if (element.open) element.close();
      requestAnimationFrame(() => entry.current?.focus({preventScroll: true}));
    };
  }, [screenActive]);
  const [crop, setCrop] = useState<Crop>({x:0,y:0,w:1,h:1});
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [screenReview, setReview] = useState<DemoCapture|null>(null);
  const frozen = mode === 'scanner' && phase === 'idle' ? pendingScan : undefined;
  const cameraMode = frozen ? frozen.cameraMode ?? 'scan' : selectedMode;
  const review = frozen ?? screenReview;
  const [stillRatio, setStillRatio] = useState<number>();
  const scanner = mode === 'scanner';
  const [reviewUrl, setReviewUrl] = useState('');
  const video = useRef<HTMLVideoElement>(null), image = useRef<HTMLImageElement>(null);
  const stream = useRef<MediaStream|null>(null), output = useRef<MediaStream|null>(null);
  const recorder = useRef<MediaRecorder|null>(null), abort = useRef<AbortController|null>(null);
  const epoch = useRef(0), live = useRef(true), raf = useRef(0), clock = useRef<ReturnType<typeof setInterval>|undefined>(undefined);
  const replacement = useRef<string|null>(null);
  const pointer = useRef<{x:number;y:number}|null>(null);
  const callbacks = useRef({onAdd,onRemove,onBusy,onConfirm}); callbacks.current = {onAdd,onRemove,onBusy,onConfirm};
  function release(update = true) {
    epoch.current++; pointer.current = null; abort.current?.abort(); abort.current = null;
    cancelAnimationFrame(raf.current); clearInterval(clock.current);
    const current = recorder.current; recorder.current = null;
    if (current) {
      current.onstop = current.ondataavailable = current.onerror = null;
      if (current.state !== 'inactive') current.stop();
    }
    if (video.current) video.current.srcObject = null;
    stopMedia(output.current); output.current = null; stopMedia(stream.current); stream.current = null;
    if (update && live.current) {setPhase('idle'); callbacks.current.onBusy?.(false);}
  }
  useEffect(() => {
    live.current = true;
    // Discard the first scheduled start when StrictMode replays this mount.
    if ((mode === 'capture' && screenIntent) || (mode === 'scanner' && !deferCameraUntilSelection && !pendingScan)) {
      const mountedEpoch = epoch.current;
      queueMicrotask(() => {
        if (live.current && epoch.current === mountedEpoch) void begin();
      });
    }
    const hide = () => { if (document.hidden && mode === 'scanner') release(); };
    const leave = () => release();window.addEventListener('pagehide',leave);
    document.addEventListener('visibilitychange', hide);
    return () => {live.current = false; release(false); callbacks.current.onBusy?.(false); document.removeEventListener('visibilitychange', hide);window.removeEventListener('pagehide',leave);};
  }, []);
  const reviewBlob = review?.blob;
  useEffect(() => {
    if (!reviewBlob) {setReviewUrl('');setStillRatio(undefined);return;}
    const url = URL.createObjectURL(reviewBlob);setReviewUrl(url);return () => URL.revokeObjectURL(url);
  }, [reviewBlob]);
  const videoReview = frozen && isVideo(frozen);
  async function begin(next = kind, replacing?: string) {
    release();replacement.current=replacing||null;setReview(null);setKind(next);setError('');setCrop({x:0,y:0,w:1,h:1});setPhase('loading');onBusy?.(true);
    const current = epoch.current;const controller = new AbortController();abort.current = controller;
    try {
      const acquired = await (mode === 'scanner' ? adapter.openCamera() : adapter.openScreen());
      if (!live.current || current !== epoch.current) {stopMedia(acquired);return;}
      if (scanner) acquired.getAudioTracks().forEach(track => track.stop());
      stream.current = acquired;
      // A synchronous host adapter can resolve before React mounts the viewfinder.
      // Wait for its ref without opening a second stream or touching a new owner.
      const deadline = performance.now() + 3000;
      while (!video.current && current === epoch.current && performance.now() < deadline) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      }
      if (current !== epoch.current) {stopMedia(acquired);return;}
      if (!video.current) throw new Error('Preview unavailable');
      video.current.srcObject = acquired;await video.current.play();await waitForFrame(video.current, controller.signal);
      if (current !== epoch.current) return;
      acquired.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
        if (current !== epoch.current) return;
        const rec = recorder.current;
        if (scanner) {
          release();
          setError(t('相机已断开，请重新连接后重试。', 'Camera disconnected. Reconnect and retry.'));
        } else if (rec?.state === 'recording') rec.stop();
        else release();
      }, {once:true}));
      setPhase('preview');
    } catch (cause) {
      if (current !== epoch.current || !live.current) return;
      release();
      if (mode === 'capture' && cause instanceof DOMException && cause.name === 'InvalidStateError') {
        setError(t('请回到此标签页，再试一次。','Return to this tab and try again.'));
      } else {
        setError(mode==='scanner'?t('无法打开摄像头，请检查权限后重试。','Unable to open the camera. Check permissions and retry.'):t('无法获取屏幕画面。请检查权限后重试。','Unable to acquire the screen. Check permissions and retry.'));
      }
    }
  }
  function point(e: PointerEvent<HTMLDivElement>) {const r=e.currentTarget.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};}
  function draw(canvas: HTMLCanvasElement) {
    const source = review ? image.current : video.current;
    if (!source) throw new Error('No frame');
    const width = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
    const height = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
    if (!width || !height) throw new Error('No frame');
    const croppedWidth = Math.max(1, Math.round(width * crop.w));
    const croppedHeight = Math.max(1, Math.round(height * crop.h));
    if (canvas.width !== croppedWidth) canvas.width = croppedWidth;
    if (canvas.height !== croppedHeight) canvas.height = croppedHeight;
    canvas.getContext('2d')!.drawImage(source,width*crop.x,height*crop.y,width*crop.w,height*crop.h,0,0,canvas.width,canvas.height);
  }
  async function capture(confirmAfterCrop = false) {
    const current=epoch.current;
    try {
      const canvas=document.createElement('canvas');draw(canvas);
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!live.current || current!==epoch.current)return;
      if (!blob) throw new Error('No image data');
      const oldId = review?.id ?? replacement.current;
      const type = mode === 'scanner' ? 'scanner' : 'screenshot';
      const photo = mode === 'scanner' && cameraMode === 'photo';
      callbacks.current.onAdd({
        id: crypto.randomUUID(), kind: type,
        ...(mode === 'scanner' ? {cameraMode} : {}),
        name: review ? review.name.replace(/\.[^.]+$/, '') + '.png' : (photo ? 'photo.png' : type + '.png'),
        blob, size: blob.size, confirmed: false,
      });
      if(oldId)callbacks.current.onRemove(oldId);replacement.current=null;
      setReview(null);fullFrame();release();
      if (confirmAfterCrop) callbacks.current.onConfirm();
    }catch{if(current!==epoch.current || !live.current)return;if (scanner) release();setError(t('没有可用画面，请重试。','No usable frame. Please retry.'));}
  }
  function record() {
    if (phase !== 'preview' || recorder.current || !stream.current) return;
    const current = epoch.current;
    const failed = () => {
      if (current !== epoch.current) return;
      release();
      setError(scanner ? t('录像失败，请重试。','Video recording failed. Please retry.')
        : t('录屏失败，请重试。','Recording failed. Please retry.'));
    };
    try {
      // The camera has no crop. Keep native resolution and explicitly exclude audio.
      let frames: MediaStream;
      if (scanner) {
        frames = new MediaStream(stream.current.getVideoTracks());
      } else {
        const canvas = document.createElement('canvas');
        draw(canvas);
        frames = output.current = canvas.captureStream(24);
        const paint = () => {
          if (current !== epoch.current) return;
          try { draw(canvas); } catch { failed(); return; }
          raf.current = requestAnimationFrame(paint);
        };
        raf.current = requestAnimationFrame(paint);
      }
      const chunks: Blob[] = [];
      const instance = new MediaRecorder(frames);
      recorder.current = instance;
      const started = performance.now();
      instance.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      instance.onerror = failed;
      instance.onstop = () => {
        if (!live.current || current !== epoch.current) return;
        if (!chunks.length) { failed(); return; }
        const mime = instance.mimeType || chunks[0].type || 'video/webm';
        const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
        const blob = new Blob(chunks, {type: mime});
        callbacks.current.onAdd({
          id: crypto.randomUUID(),
          ...(scanner ? {kind:'scanner', cameraMode:'video'} as const : {kind:'recording'} as const),
          name: (scanner ? 'camera.' : 'recording.') + ext,
          blob, size: blob.size, duration: (performance.now() - started) / 1000, confirmed: false,
        });
        if (replacement.current) callbacks.current.onRemove(replacement.current);
        replacement.current = null;
        release();
      };
      instance.start(250);
      setPhase('recording');
      setElapsed(0);
      clock.current = setInterval(() => {
        const seconds = Math.floor((performance.now() - started) / 1000);
        setElapsed(seconds);
        if (seconds >= 60 && instance.state === 'recording') instance.stop();
      }, 250);
    } catch {
      release();
      setError(scanner ? t('当前浏览器无法录像，请切换浏览器或选择拍照。','Video recording unavailable. Try another browser or use Photo.')
        : t('当前浏览器无法录屏，请重试或使用支持录屏的浏览器。','Recording unavailable. Retry with a supported browser.'));
    }
  }
  const visible = items.filter(item => screenIntent ? item.kind === screenIntent
    : mode === 'scanner' ? item.kind === 'scanner' : item.kind !== 'scanner');
  const fullFrame = () => setCrop({x: 0, y: 0, w: 1, h: 1});
  const cancel = () => {
    release();
    setReview(null);
    if (!review && onCancel) onCancel();
    else requestAnimationFrame(() => entry.current?.focus({preventScroll: true}));
  };
  function changeCameraMode(next: NonNullable<DemoCapture['cameraMode']>) {
    if (next === cameraMode && (phase !== 'idle' || frozen)) return;
    replacement.current = null;
    setCameraMode(next);
    // A mode click can arrive before the first camera request commits its loading state.
    // Share that in-flight request; only an active recording must be discarded.
    if (phase === 'recording' || !abort.current) void begin();
    fullFrame();
    pointer.current = null;
  }
  const canCrop = !scanner || cameraMode === 'scan';
  const videoMode = scanner && cameraMode === 'video';
  const recording = phase === 'recording';
  function restoreModeFocus() {
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) entry.current?.focus({preventScroll: true});
    });
  }
  function stopRecording() {
    if (recorder.current?.state === 'recording') recorder.current.stop();
  }
  const hasCrop = crop.w < 1 || crop.h < 1;
  const cameraWaiting = mode === 'scanner' && phase === 'loading';
  const viewportContent = <div className={scanner ? "ic-scanner-image-area" : "ic-demo-capture-viewport"}
    style={screenActive || scanner ? {'--ic-source-aspect': (frozen && stillRatio) || sourceRatio} as CSSProperties : undefined}
    onPointerDown={event => {
      if (!canCrop || phase === 'recording' || phase === 'loading') return;
      event.preventDefault();
      pointer.current = point(event);
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      if (!pointer.current) return;
      const box = normalizedCrop(pointer.current, point(event));
      if (box.w > .02 && box.h > .02) setCrop(box);
    }}
    onPointerUp={() => {pointer.current = null;}} onPointerCancel={() => {pointer.current = null;}}>
    {videoReview && <video controls playsInline aria-label={frozen.name} src={reviewUrl || undefined}
      onLoadedMetadata={event => {
        const {videoWidth, videoHeight} = event.currentTarget;
        if (videoWidth && videoHeight) setStillRatio(videoWidth / videoHeight);
      }}/>}
    {review && !videoReview && <img draggable={false} ref={image} src={reviewUrl || undefined} onLoad={event => {
      const img = event.currentTarget;
      if (img.naturalWidth) setStillRatio(img.naturalWidth / img.naturalHeight);
    }} alt={scanner ? review.name : t('裁剪预览','Crop preview')}/>}
    <video ref={video} muted playsInline onResize={event => {
      const {videoWidth, videoHeight} = event.currentTarget;
      if (videoWidth && videoHeight) setSourceRatio(videoWidth / videoHeight);
    }} style={{display: review ? 'none' : 'block'}}/>
    {cameraWaiting && <span className="ic-camera-status" role="status">{t('正在等待画面…','Waiting for video…')}</span>}
    {canCrop && (!scanner || hasCrop) && !cameraWaiting && <div className="ic-demo-crop-box" style={{left:crop.x*100+'%',top:crop.y*100+'%',width:crop.w*100+'%',height:crop.h*100+'%'}}/>}
  </div>;
  const viewport = scanner ? <div className="ic-demo-capture-viewport ic-scanner-frame"
    style={{aspectRatio: sourceRatio}}>
    {viewportContent}
    {recording && <span className="ic-camera-clock" role="timer" aria-label={t('录像时长','Video duration')}>
      {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')} / 1:00
    </span>}
    {frozen && <button type="button" className="ic-camera-discard" aria-label={t('移除 ', 'Remove ') + frozen.name}
      onClick={() => { fullFrame(); setError(''); onRemove(frozen.id); restoreModeFocus(); }}>
      <X size={15} aria-hidden/>
    </button>}
  </div> : viewportContent;
  const cameraIdle = phase === 'idle' && !frozen;
  const cameraModes = ['photo', 'video', 'scan'] as const;
  const modeNames = {photo: t('拍照','Photo'), video: t('录像','Video'), scan: t('文档扫描','Document scan')};
  const swipe = useRef<{x: number; y: number} | null>(null);
  const shutterLabel = !videoMode ? t('拍摄', 'Capture')
    : recording ? t('停止录像', 'Stop recording') : t('开始录像', 'Start recording');
  const cameraView = scanner && <div className="ic-camera-view">
    {cameraIdle ? <div className="ic-camera-standby" style={{aspectRatio: sourceRatio}}>
      {error ? <>
        <p role="alert">{error}</p>
        <button type="button" onClick={() => void begin()}>{t('重试','Retry')}</button>
      </> : <button type="button" className="ic-camera-start" aria-label={t('启动取景','Start viewfinder')} onClick={() => void begin()}>
        <Camera size={26} strokeWidth={1.65} aria-hidden/>
      </button>}
    </div> : viewport}
    <div className="ic-demo-capture-modes" role="group" aria-label={t('相机模式','Camera mode')}
      onKeyDown={event => {
        const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
        if (!step || recording) return;
        event.preventDefault();
        const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        const next = (index + step + buttons.length) % buttons.length;
        buttons[next].focus({preventScroll: true});
        changeCameraMode(cameraModes[next]);
      }}
      onTouchStart={event => {
        const touch = event.touches[0];
        swipe.current = event.touches.length === 1 ? {x: touch.clientX, y: touch.clientY} : null;
      }}
      onTouchCancel={() => { swipe.current = null; }}
      onTouchEnd={event => {
        const start = swipe.current;
        swipe.current = null;
        if (!start || recording) return;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - start.x;
        if (Math.abs(dx) < 32 || Math.abs(dx) <= Math.abs(touch.clientY - start.y)) return;
        const next = cameraModes[cameraModes.indexOf(cameraMode) + (dx < 0 ? 1 : -1)];
        if (next) changeCameraMode(next);
      }}>
      {cameraModes.map(value => <button key={value} type="button" ref={cameraMode === value ? entry : undefined}
        aria-pressed={cameraMode === value} onClick={() => changeCameraMode(value)}>{modeNames[value]}</button>)}
    </div>
    <div className="ic-demo-capture-actions ic-camera-actions">
      {frozen ? <button className="ic-camera-retake" type="button" onClick={() => {
        setCameraMode(cameraMode);
        void begin('screenshot', frozen.id);
      }}>
        <RotateCcw size={18} aria-hidden/>
        {videoMode ? t('重新录像','Retake') : t('重新拍摄','Retake')}
      </button> : <button className="ic-camera-shutter" type="button" aria-label={shutterLabel}
        disabled={phase !== 'preview' && !recording}
        onClick={() => {
          if (recording) stopRecording();
          else if (videoMode) record();
          else void capture();
        }}/>}
      {recording && <button className="ic-camera-cancel" type="button" onClick={() => {
        release();
        restoreModeFocus();
      }}>{t('取消','Cancel')}</button>}
      {canCrop && hasCrop && <button className="ic-camera-full" type="button" onClick={fullFrame}>
        {t('完整画面','Full frame')}
      </button>}
    </div>
  </div>;
  const otherPending = scanner ? visible.filter(item => !item.confirmed && item !== frozen && item.id !== replacement.current) : [];
  return <div className="ic-demo-capture-panel" data-mode={mode} data-camera-mode={mode === 'scanner' ? cameraMode : undefined} data-phase={frozen ? 'frozen' : phase}>
    {mode === 'capture' && !screenIntent && !review && !screenActive && <div className="ic-demo-capture-modes">
      <button ref={kind === 'screenshot' ? entry : undefined} type="button" onClick={() => void begin('screenshot')}>{t('截图','Screenshot')}</button>
      <button ref={kind === 'recording' ? entry : undefined} type="button" onClick={() => void begin('recording')}>{t('录屏','Recording')}</button>
    </div>}
    {screenIntent && phase === 'idle' && !review &&
      (error || !visible.some(item => !item.confirmed)) &&
      <div className="ic-demo-capture-actions"><button ref={entry} type="button" onClick={() => void begin(screenIntent)}>
        {error ? t('重试','Retry') : screenIntent === 'recording' ? t('录屏','Recording') : t('截图','Screenshot')}
      </button></div>}
    {screenActive && <dialog ref={dialog} className="ic-screen-workspace" aria-label={t('屏幕选区','Screen selection')}
      onCancel={event => {event.preventDefault(); cancel();}}
      onKeyDownCapture={event => {if (event.key === 'Escape') {event.preventDefault(); event.stopPropagation(); cancel();}}}>
      <div className="ic-screen-toolbar" role="toolbar" aria-label={t('屏幕捕获','Screen capture')}>
        {phase !== 'recording' ? <>
          {!screenIntent && <>
            <button type="button" aria-pressed={kind === 'screenshot'} onClick={() => setKind('screenshot')}>{t('截图','Screenshot')}</button>
            <button type="button" aria-pressed={kind === 'recording'} onClick={() => setKind('recording')}>{t('录屏','Recording')}</button>
          </>}
          <button type="button" disabled={phase !== 'preview'} onClick={fullFrame}>{t('完整画面','Full frame')}</button>
          <button type="button" className="ic-screen-primary" disabled={phase !== 'preview'} onClick={() => kind === 'recording' ? record() : void capture()}>
            {kind === 'recording' ? t('开始录屏','Start recording') : t('开始截屏','Take screenshot')}
          </button>
        </> : <button type="button" className="ic-screen-primary" onClick={stopRecording}><Square size={16}/>{t('停止','Stop')} · {elapsed}s / 60s</button>}
        <button type="button" onClick={cancel}>{t('取消','Cancel')}</button>
      </div>
      <div className="ic-screen-source">{viewport}</div>
      {phase === 'loading' && <p role="status">{t('正在等待共享画面…','Waiting for the shared screen…')}</p>}
      {error && <p role="alert">{error}</p>}
    </dialog>}
    {scanner ? cameraView : !screenActive && screenReview && <>
      {viewport}
      <div className="ic-demo-capture-actions">
        <button className="ic-widget-confirm" type="button" onClick={() => void capture()}>{t('保存裁剪','Save crop')}</button>
        {hasCrop && <button type="button" onClick={fullFrame}>{t('完整画面','Full frame')}</button>}
        <button type="button" onClick={cancel}>{t('取消','Cancel')}</button>
      </div>
    </>}
    {otherPending.length > 0 && <div className="ic-camera-pending ic-demo-materials">
      {otherPending.map(item => <CaptureTile compact key={item.id} item={item} onRemove={() => onRemove(item.id)}/>)}
    </div>}
    {!screenActive && error && !(scanner && cameraIdle) && <p role="alert">{error}</p>}
    {!scanner && !!visible.length&&<div className="ic-demo-capture-items">{visible.map(item=><section key={item.id}><CaptureTile item={item} onRemove={()=>onRemove(item.id)}/>{!item.confirmed&&item.kind!=='recording'&&<div><button type="button" disabled={mode==='capture' && phase!=='idle'} onClick={()=>{release();setReview(item);setCrop({x:0,y:0,w:1,h:1});}}>{t('裁剪','Crop')}</button><button type="button" disabled={mode==='capture' && phase!=='idle'} onClick={()=>{void begin('screenshot',item.id);}}>{t('重拍','Retake')}</button></div>}<small>{item.confirmed?t('已确认','Confirmed'):t('待确认','Awaiting confirmation')}</small></section>)}</div>}
    {!screenActive && <WidgetFooter confirmRef={screenIntent && visible.some(item=>!item.confirmed) ? entry : undefined}
      onReset={() => {release();setReview(null);setError('');fullFrame();setCameraMode(initialCameraMode);
        if(onReset)onReset();else visible.filter(item=>!item.confirmed).forEach(item=>onRemove(item.id));}}
      canReset={Boolean(canReset || review || cameraMode!==initialCameraMode || visible.some(item=>!item.confirmed) || error || phase==='preview' || recording)}
      disabled={!visible.some(item=>!item.confirmed) || Boolean(screenReview) || phase==='loading' || recording || (scanner && phase==='preview')}
      onConfirm={() => {if (frozen && hasCrop) void capture(true); else {release();onConfirm();}}} confirmLabel={t('确认材料','Confirm materials')}/>}
  </div>;
}
