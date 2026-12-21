import {useRef, useState} from 'react';
import {LockKeyhole, LockKeyholeOpen, MoveHorizontal, MoveVertical} from 'lucide-react';
import {useWidgetEnvironment} from './environment';
import {linkedRange, resizeParameter, snapParameter, type SizeValue} from './parameter-math';
import {parameterPresets} from './parameter-presets';
import {SliderRow, type ParameterSliderProps} from './parameter-slider';
import {WidgetFooter} from './widget-footer';

export type {SizeValue} from './parameter-math';
export interface SizeWidgetProps extends Omit<ParameterSliderProps, 'value' | 'onChange'> {
  value: SizeValue;
  onChange: (value: SizeValue) => void;
}

const preset = parameterPresets.size;

function sameSize(a: SizeValue, b: SizeValue) {
  return a.width === b.width && a.height === b.height && a.locked === b.locked;
}

export function SizeWidget({
  value, onChange, onDone, onReset, canReset, disabled = false,
  min = preset.min, max = preset.max, step = preset.step, unit = preset.unit,
}: SizeWidgetProps) {
  const en = useWidgetEnvironment().language.startsWith('en');
  const valid = Number.isFinite(min) && min > 0 && Number.isFinite(max) && max > min &&
    Number.isFinite(step) && step > 0;
  const inactive = disabled || !valid;
  const scale = valid ? {min, max, step} : preset;
  const snap = (n: number) => snapParameter(n, scale.min, scale.max, scale.step);
  const width = snap(Number.isFinite(value.width) ? value.width : preset.initial);
  const height = snap(Number.isFinite(value.height) ? value.height : preset.initialHeight);
  const locked = value.locked ?? preset.initialLocked;
  const current = {width, height, locked};
  const initial = useRef(current).current;
  // A host replacement (including reset) starts a new ratio. Echoes of our own
  // rounded edits keep the ratio captured when the two dimensions were linked.
  const [last, setLast] = useState({size: current, ratio: width / height});
  const ratio = sameSize(current, last.size) ? last.ratio : width / height;

  const resize = (axis: 'width' | 'height', next: number) => {
    const result = resizeParameter(current, axis, next, ratio, scale);
    if (sameSize(result, current)) return;
    setLast({size: result, ratio});
    onChange(result);
  };
  const LockIcon = locked ? LockKeyhole : LockKeyholeOpen;
  const row = (axis: 'width' | 'height') => {
    const {min, max} = locked ? linkedRange(axis, ratio, scale) : scale;
    return {min, max, step: scale.step, unit, disabled: inactive || min === max};
  };

  return <div className="ic-parameter" data-parameter="size">
    <div className="ic-size-controls">
      <SliderRow {...row('width')} name={en ? 'Width' : '宽度'} icon={<MoveHorizontal size={18}/>}
        value={width} onChange={n => resize('width', n)}/>
      <button className="ic-size-lock" type="button" disabled={inactive} aria-pressed={locked}
        aria-label={en ? 'Lock aspect ratio' : '锁定宽高比'}
        onClick={() => {
          const next = {...current, locked: !locked};
          setLast({size: next, ratio: width / height});
          onChange(next);
        }}>
        <LockIcon size={17} aria-hidden="true"/>
      </button>
      <SliderRow {...row('height')} name={en ? 'Height' : '高度'} icon={<MoveVertical size={18}/>}
        value={height} onChange={n => resize('height', n)}/>
    </div>
    <WidgetFooter onReset={onReset ?? (() => onChange(initial))}
      canReset={!inactive && (canReset ?? !sameSize(current, initial))}
      onConfirm={onDone} disabled={inactive}/>
  </div>;
}
