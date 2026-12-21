import {useState} from 'react';
import {CornerRadiusWidget, type CornerRadiusWidgetProps} from '@mobile-input/controls/corner-radius-widget';
import {WidgetProvider, WidgetSurface, type WidgetEnvironment} from '@mobile-input/controls/environment';
import '@mobile-input/controls/desktop.css';

type Value = CornerRadiusWidgetProps['value'];

export function CornerRadiusExample({environment, onConfirm}: {
  environment: WidgetEnvironment;
  onConfirm: (value: Value) => void;
}) {
  const [value, setValue] = useState<Value>(12);
  return (
    <WidgetProvider {...environment}>
      <WidgetSurface>
        <CornerRadiusWidget value={value} onChange={setValue} onDone={() => onConfirm(value)}/>
      </WidgetSurface>
    </WidgetProvider>
  );
}
