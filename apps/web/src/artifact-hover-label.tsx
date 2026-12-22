import {
  artifactPartNames,
  type ArtifactPart,
} from "../../../packages/core/artifact-parts";
import { useLayoutEffect, useRef } from "react";
import { useUILanguage } from "./i18n";
import "./artifact-hover-label.css";

// Mount beside the artwork in a positioned host. Keep the label out of
// editable/scrollable content, exported markup and accessible object names.
export function ArtifactHoverLabel({ targetId }: { targetId?: string }) {
  const language = useUILanguage();
  const label = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const badge = label.current!;
    const host = badge.parentElement!;
    let anchor: Element | null = null;
    function position() {
      if (!anchor || !host.contains(anchor)) {
        badge.hidden = true;
        return;
      }
      const part = anchor.getAttribute("data-artifact-part") as ArtifactPart;
      const text = anchor.getAttribute("data-artifact-label") ??
        artifactPartNames[part][language === "en" ? 1 : 0];
      if (badge.textContent !== text) badge.textContent = text;
      badge.hidden = false;
      const box = anchor.getBoundingClientRect();
      const origin = host.getBoundingClientRect();
      const left = box.left - origin.left + host.scrollLeft;
      const top = box.top - origin.top + host.scrollTop;
      badge.style.left =
        Math.max(0, Math.min(left, host.clientWidth - badge.offsetWidth)) +
        "px";
      badge.style.top =
        (box.top < badge.offsetHeight + 6
          ? top + 2
          : top - badge.offsetHeight - 3) + "px";
    }
    // An edit or undo may remove a peer while the pointer stays still.
    const changes = new MutationObserver((records) => {
      if (anchor && records.some((r) => r.target !== badge)) position();
    });
    changes.observe(host, { childList: true, subtree: true, attributes:true, attributeFilter:["data-artifact-label"] });
    const resize = new ResizeObserver(position);
    resize.observe(host);
    function attach(next: Element | null) {
      if (next === anchor) return;
      if (anchor) resize.unobserve(anchor);
      anchor = next;
      if (anchor) resize.observe(anchor);
      position();
    }
    function update(event: PointerEvent) {
      attach(event.type === "pointerover" && event.target instanceof Element
        ? event.target.closest("[data-artifact-part]") : null);
    }
    if (targetId !== undefined) {
      attach(host.querySelector(`[data-artifact-part][data-target="${CSS.escape(targetId)}"]`));
    } else {
      host.addEventListener("pointerover", update);
      host.addEventListener("pointerleave", update);
      host.addEventListener("pointercancel", update);
    }
    return () => {
      badge.hidden = true;
      changes.disconnect();
      resize.disconnect();
      host.removeEventListener("pointerover", update);
      host.removeEventListener("pointerleave", update);
      host.removeEventListener("pointercancel", update);
    };
  }, [language, targetId]);
  return (
    <span
      ref={label}
      className="artifact-hover-label"
      aria-hidden="true"
      hidden
    />
  );
}
