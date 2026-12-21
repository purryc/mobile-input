import {useState} from 'react';
import {FontSizeWidget, type FontSizeWidgetProps} from '@mobile-input/controls/font-size-widget';
import {WidgetProvider, WidgetSurface, type WidgetEnvironment} from '@mobile-input/controls/environment';
import '@mobile-input/controls/desktop.css';

type Value = FontSizeWidgetProps['value'];

export function FontSizeExample({environment, onConfirm}: {
  environment: WidgetEnvironment;
  onConfirm: (value: Value) => void;
}) {
  const [value, setValue] = useState<Value>(16);
  return (
    <WidgetProvider {...environment}>
      <WidgetSurface>
        <FontSizeWidget value={value} onChange={setValue} onDone={() => onConfirm(value)}/>
      </WidgetSurface>
    </WidgetProvider>
  );
}
