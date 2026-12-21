import {useState} from 'react';
import {StrokeWidthWidget, type StrokeWidthWidgetProps} from '@mobile-input/controls/stroke-width-widget';
import {WidgetProvider, WidgetSurface, type WidgetEnvironment} from '@mobile-input/controls/environment';
import '@mobile-input/controls/desktop.css';

type Value = StrokeWidthWidgetProps['value'];

export function StrokeWidthExample({environment, onConfirm}: {
  environment: WidgetEnvironment;
  onConfirm: (value: Value) => void;
}) {
  const [value, setValue] = useState<Value>(2);
  return (
    <WidgetProvider {...environment}>
      <WidgetSurface>
        <StrokeWidthWidget value={value} onChange={setValue} onDone={() => onConfirm(value)}/>
      </WidgetSurface>
    </WidgetProvider>
  );
}
