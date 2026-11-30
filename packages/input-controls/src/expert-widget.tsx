import {ChoiceWidget, type ChoiceWidgetProps} from './choice-widget';
import {expertsDefinition} from './choice-presets';

export {expertsDefinition} from './choice-presets';
export type ExpertWidgetProps = Omit<ChoiceWidgetProps, 'definition'> & {
  definition?: ChoiceWidgetProps['definition'];
};

export function ExpertWidget({definition = expertsDefinition, ...props}: ExpertWidgetProps) {
  return <ChoiceWidget {...props} definition={definition} binding={{...props.binding, kind: 'expert'}}/>;
}
