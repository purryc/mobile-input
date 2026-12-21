import {useLayoutEffect, useRef, useState, type ReactNode, type RefObject} from 'react';
import {createPortal} from 'react-dom';
import {useWidgetEnvironment, useWidgetThemeStyle} from './environment';
export interface AnchoredPanelProps {
  anchor: RefObject<HTMLElement | null>;
  open: boolean;
  id: string;
  label: string;
  width?: number;
  onClose: () => void;
  children: ReactNode;
}
/** One host-owned active ID keeps sibling popovers mutually exclusive. */
export function useSinglePanel() {
  const [active, setActive] = useState<string|null>(null);
  return {active, open: setActive, close: () => setActive(null), toggle: (id: string) => setActive(value => value === id ? null : id)};
}
export function AnchoredPanel({anchor, open, id, label, width=320, onClose, children}: AnchoredPanelProps) {
  const {portalRoot} = useWidgetEnvironment();
  const themeStyle = useWidgetThemeStyle();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    const current = panel.current;
    const trigger = anchor.current;
    if (!open || !current || !trigger) return;
    const content = current.querySelector<HTMLElement>('.ic-live-wb-aux') ?? current;
    const viewport = window.visualViewport;
    const gap = 8;
    let frame = 0;
    let pointer: number | null = null;
    const update = () => {
      frame = 0;
      if (pointer !== null) return;
      const {offsetTop = 0, offsetLeft = 0, width: vw = innerWidth, height: vh = innerHeight} = viewport ?? {};
      const bounds = trigger.getBoundingClientRect();
      const panelWidth = Math.min(width, Math.max(0, vw - 2 * gap));
      const left = Math.max(offsetLeft + gap, Math.min(bounds.left, offsetLeft + vw - panelWidth - gap));
      const start = offsetTop + gap;
      const end = offsetTop + vh - gap;
      const below = Math.max(start, bounds.bottom + gap);
      const above = Math.min(end, bounds.top - gap);
      // Measure all the content even when the previous layout clipped it.
      const needed = Math.max(current.offsetHeight, content.scrollHeight + content.offsetHeight - content.clientHeight);
      const upwards = needed > end - below + 1 && above - start > end - below;
      const available = upwards ? above - start : end - below;
      // Keep the nearest edge fixed as previews appear or disappear.
      Object.assign(current.style, {
        width: panelWidth + 'px', left: left + 'px', maxHeight: Math.max(0, available) + 'px',
        top: upwards ? '' : below + 'px', bottom: upwards ? (innerHeight - above) + 'px' : '',
      });
    };
    const schedule = () => {
      if (!frame && pointer === null) frame = requestAnimationFrame(update);
    };
    const scroll = (event: Event) => {
      if (!(event.target instanceof Node && current.contains(event.target))) schedule();
    };
    // A changing numeric value can resize its Chip. Don't move the dial or slider mid-drag.
    const hold = (event: PointerEvent) => { if (event.isPrimary) pointer = event.pointerId; };
    const release = (event: PointerEvent | Event) => {
      if (pointer === null || ('pointerId' in event && event.pointerId !== pointer)) return;
      pointer = null;
      schedule();
    };
    const outside = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!target.closest('.ic-demo-modal') && !current.contains(target) && !trigger.contains(target)) close.current();
    };
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key !== 'Escape') return;
      const target = event.target as Element;
      // A just-removed action can leave focus on the body until the next frame.
      if (target !== document.body && !current.contains(target) && !trigger.contains(target)) return;
      if (current.querySelector('dialog[open]') || target.closest?.('.ic-demo-modal')) return;
      event.preventDefault();
      event.stopPropagation();
      close.current();
      (trigger.matches('button') ? trigger : trigger.querySelector('button'))?.focus({preventScroll: true});
    };
    update();
    const resize = new ResizeObserver(schedule);
    for (const el of [trigger, current, content, ...Array.from(content.children)]) resize.observe(el);
    const controller = new AbortController();
    const {signal} = controller;
    window.addEventListener('resize', schedule, {signal});
    viewport?.addEventListener('resize', schedule, {signal});
    viewport?.addEventListener('scroll', schedule, {signal});
    document.addEventListener('scroll', scroll, {capture: true, signal});
    document.addEventListener('pointerdown', outside, {signal});
    current.addEventListener('pointerdown', hold, {capture: true, signal});
    window.addEventListener('pointerup', release, {capture: true, signal});
    window.addEventListener('pointercancel', release, {capture: true, signal});
    window.addEventListener('blur', release, {signal});
    document.addEventListener('keydown', key, {signal});
    current.querySelector<HTMLElement>('button,input,select,[tabindex="0"]')?.focus({preventScroll: true});
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      controller.abort();
    };
  }, [open, width, anchor]);

  if (!open) return null;
  return createPortal(
    <div className="input-controls-theme input-controls-popover" ref={panel} id={id} role="dialog" aria-label={label}
      onBlur={event => {
        const next = event.relatedTarget as Element | null;
        if (next && !event.currentTarget.contains(next) && !anchor.current?.contains(next) && !next.closest?.('.ic-demo-modal')) close.current();
      }}
      style={{...themeStyle, position: 'fixed', width: Math.min(width, window.innerWidth - 16)}}>
      {children}
    </div>,
    portalRoot || document.body,
  );
}
