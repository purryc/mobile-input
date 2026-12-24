import {
  AngleWidget, AuxiliaryPanel, CornerRadiusWidget, FontSizeWidget,
  OpacityWidget, SizeWidget, SpacingWidget, StrokeWidthWidget, type ParameterKind,
} from "@mobile-input/controls";
import { parameterName, type ParameterValue } from "../../../../packages/core/slide-parameters";

const sliders = {
  opacity: OpacityWidget,
  "corner-radius": CornerRadiusWidget,
  angle: AngleWidget,
  "font-size": FontSizeWidget,
  spacing: SpacingWidget,
  "stroke-width": StrokeWidthWidget,
};

export function SlideParameterWidget({ kind, value, onChange, onDone, onClose }: {
  kind: ParameterKind;
  value: ParameterValue;
  onChange: (v: ParameterValue) => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const Slider = kind !== "size" && sliders[kind];
  return <AuxiliaryPanel title={parameterName(kind)} onClose={onClose}>
    {typeof value !== "number"
      ? <SizeWidget value={value} max={1280} onChange={onChange} onDone={onDone}/>
      : Slider && <Slider value={value} onChange={onChange} onDone={onDone}
          {...(kind === "stroke-width" ? {min: 0} : {})}/>}
  </AuxiliaryPanel>;
}
