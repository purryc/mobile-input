import {ScannerWidget, type ScannerWidgetProps} from '@mobile-input/controls/scanner-widget';
import {browserCaptureAdapter} from '@mobile-input/controls/capture-adapter';
import {WidgetProvider, WidgetSurface, type WidgetEnvironment} from '@mobile-input/controls/environment';
import '@mobile-input/controls/desktop.css';

export function ScannerExample({environment, ...props}: {environment: WidgetEnvironment} & ScannerWidgetProps) {
  // Mount on a user gesture. Static galleries should set deferCameraUntilSelection.
  // Choose initialCameraMode="scan" (default), "photo" or "video".
  // Video waits for Start recording, uses the camera only and returns an unconfirmed clip.
  // Keep supplied material IDs stable. Adopt the pending captures only in onConfirm.
  return (
    <WidgetProvider {...environment}>
      <WidgetSurface>
        <ScannerWidget {...props} adapter={props.adapter ?? browserCaptureAdapter}/>
      </WidgetSurface>
    </WidgetProvider>
  );
}
