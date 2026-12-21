import {useRef, type PointerEvent} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {useWidgetEnvironment} from './environment';
import {AngleDrag, wrapAngle} from './parameter-math';
import {parameterPresets} from './parameter-presets';
import type {ParameterProps} from './parameter-slider';
import {WidgetFooter} from './widget-footer';

export type AngleWidgetProps = ParameterProps;

const preset = parameterPresets.angle;

export function AngleWidget({value, onChange, onDone, onReset, canReset, disabled = false}: AngleWidgetProps) {
  const en = useWidgetEnvironment().language.startsWith('en');
  const current = Number.isFinite(value) ? wrapAngle(value) : preset.initial;
  const initial = useRef(current).current;
  const drag = useRef<{id: number; x: number; y: number; track: AngleDrag; last: number} | null>(null);

  const adjust = (n: number) => {
    const next = wrapAngle(n);
    if (!disabled && next !== current) onChange(next);
  };
  function move(event: PointerEvent<HTMLDivElement>) {
    const session = drag.current;
    if (!session || event.pointerId !== session.id || disabled) return;
    const next = session.track.move(event.clientX - session.x, event.clientY - session.y);
    if (next !== session.last) {
      session.last = next;
      onChange(next);
    }
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  return <div className="ic-parameter" data-parameter="angle">
    <div className="ic-angle-dial">
      <div className="ic-angle-base" role="slider" aria-label={en ? preset.en : preset.zh}
        aria-valuemin={preset.min} aria-valuemax={preset.max} aria-valuenow={current}
        aria-valuetext={current + preset.unit} aria-disabled={disabled} tabIndex={disabled ? -1 : 0}
        onPointerDown={event => {
          if (disabled || !event.isPrimary || event.button !== 0 || drag.current) return;
          const base = event.currentTarget;
          const rect = base.getBoundingClientRect();
          const radius = rect.width / 2, x = rect.left + radius, y = rect.top + radius;
          const track = new AngleDrag(current, radius);
          track.move(event.clientX - x, event.clientY - y);
          drag.current = {id: event.pointerId, x, y, track, last: current};
          base.setPointerCapture(event.pointerId);
          base.focus({preventScroll: true});
        }}
        onPointerMove={move}
        onPointerUp={event => {move(event); end(event);}}
        onLostPointerCapture={end} onPointerCancel={end}
        onKeyDown={event => {
          if (disabled || drag.current) return;
          const keys: Record<string, number> = {
            ArrowDown: current - 1, ArrowLeft: current - 1,
            ArrowUp: current + 1, ArrowRight: current + 1,
            PageUp: current + 15, PageDown: current - 15, Home: preset.min, End: preset.max,
          };
          if (Object.hasOwn(keys, event.key)) {
            event.preventDefault();
            adjust(keys[event.key]);
          }
        }}>
        <div className="ic-angle-rim" aria-hidden="true">
          <div className="ic-angle-face" style={{transform: 'rotate(' + current + 'deg)'}}>
            <i/>
          </div>
        </div>
        <span className="ic-angle-value" aria-hidden="true">{current}°</span>
      </div>
      <button className="ic-angle-minus" type="button" disabled={disabled}
        aria-label={en ? 'Decrease angle by 1°' : '角度减小 1°'} onClick={() => adjust(current - 1)}>
        <ChevronLeft size={19} aria-hidden="true"/>
      </button>
      <button className="ic-angle-plus" type="button" disabled={disabled}
        aria-label={en ? 'Increase angle by 1°' : '角度增大 1°'} onClick={() => adjust(current + 1)}>
        <ChevronRight size={19} aria-hidden="true"/>
      </button>
    </div>
    <WidgetFooter onReset={onReset ?? (() => onChange(initial))}
      canReset={!disabled && (canReset ?? current !== initial)}
      onConfirm={onDone} disabled={disabled}/>
  </div>;
}
