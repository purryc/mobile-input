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
  pauseMs?: (pending: string) => number;
  preview?: (text: string, target?: string) => void;
  commit: (text: string, target?: string) => void;
};

// Incomplete values may be finalized by ASR, but must never become artifact text.
export function unfinishedInstruction(text: string) {
  return /(?:改成|改为|换成|换为|设为|写成|写为|增加|添加|change\s+.+\s+to|replace\s+.+\s+with)[\s。.…！!?？「『“"']*$/i.test(
    text.trim(),
  );
}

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
            this.mode = "off";
            sink.mode("off");
            clearTimeout(this.quiet);
            sink.text(this.text.slice(this.submitted));
          }
        },
        error: (message) => { this.failed = true; sink.error(message); },
        // Opt in per editor. Opening the microphone and pressing Space are
        // not speech events. Some engines only provide the first transcript.
        speechStart: sink.speaking && (() => {
          clearTimeout(this.quiet);
          this.beginSpeech();
        }),
        speechEnd: sink.speaking && (() => this.schedule()),
        text: (text) => {
          this.text = text;
          const pending = text.slice(this.submitted);
          if (pending.trim()) this.beginSpeech();
          sink.text(pending);
          sink.preview?.(pending, this.target);
          this.schedule();
        },
        finalized: (text) => {
          this.finals += text;
          this.schedule();
        },
      },
      { keepListeningOnSilence: true },
    );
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
    this.quiet = setTimeout(() => {
      if (generation === this.generation && this.mode === "live") this.flush();
    }, this.sink.pauseMs?.(this.text.slice(this.submitted)) ?? 800);
  }
  private flush() {
    if (this.sink.speaking && !this.text.slice(this.submitted).trim()) {
      this.endSpeech();
      return;
    }
    const text = this.finals.slice(this.submitted).trim();
    // Do not execute an older final prefix while an ASR revision is still pending.
    if (
      !text ||
      this.text.trim() !== this.finals.trim() ||
      unfinishedInstruction(text)
    )
      return;
    this.submitted = this.finals.length;
    this.sink.commit(text, this.target);
    this.endSpeech();
    this.sink.text(this.text.slice(this.submitted));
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
    ++this.generation;
    clearTimeout(this.quiet);
    this.mode = "off";
    this.releasing = false;
    this.sink.mode("off");
    this.engine.cancel();
    this.endSpeech();
    this.sink.text(this.text.slice(this.submitted));
  }
}
