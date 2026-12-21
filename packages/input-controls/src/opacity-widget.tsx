import {ParameterSlider, type ParameterSliderProps} from './parameter-slider';

export type OpacityWidgetProps = ParameterSliderProps;

export function OpacityWidget(props: OpacityWidgetProps) {
  return <ParameterSlider {...props} kind="opacity"/>;
}
