import {ParameterSlider, type ParameterSliderProps} from './parameter-slider';

export type CornerRadiusWidgetProps = ParameterSliderProps;

export function CornerRadiusWidget(props: CornerRadiusWidgetProps) {
  return <ParameterSlider {...props} kind="corner-radius"/>;
}
