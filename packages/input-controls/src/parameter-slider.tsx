import {useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {ControlIcon} from './choice-widget';
import {useWidgetEnvironment} from './environment';
import {snapParameter, type Scale} from './parameter-math';
import {parameterPresets, type ParameterKind} from './parameter-presets';
import {WidgetFooter, type WidgetResetProps} from './widget-footer';

export interface ParameterProps extends WidgetResetProps {
  value: number;
  onChange: (value: number) => void;
  onDone?: () => void;
  disabled?: boolean;
}
export interface ParameterSliderProps extends ParameterProps, Partial<Scale> {
  unit?: string;
}

type SliderRowProps = Pick<ParameterProps, 'value' | 'onChange' | 'disabled'> & Scale & {
  name: string;
  icon: ReactNode;
  unit: string;
};

export function SliderRow({value, onChange, disabled, name, icon, min, max, step, unit}: SliderRowProps) {
  const en = useWidgetEnvironment().language.startsWith('en');
  // Preserve incomplete edits without publishing blanks or off-step values.
  const [edit, setEdit] = useState<{text: string; value: number} | null>(null);
  const draft = edit?.value === value && !disabled ? edit.text : String(value);
  const snap = (n: number) => snapParameter(n, min, max, step);
  const update = (n: number) => {
    if (!disabled && n !== value) onChange(n);
  };
  const fill = max > min ? (value - min) / (max - min) * 100 : 0;

  return <div className="ic-parameter-row" aria-disabled={disabled}>
    <div className="ic-parameter-label"><span aria-hidden="true">{icon}</span>{name}</div>
    <label className="ic-parameter-field">
      <input type="number" inputMode={Number.isInteger(step) && Number.isInteger(min) ? 'numeric' : 'decimal'}
        aria-label={unit ? name + ' (' + unit + ')' : name} disabled={disabled}
        value={draft} min={min} max={max} step={step}
        onChange={event => {
          const {value: text, valueAsNumber: n} = event.currentTarget;
          const next = Number.isFinite(n) && n === snap(n) ? n : value;
          setEdit({text, value: next});
          update(next);
        }}
        onBlur={event => {
          const n = event.currentTarget.valueAsNumber;
          setEdit(null);
          if (Number.isFinite(n)) update(snap(n));
        }}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}/>
      {unit && <span aria-hidden="true">{unit}</span>}
    </label>
    <input className="ic-parameter-range" type="range" disabled={disabled}
      aria-label={en ? 'Adjust ' + name.toLowerCase() : '调整' + name}
      aria-valuetext={String(value) + unit}
      min={min} max={max} step={step} value={value}
      style={{'--ic-fill': fill + '%'} as CSSProperties}
      onChange={event => {setEdit(null); update(snap(event.currentTarget.valueAsNumber));}}/>
  </div>;
}

export function ParameterSlider({
  kind, value, onChange, onDone, onReset, canReset, disabled = false,
  min, max, step, unit,
}: ParameterSliderProps & {kind: Exclude<ParameterKind, 'angle' | 'size'>}) {
  const preset = parameterPresets[kind];
  const en = useWidgetEnvironment().language.startsWith('en');
  const lower = min ?? preset.min, upper = max ?? preset.max, increment = step ?? preset.step;
  const valid = Number.isFinite(lower) && Number.isFinite(upper) && upper > lower &&
    Number.isFinite(increment) && increment > 0;
  const inactive = disabled || !valid;
  const scale = valid ? {min: lower, max: upper, step: increment} : preset;
  const snap = (n: number) => snapParameter(n, scale.min, scale.max, scale.step);
  const current = snap(Number.isFinite(value) ? value : preset.initial);
  const initial = useRef(current).current;
  return <div className="ic-parameter" data-parameter={kind}>
    <SliderRow name={en ? preset.en : preset.zh} icon={<ControlIcon kind={kind} size={18}/>}
      min={scale.min} max={scale.max} step={scale.step} unit={unit ?? preset.unit}
      value={current} onChange={onChange} disabled={inactive}/>
    <WidgetFooter onReset={onReset ?? (() => onChange(snap(initial)))}
      canReset={!inactive && (canReset ?? current !== snap(initial))}
      onConfirm={onDone} disabled={inactive}/>
  </div>;
}
