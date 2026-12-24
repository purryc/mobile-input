import type {
  RecognitionEngine,
  RecognitionResult,
} from "../../../../packages/core/workbuddy-demo-speech";

// GPT Live deltas are append-only and have no final-turn event. Active speech
// resets this timer. Leave extra room for a trailing clause or dictated copy.
export function livePauseMs(pending: string, quietFor = 0) {
  const text = pending.trim();
  // The local meter often goes quiet before the last network fragment.
  // Count that silence once, with a short grace period for adjacent deltas.
  if (/[。！？!?]$|(?<!\d)\.$/.test(text)) return Math.max(100, 300 - quietFor);
  return Math.max(250, (quietFor ? 800 : 1300) - quietFor);
}

export class LiveRecognition implements RecognitionEngine {
  readonly stopTimeoutMs = 30000;
  lang = "zh-CN";
  continuous = true;
  interimResults = true;
  onstart: RecognitionEngine["onstart"] = null;
  onerror: RecognitionEngine["onerror"] = null;
  onend: RecognitionEngine["onend"] = null;
  onresult: RecognitionEngine["onresult"] = null;
  onspeechstart: RecognitionEngine["onspeechstart"];
  onspeechend: RecognitionEngine["onspeechend"];
  private readonly controller = new AbortController();
  private readonly seen = new Set<string>();
  private readonly results: RecognitionResult[] = [];
  private pc?: RTCPeerConnection;
  private channel?: RTCDataChannel;
  private mic?: MediaStream;
  private context?: AudioContext;
  private delay?: DelayNode;
  private startedAt = 0;
  private releasedAt?: number;
  private ready = false;
  private closing = false;
  private timer?: number;
  private activity?: number;

  constructor(private readonly push: boolean) {}

  start() {
    this.timer = window.setTimeout(() => this.fail(), 12000);
    void this.connect().catch((e) =>
      this.fail(
        e?.name === "NotAllowedError"
          ? "not-allowed"
          : e?.name === "NotFoundError" || e?.name === "NotReadableError"
            ? "audio-capture"
            : "network",
      ),
    );
  }

  private async connect() {
    const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (this.closing || this.releasedAt !== undefined) {
      mic.getTracks().forEach((t) => t.stop());
      this.finish();
      return;
    }
    this.mic = mic;
    const pc = (this.pc = new RTCPeerConnection());
    const track = mic.getAudioTracks()[0];
    track.onended = () => this.fail("audio-capture");
    const ctx = (this.context = new AudioContext());
    const source = ctx.createMediaStreamSource(mic);
    if (this.push) {
      // Hold the first syllables while WebRTC negotiates. On release only the
      // buffered audio drains. No further microphone samples are captured.
      const output = ctx.createMediaStreamDestination();
      const delay = (this.delay = ctx.createDelay(14));
      delay.delayTime.value = 14;
      this.startedAt = ctx.currentTime;
      source.connect(delay).connect(output);
      pc.addTrack(output.stream.getAudioTracks()[0], output.stream);
    } else {
      pc.addTrack(track, mic);
      // Bind the pointer before the first network fragment. Continued local
      // speech also postpones submission during gaps in transcript delivery.
      const meter = ctx.createAnalyser();
      meter.fftSize = 2048;
      source.connect(meter);
      const samples = new Float32Array(meter.fftSize);
      let speaking = false;
      this.activity = window.setInterval(() => {
        meter.getFloatTimeDomainData(samples);
        const voiced =
          samples.reduce((n, x) => n + x * x, 0) > samples.length * 0.00035;
        if (voiced) this.onspeechstart?.();
        else if (speaking) this.onspeechend?.();
        speaking = voiced;
      }, 50);
    }
    const channel = (this.channel = pc.createDataChannel("oai-events"));
    channel.onmessage = ({ data }) => {
      try {
        this.receive(JSON.parse(data));
      } catch {
        this.fail();
      }
    };
    channel.onclose = channel.onerror = () => this.fail();
    // No remote track is attached to an audio element or speaker.
    pc.onconnectionstatechange = () => {
      if (
        pc.connectionState === "failed" ||
        pc.connectionState === "disconnected"
      )
        this.fail();
    };
    await pc.setLocalDescription(await pc.createOffer());
    const { signal } = this.controller;
    if (pc.iceGatheringState !== "complete" && !signal.aborted) {
      await new Promise<void>((resolve) => {
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === "complete") resolve();
        };
        signal.addEventListener("abort", () => resolve(), { once: true });
      });
    }
    if (signal.aborted) return;
    const response = await fetch("/api/workbuddy-demo/live-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({ sdp: pc.localDescription?.sdp }),
    });
    if (!response.ok) return this.fail("live-session");
    const { sdp } = await response.json();
    if (!signal.aborted) await pc.setRemoteDescription({ type: "answer", sdp });
  }
  private receive(e: { type: string; event_id?: string; delta?: string }) {
    if (e.type === "session.closed") {
      if (this.closing) this.finish();
      else this.fail();
      return;
    }
    if (
      this.closing &&
      !(
        this.push &&
        this.releasedAt !== undefined &&
        e.type === "session.input_transcript.delta"
      )
    )
      return;
    if (e.type === "error") return this.fail("live-session");
    if (e.type === "session.started" && !this.ready) {
      this.ready = true;
      clearTimeout(this.timer);
      if (this.delay && this.context) {
        this.delay.delayTime.value =
          this.context.currentTime - this.startedAt + 0.35;
        if (this.releasedAt !== undefined) this.drain();
      }
      this.onstart?.();
    }
    if (
      e.type !== "session.input_transcript.delta" ||
      typeof e.delta !== "string" ||
      !e.delta
    )
      return;
    if (e.event_id) {
      if (this.seen.has(e.event_id)) return;
      this.seen.add(e.event_id);
    }
    this.results.push({ isFinal: true, 0: { transcript: e.delta } });
    this.onresult?.({ results: this.results });
  }
  stop() {
    this.releasedAt = this.context?.currentTime ?? 0;
    this.stopMic();
    if (!this.mic) return this.finish();
    if (this.ready) this.drain();
  }
  private drain() {
    const tail =
      (this.releasedAt ?? 0) +
      (this.delay?.delayTime.value ?? 0) -
      (this.context?.currentTime ?? 0);
    this.timer = window.setTimeout(
      () => this.close(),
      Math.max(0, tail) * 1000 + 1250,
    );
  }
  private stopMic() {
    clearInterval(this.activity);
    this.mic?.getTracks().forEach((t) => t.stop());
  }
  abort() {
    this.close();
  }
  private close() {
    if (this.closing) return;
    this.closing = true;
    this.stopMic();
    clearTimeout(this.timer);
    if (this.channel?.readyState === "open") {
      this.timer = window.setTimeout(() => this.finish(), 2000);
      try {
        this.channel.send(JSON.stringify({ type: "session.close" }));
        return;
      } catch {}
    }
    this.finish();
  }
  private fail(error = "network") {
    if (!this.closing) this.onerror?.({ error });
    this.finish();
  }
  private finish() {
    if (this.controller.signal.aborted) return;
    this.closing = true;
    this.controller.abort();
    clearTimeout(this.timer);
    this.stopMic();
    this.channel?.close();
    this.pc?.close();
    void this.context?.close();
    this.onend?.();
  }
}
