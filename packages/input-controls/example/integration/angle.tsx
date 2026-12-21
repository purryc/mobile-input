import {useState} from 'react';
import {AngleWidget, type AngleWidgetProps} from '@mobile-input/controls/angle-widget';
import {WidgetProvider, WidgetSurface, type WidgetEnvironment} from '@mobile-input/controls/environment';
import '@mobile-input/controls/desktop.css';

type Value = AngleWidgetProps['value'];

export function AngleExample({environment, onConfirm}: {
  environment: WidgetEnvironment;
  onConfirm: (value: Value) => void;
}) {
  const [value, setValue] = useState<Value>(45);
  return (
    <WidgetProvider {...environment}>
      <WidgetSurface>
        <AngleWidget value={value} onChange={setValue} onDone={() => onConfirm(value)}/>
      </WidgetSurface>
    </WidgetProvider>
  );
}
