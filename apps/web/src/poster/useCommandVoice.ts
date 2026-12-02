import { useEffect, useRef } from "react";

// Isolated MetaLeft gestures only. Native shortcuts and IME keep their key events.
export function useCommandVoice(
  start: () => void,
  stop: () => void,
  active: boolean,
  composing: () => boolean,
) {
  const state = useRef({ start, stop, active, composing });
  state.current = { start, stop, active, composing };
  useEffect(() => {
    let down = false,
      held = false,
      chord = false,
      lastTap = -Infinity;
    let timer: ReturnType<typeof setTimeout>;
    function reset() {
      clearTimeout(timer);
      if (held) state.current.stop();
      down = held = chord = false;
      lastTap = -Infinity;
    }
    function press(e: KeyboardEvent) {
      if (e.code !== "MetaLeft") {
        if (down) {
          chord = true;
          clearTimeout(timer);
          if (held) {
            state.current.stop();
            held = false;
          }
        }
        lastTap = -Infinity;
        return;
      }
      if (
        e.repeat ||
        down ||
        e.isComposing ||
        state.current.composing() ||
        e.shiftKey ||
        e.altKey ||
        e.ctrlKey
      )
        return;
      down = true;
      chord = false;
      timer = setTimeout(() => {
        if (!state.current.active && !chord && !document.hidden) {
          held = true;
          state.current.start();
        }
      }, 350);
    }
    function release(e: KeyboardEvent) {
      if (e.code !== "MetaLeft" || !down) return;
      down = false;
      clearTimeout(timer);
      if (held) {
        state.current.stop();
        held = false;
        lastTap = -Infinity;
        return;
      }
      if (chord || e.isComposing || state.current.composing()) {
        lastTap = -Infinity;
        return;
      }
      const now = performance.now();
      if (now - lastTap <= 300) {
        lastTap = -Infinity;
        if (state.current.active) state.current.stop();
        else state.current.start();
      } else lastTap = now;
    }
    function hidden() {
      if (document.hidden) reset();
    }
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      reset();
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);
}
