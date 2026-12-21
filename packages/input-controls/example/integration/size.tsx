import {useState} from 'react';
import {SizeWidget, type SizeWidgetProps} from '@mobile-input/controls/size-widget';
import {WidgetProvider, WidgetSurface, type WidgetEnvironment} from '@mobile-input/controls/environment';
import '@mobile-input/controls/desktop.css';

type Value = SizeWidgetProps['value'];

export function SizeExample({environment, onConfirm}: {
  environment: WidgetEnvironment;
  onConfirm: (value: Value) => void;
}) {
  const [value, setValue] = useState<Value>({width:320, height:180, locked:true});
  return (
    <WidgetProvider {...environment}>
      <WidgetSurface>
        <SizeWidget value={value} onChange={setValue} onDone={() => onConfirm(value)}/>
      </WidgetSurface>
    </WidgetProvider>
  );
}
