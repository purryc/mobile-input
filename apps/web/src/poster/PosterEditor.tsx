import { useEffect, useRef, useState } from "react";
import {
  MessageSquare,
  Mic,
  Redo2,
  ScanLine,
  Square,
  Undo2,
} from "lucide-react";
import {
  BrowserDictation,
  type RecognitionEngine,
  type SpeechPhase,
} from "../../../../packages/core/workbuddy-demo-speech";
import {
  editClauses,
  editTarget,
  recordEdit,
  titleValue,
  type Poster,
  type PosterTarget,
  type PosterSubject,
} from "../../../../packages/core/workbuddy-poster";
import { PosterCanvas, productAnchor } from "./PosterCanvas";
import { ProductCapture } from "./ProductCapture";
import { IntentTag, tagTravelMs, type IntentFlight } from "./IntentTag";
import "./poster.css";

type Props = { poster: Poster; change: (fn: (p: Poster) => Poster) => void };
type Browser = Window & {
  SpeechRecognition?: new () => RecognitionEngine;
  webkitSpeechRecognition?: new () => RecognitionEngine;
};

export function PosterEditor({ poster, change }: Props) {
  const [chat, setChat] = useState(false),
    [words, setWords] = useState("");
  const [phase, setPhase] = useState<SpeechPhase>("idle"),
    [message, setMessage] = useState("");
  const [hover, setHover] = useState<PosterTarget>(),
    [hint, setHint] = useState<PosterTarget>();
  const [editing, setEditing] = useState(false),
    [productPrompt, setProductPrompt] = useState("");
  const [capture, setCapture] = useState(false),
    [flights, setFlights] = useState<IntentFlight[]>([]);
  const [pointerText, setPointerText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const arrival = useRef<ReturnType<typeof setTimeout>>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined),
    linger = useRef<ReturnType<typeof setTimeout>>(undefined);
  const epoch = useRef(0),
    flightId = useRef(0),
    speech = useRef<BrowserDictation | null>(null);
  const at = useRef<{ x: number; y: number } | undefined>(undefined),
    pointed = useRef<PosterTarget | undefined>(undefined),
    bound = useRef<PosterTarget | undefined>(undefined);
  const carry = useRef(""),
    incomplete = useRef<PosterTarget | undefined>(undefined);
  const handler = useRef<(text: string, voice: boolean) => void>(() => {});
  const typedPrefix = useRef("");
  const transcript = useRef(""),
    deliveredText = useRef("");
  const active = hover || hint;
  const subject = poster.product.entries[poster.product.index].value;

  useEffect(() => {
    const browser = window as Browser;
    const dictation = new BrowserDictation(
      () => {
        const Engine =
          browser.SpeechRecognition || browser.webkitSpeechRecognition;
        if (!Engine) throw Error("unavailable");
        return new Engine();
      },
      {
        phase: (next) => {
          setPhase(next);
          if (next === "idle" && deliveredText.current) {
            const tail = transcript.current.startsWith(deliveredText.current)
              ? transcript.current.slice(deliveredText.current.length)
              : transcript.current;
            setWords(carry.current + tail);
          }
        },
        error: setMessage,
        text: (text) => {
          transcript.current = text;
          setWords(typedPrefix.current + text);
          const last = editClauses(text).at(-1) || text;
          const target = editTarget(last, pointed.current || bound.current);
          if (target) setHint(target);
          if (pointed.current && /这个|这里|这台/.test(last)) {
            bound.current = pointed.current;
            setPointerText(last);
          }
        },
        finalized: (text) => {
          deliveredText.current += text;
          handler.current(text, true);
        },
      },
    );
    speech.current = dictation;
    const hide = () => {
      if (document.hidden) dictation.cancel();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      dictation.cancel();
      epoch.current++;
      clearTimeout(timer.current);
      clearTimeout(arrival.current);
      clearTimeout(linger.current);
    };
  }, []);
  function enter(target: PosterTarget) {
    clearTimeout(linger.current);
    pointed.current = target;
    setHover(target);
  }
  function leave() {
    pointed.current = undefined;
    clearTimeout(linger.current);
    linger.current = setTimeout(() => setHover(undefined), 230);
  }
  function emit(
    target: PosterTarget,
    label: string,
    prompt: string,
    voice: boolean,
  ) {
    const item = {
      id: ++flightId.current,
      target,
      label,
      prompt,
      point: voice && bound.current === target ? at.current : undefined,
    };
    setFlights((items) => [...items.filter((f) => f.target !== target), item]);
  }
  function commitText(text: string, voice: boolean) {
    const joined = voice ? carry.current + text : text;
    carry.current = "";
    for (const raw of editClauses(joined)) {
      const target = editTarget(
        raw,
        bound.current ||
          pointed.current ||
          incomplete.current ||
          (timer.current && /改成|改为/.test(raw) ? "title" : undefined),
      );
      if (!target) {
        setMessage("请指出要修改的标题或产品。");
        continue;
      }
      const value =
        titleValue(raw) ||
        (incomplete.current === "title" && !/标题|这里|改一下/.test(raw)
          ? raw.replace(/[。！]$/, "")
          : "");
      if (/(?:不要|不用|无需)(?:再)?(?:改|换)/.test(raw)) {
        setHint(undefined);
        continue;
      }
      if (target === "title" && value) {
        clearTimeout(timer.current);
        clearTimeout(arrival.current);
        const version = ++epoch.current;
        setEditing(false);
        setMessage("");
        setHint("title");
        setPointerText("");
        incomplete.current = undefined;
        emit("title", value, raw, voice);
        arrival.current = setTimeout(() => {
          if (version === epoch.current) setEditing(true);
        }, tagTravelMs());
        timer.current = setTimeout(() => {
          if (version !== epoch.current) return;
          timer.current = undefined;
          change((p) => ({
            ...p,
            title: recordEdit(p.title, value, raw),
            log: [...p.log, raw],
          }));
          setEditing(false);
          if (incomplete.current === "title") incomplete.current = undefined;
          setHint((h) => (h === "title" ? undefined : h));
        }, 1500 + tagTravelMs());
      } else if (target === "product" && /换|替换|截|更换/.test(raw)) {
        setProductPrompt((prev) =>
          prev && /^(我来|我想|我会|截)/.test(raw) ? prev + raw : raw,
        );
        setCapture(false);
        setHint("product");
        setMessage("");
        setPointerText("");
        incomplete.current = "product";
        emit("product", "截取产品图", raw, voice);
      } else {
        incomplete.current = target;
        setHint(target);
        if (voice && /标题.*(?:改成|改为|换成|[「『“])/.test(raw))
          carry.current = raw;
        setMessage(
          target === "title" ? "想把标题改成什么？" : "想怎样修改这台电脑？",
        );
      }
    }
  }
  handler.current = commitText;
  function moveHistory(target: PosterTarget, redo: boolean) {
    if (target === "title") {
      ++epoch.current;
      clearTimeout(timer.current);
      setEditing(false);
    } else {
      setProductPrompt("");
      setCapture(false);
    }
    change((p) => {
      const track = p[target];
      const index = track.index + (redo ? 1 : -1);
      if (index < 0 || index >= track.entries.length) return p;
      return {
        ...p,
        [target]: { ...track, index },
        log: [
          ...p.log,
          (redo ? "重做" : "撤销") +
            (target === "title" ? "标题" : "产品图") +
            "修改",
        ],
      };
    });
  }
  function history(target: PosterTarget) {
    const track = poster[target];
    if (
      track.entries.length < 2 ||
      hover !== target ||
      (target === "title" ? editing : !!productPrompt)
    )
      return null;
    const redo = track.index < track.entries.length - 1;
    const entry = track.entries[track.index + (redo ? 1 : 0)];
    return (
      <div
        className={"pe-bubble pe-" + target}
        style={target === "product" ? productAnchor(subject) : undefined}
        onPointerEnter={() => enter(target)}
        onPointerLeave={leave}
        onFocus={() => enter(target)}
        onBlur={leave}
      >
        <span>{entry.prompt}</span>
        <button
          data-action={target}
          aria-label={
            (redo ? "重做" : "撤销") + (target === "title" ? "标题" : "产品图")
          }
          onClick={() => moveHistory(target, redo)}
        >
          {redo ? <Redo2 size={18} /> : <Undo2 size={18} />}
        </button>
      </div>
    );
  }
  function adopt(value: PosterSubject) {
    change((p) => ({
      ...p,
      product: recordEdit(p.product, value, productPrompt),
      log: [...p.log, productPrompt],
    }));
    setCapture(false);
    setProductPrompt("");
    setHint(undefined);
    setHover(undefined);
  }
  function toggle() {
    if (phase !== "idle") {
      void speech.current?.stop();
      setPointerText("");
      return;
    }
    typedPrefix.current = words;
    transcript.current = "";
    deliveredText.current = "";
    carry.current = words;
    bound.current = pointed.current;
    setMessage("");
    speech.current?.start("zh-CN");
  }
  return (
    <section className="pe-editor" aria-label="海报编辑">
      <button
        className="pe-chat-toggle"
        aria-expanded={chat}
        onClick={() => setChat(!chat)}
      >
        <MessageSquare size={16} />
        对话
      </button>
      {chat && (
        <aside className="pe-chat">
          <h2>对话</h2>
          <p>{poster.prompt}</p>
          {poster.log.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </aside>
      )}
      <div className="pe-stage">
        <div className="pe-fit">
          <div
            className="pe-paper"
            onPointerMove={(e) => {
              at.current = { x: e.clientX, y: e.clientY };
            }}
          >
            <PosterCanvas
              poster={poster}
              waiting={editing}
              active={active}
              onEnter={enter}
              onLeave={leave}
            />
            {editing && (
              <span className="pe-bubble pe-title pe-status" role="status">
                正在改标题…
              </span>
            )}
            {productPrompt && (
              <button
                data-action="product"
                className="pe-bubble pe-product pe-tag"
                style={productAnchor(subject)}
                onPointerEnter={() => enter("product")}
                onPointerLeave={leave}
                onFocus={() => enter("product")}
                onBlur={leave}
                onClick={() => setCapture(true)}
              >
                <ScanLine size={17} />
                截取产品图
              </button>
            )}
            {history("title")}
            {history("product")}
            {flights.map((f) => (
              <IntentTag
                key={f.id}
                flight={f}
                style={
                  f.target === "product" ? productAnchor(subject) : undefined
                }
                finish={(id) =>
                  setFlights((items) => items.filter((item) => item.id !== id))
                }
              />
            ))}
            {pointerText && at.current && phase !== "idle" && (
              <span
                className="pe-point"
                style={{ left: at.current.x + 10, top: at.current.y + 12 }}
              >
                {pointerText}
              </span>
            )}
          </div>
        </div>
        <div className="pe-dock">
          {(message || capture) && (
            <div className="pe-dock-pop">
              {capture ? (
                <ProductCapture
                  key={productPrompt}
                  onClose={() => {
                    setCapture(false);
                    input.current?.focus();
                  }}
                  onAdopt={adopt}
                />
              ) : (
                <span role="status">{message}</span>
              )}
            </div>
          )}
          <div className="pe-field">
            <input
              ref={input}
              aria-label="海报修改要求"
              placeholder="说说你想怎么改…"
              value={words}
              onChange={(e) => {
                setWords(e.target.value);
                if (phase !== "idle") {
                  typedPrefix.current = e.target.value;
                  carry.current = e.target.value;
                  deliveredText.current = "";
                  transcript.current = "";
                  speech.current?.rebase();
                }
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.nativeEvent.isComposing &&
                  e.nativeEvent.keyCode !== 229 &&
                  words.trim()
                ) {
                  e.preventDefault();
                  commitText(words, false);
                  setWords("");
                  typedPrefix.current = "";
                  bound.current = undefined;
                }
              }}
            />
            {flights.some((f) => !f.point) && (
              <div className="pe-inline-row" aria-hidden="true">
                {flights
                  .filter((f) => !f.point)
                  .map((f) => {
                    const index = f.prompt.indexOf(f.label);
                    const prefix =
                      index < 0 ? f.prompt : f.prompt.slice(0, index);
                    return (
                      <span className="pe-phrase" key={f.id}>
                        <span>{prefix}</span>
                        <span data-inline-id={f.id} className="pe-inline">
                          {f.label}
                        </span>
                        {index >= 0
                          ? f.prompt.slice(index + f.label.length)
                          : ""}
                      </span>
                    );
                  })}
              </div>
            )}
          </div>
          <button
            className="pe-mic"
            aria-pressed={phase !== "idle"}
            onClick={toggle}
          >
            {phase === "idle" ? <Mic size={18} /> : <Square size={14} />}{" "}
            {phase === "idle" ? "点击说" : "停止"}
          </button>
        </div>
      </div>
    </section>
  );
}
