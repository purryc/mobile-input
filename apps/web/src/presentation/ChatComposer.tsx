import { ArrowUp, Mic, Square } from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { BrowserDictation, type RecognitionEngine, type SpeechPhase } from "../../../../packages/core/workbuddy-demo-speech";

type Props = {
  text: string;
  onChange: (text: string) => void;
  onSend: (text: string) => void;
  onMicStart: () => void;
};

export type ChatMic = { cancel: () => void };

export const ChatComposer = forwardRef<ChatMic, Props>(function ChatComposer(
  { text, onChange, onSend, onMicStart }, ref,
) {
  const field = useRef<HTMLTextAreaElement>(null);
  const engine = useRef<BrowserDictation | null>(null);
  const [phase, setPhase] = useState<SpeechPhase>("idle");
  const [error, setError] = useState("");
  const recording = phase !== "idle";

  function cancel() {
    engine.current?.cancel();
  }
  useImperativeHandle(ref, () => ({ cancel }), []);
  useEffect(() => () => cancel(), []);

  function toggle() {
    if (recording) {
      void engine.current?.stop();
      return;
    }
    const browser = window as typeof window & {
      SpeechRecognition?: new () => RecognitionEngine;
      webkitSpeechRecognition?: new () => RecognitionEngine;
    };
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine) {
      setError("当前浏览器不支持语音，请使用 Chrome 或直接输入。");
      return;
    }
    onMicStart();
    setError("");
    const start = field.current?.selectionStart ?? text.length;
    const end = field.current?.selectionEnd ?? start;
    // Interim recognition results replace the same dictated range, never send.
    engine.current = new BrowserDictation(() => new Engine(), {
      text: words => onChange(text.slice(0, start) + words + text.slice(end)),
      phase: setPhase,
      error: setError,
    });
    engine.current.start();
  }
  function send() {
    if (!text.trim()) return;
    // Send exactly the visible draft and reject late recognition callbacks.
    cancel();
    setError("");
    onSend(text);
    field.current?.focus();
  }

  return (
    <div className="ld-chat-composer">
      {error && <div role="status">{error}</div>}
      <textarea
        ref={field}
        rows={1}
        aria-label="对话消息"
        placeholder="给小艺发消息…"
        value={text}
        onChange={e => {
          cancel();
          setError("");
          onChange(e.target.value);
        }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.key === "Escape" && recording) cancel();
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
      />
      <button type="button" className="ld-button ld-chat-mic"
        aria-label={recording ? "停止语音输入" : "语音输入"} aria-pressed={recording}
        disabled={phase === "stopping"} onClick={toggle}>
        {recording ? <Square size={14} fill="currentColor"/> : <Mic size={19}/>}
      </button>
      <button type="button" className="ld-button ld-chat-send" aria-label="发送消息"
        disabled={!text.trim()} onClick={send}>
        <ArrowUp size={20}/>
      </button>
    </div>
  );
});
