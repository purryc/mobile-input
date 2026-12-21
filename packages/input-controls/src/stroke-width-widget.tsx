import {ParameterSlider, type ParameterSliderProps} from './parameter-slider';

export type StrokeWidthWidgetProps = ParameterSliderProps;

export function StrokeWidthWidget(props: StrokeWidthWidgetProps) {
  return <ParameterSlider {...props} kind="stroke-width"/>;
}
