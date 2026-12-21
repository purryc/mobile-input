import {useState} from 'react';
import {OpacityWidget, type OpacityWidgetProps} from '@mobile-input/controls/opacity-widget';
import {WidgetProvider, WidgetSurface, type WidgetEnvironment} from '@mobile-input/controls/environment';
import '@mobile-input/controls/desktop.css';

type Value = OpacityWidgetProps['value'];

export function OpacityExample({environment, onConfirm}: {
  environment: WidgetEnvironment;
  onConfirm: (value: Value) => void;
}) {
  const [value, setValue] = useState<Value>(80);
  return (
    <WidgetProvider {...environment}>
      <WidgetSurface>
        <OpacityWidget value={value} onChange={setValue} onDone={() => onConfirm(value)}/>
      </WidgetSurface>
    </WidgetProvider>
  );
}
