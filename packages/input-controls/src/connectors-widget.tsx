import {ChoiceWidget, type ChoiceWidgetProps} from './choice-widget';
import {connectorsDefinition} from './choice-presets';

export {connectorsDefinition, connectorRecommendationPolicy} from './choice-presets';
export type ConnectorsWidgetProps = Omit<ChoiceWidgetProps, 'definition'> & {
  definition?: ChoiceWidgetProps['definition'];
};

export function ConnectorsWidget({definition = connectorsDefinition, ...props}: ConnectorsWidgetProps) {
  return <ChoiceWidget {...props} definition={definition} binding={{...props.binding, kind: 'connectors'}}/>;
}
