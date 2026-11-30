import {ChoiceWidget, type ChoiceWidgetProps} from './choice-widget';
import {formatsDefinition} from './choice-presets';

export {formatsDefinition} from './choice-presets';
export type FormatsWidgetProps = Omit<ChoiceWidgetProps, 'definition'> & {
  definition?: ChoiceWidgetProps['definition'];
};

export function FormatsWidget({definition = formatsDefinition, ...props}: FormatsWidgetProps) {
  return <ChoiceWidget {...props} definition={definition} binding={{...props.binding, kind: 'formats'}}/>;
}
