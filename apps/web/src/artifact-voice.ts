import {
  BrowserDictation,
  type RecognitionEngine,
  type SpeechPhase,
} from "../../../packages/core/workbuddy-demo-speech";

export type ArtifactVoiceMode = "off" | "live" | "push-to-talk";
type Sink = {
  mode: (mode: ArtifactVoiceMode) => void;
  phase: (phase: SpeechPhase) => void;
  text: (text: string) => void;
  error: (message: string) => void;
  target: () => string | undefined;
  speaking?: (active: boolean, target?: string) => void;
  bind?: (target?: string) => void;
  pauseMs?: (pending: string, quietFor: number) => number;
  waitForMore?: (text:string)=>boolean;
  preview?: (text: string, target?: string) => void;
  commit: (text: string, target?: string) => void;
};

/** Artifact submission policy. The shared recognition transport stays unchanged. */
export class ArtifactVoice {
  private engine: BrowserDictation;
  private mode: ArtifactVoiceMode = "off";
  private text = "";
  private finals = "";
  private submitted = 0;
  private target?: string;
  private bound = false;
  private speaking = false;
  private quiet?: ReturnType<typeof setTimeout>;
  private quietSince?: number;
  private generation = 0;
  private releasing = false;
  private failed = false;
  constructor(
    factory: () => RecognitionEngine,
    private sink: Sink,
  ) {
    this.engine = new BrowserDictation(
      factory,
      {
        phase: (phase) => {
          sink.phase(phase);
          if (phase === "idle" && !this.releasing && this.mode !== "off") {
            this.endSpeech();
            const pending = this.pending();
            this.mode = "off";
            sink.mode("off");
            clearTimeout(this.quiet);
            sink.text(pending);
          }
        },
        error: (message) => { this.failed = true; sink.error(message); },
        // Opt in per editor. Opening the microphone and pressing Space are
        // not speech events. Some engines only provide the first transcript.
        speechStart: sink.speaking && (() => {
          clearTimeout(this.quiet);
          // The meter can pick up a breath with no words. Rebind only on a
          // distinct new onset, not on each level sample or a late transcript.
          if (this.mode === "live" && this.quietSince !== undefined &&
              performance.now() - this.quietSince >= 500 && !this.pending().trim())
            this.endSpeech();
          this.quietSince = undefined;
          this.beginSpeech();
        }),
        speechEnd: sink.speaking && (() => {
          this.quietSince = performance.now();
          this.schedule();
        }),
        text: (text) => {
          const previous = this.text;
          this.text = text;
          // Live may send a standalone space long after a complete word.
          // Retain the space for subsequent copy but do not restart silence.
          if (this.sink.pauseMs && text.trimEnd() === previous.trimEnd()) return;
          const pending = this.pending();
          if (this.mode === "live" && this.submitted && !pending) return;
          if (pending.trim()) this.beginSpeech();
          sink.text(pending);
          sink.preview?.(pending, this.target);
          this.schedule();
        },
        finalized: (text) => {
          this.finals += text;
          if (this.sink.pauseMs && !text.trim()) return;
          this.schedule();
        },
      },
      { keepListeningOnSilence: true },
    );
  }
  // A closing mark can arrive in its own delta after the previous command
  // was applied. Never let it bind the next pointer target or submit an edit.
  private pending(source = this.text) {
    const tail = source.slice(this.submitted);
    return this.mode === "live" && this.submitted ? tail.replace(/^[\s。！？.!?，,；;…]+/, "") : tail;
  }
  private beginSpeech() {
    if (!this.bound) {
      this.target = this.sink.target();
      this.bound = true;
      this.sink.bind?.(this.target);
    }
    if (!this.speaking) {
      this.speaking = true;
      this.sink.speaking?.(true, this.target);
    }
  }
  private endSpeech() {
    this.quietSince = undefined;
    if (this.speaking) this.sink.speaking?.(false);
    this.speaking = false;
    this.bound = false;
    this.target = undefined;
  }
  start(mode: Exclude<ArtifactVoiceMode, "off">, target?: string) {
    if (this.mode !== "off" || this.releasing) return;
    ++this.generation;
    this.failed = false;
    this.mode = mode;
    this.text = "";
    this.finals = "";
    this.submitted = 0;
    this.target = target;
    this.bound = mode === "push-to-talk";
    this.sink.mode(mode);
    this.sink.text("");
    if (this.bound) this.sink.bind?.(target);
    this.engine.start("zh-CN");
  }
  private schedule() {
    clearTimeout(this.quiet);
    if (this.mode !== "live") return;
    const generation = this.generation;
    const quietFor = this.quietSince === undefined ? 0 : performance.now() - this.quietSince;
    this.quiet = setTimeout(() => {
      if (generation === this.generation && this.mode === "live") this.flush();
    }, this.sink.pauseMs?.(this.pending(), quietFor) ?? 800);
  }
  private flush() {
    if (this.sink.speaking && !this.pending().trim()) {
      this.endSpeech();
      return;
    }
    const text = this.pending(this.finals).trim();
    // Do not execute an older final prefix while an ASR revision is still pending.
    if (
      !text ||
      this.text.trim() !== this.finals.trim() ||
      this.sink.waitForMore?.(text)
    )
      return;
    this.submitted = this.finals.length;
    this.sink.commit(text, this.target);
    this.endSpeech();
    this.sink.text(this.pending());
  }
  async release() {
    if (this.mode !== "push-to-talk" || this.releasing) return;
    this.releasing = true;
    const generation = this.generation;
    await this.engine.stop();
    if (generation === this.generation) {
      if (!this.failed) this.flush();
      this.endSpeech();
      this.mode = "off";
      this.sink.mode("off");
      this.sink.text(this.text.slice(this.submitted));
    }
    this.releasing = false;
  }
  cancel() {
    const pending = this.pending();
    ++this.generation;
    clearTimeout(this.quiet);
    this.mode = "off";
    this.releasing = false;
    this.sink.mode("off");
    this.engine.cancel();
    this.endSpeech();
    this.sink.text(pending);
  }
}
