import {ParameterSlider, type ParameterSliderProps} from './parameter-slider';

export type SpacingWidgetProps = ParameterSliderProps;

export function SpacingWidget(props: SpacingWidgetProps) {
  return <ParameterSlider {...props} kind="spacing"/>;
}
