import { useEffect, useRef } from 'react';

export function useSpaceVoice(start: () => void, release: () => void, cancel: () => void, allowed: () => boolean, canvasIntent: () => boolean) {
  const callbacks = useRef({start, release, cancel, allowed, canvasIntent});
  callbacks.current = {start, release, cancel, allowed, canvasIntent};
  useEffect(() => {
    let held = false;
    const down = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      if (held) { event.preventDefault(); return; }
      if (event.repeat || event.isComposing || event.keyCode === 229 ||
          event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !callbacks.current.allowed()) return;
      const target = event.target;
      if (!callbacks.current.canvasIntent() && target instanceof Element && target.closest('input,textarea,button,select,[contenteditable="true"],[role="slider"],.pe-widget-pair,.pe-steps')) return;
      event.preventDefault(); held = true; callbacks.current.start();
    };
    const up = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || !held) return;
      event.preventDefault(); held = false; callbacks.current.release();
    };
    const blur = () => { held = false; callbacks.current.cancel(); };
    const hide = () => { if (document.hidden) blur(); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    window.addEventListener('blur', blur); document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur); document.removeEventListener('visibilitychange', hide);
    };
  }, []);
}
