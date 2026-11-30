import {ChoiceWidget, type ChoiceWidgetProps} from './choice-widget';
import {skillsDefinition} from './choice-presets';

export {skillsDefinition} from './choice-presets';
export type SkillsWidgetProps = Omit<ChoiceWidgetProps, 'definition'> & {
  definition?: ChoiceWidgetProps['definition'];
};

export function SkillsWidget({definition = skillsDefinition, ...props}: SkillsWidgetProps) {
  return <ChoiceWidget {...props} definition={definition} binding={{...props.binding, kind: 'skills'}}/>;
}
