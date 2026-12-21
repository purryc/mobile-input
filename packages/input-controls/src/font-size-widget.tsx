import {ParameterSlider, type ParameterSliderProps} from './parameter-slider';

export type FontSizeWidgetProps = ParameterSliderProps;

export function FontSizeWidget(props: FontSizeWidgetProps) {
  return <ParameterSlider {...props} kind="font-size"/>;
}
