import {useState} from 'react';
import {SketchWidget, SketchWorkspace, type SketchWidgetProps} from '@mobile-input/controls/sketch-widget';
import {createSketchFile} from '@mobile-input/controls/sketch-geometry';
import {WidgetProvider, WidgetSurface, type WidgetEnvironment} from '@mobile-input/controls/environment';
import '@mobile-input/controls/desktop.css';

export function SketchExample({environment, onAdopt}: {environment: WidgetEnvironment; onAdopt: (file: File) => void}) {
  const [strokes, onChange] = useState<SketchWidgetProps['strokes']>([]);
  const [open, setOpen] = useState(false);
  const title = environment.language.startsWith('en') ? 'Freehand annotation' : '手绘批注';
  return (
    <WidgetProvider {...environment}>
      <WidgetSurface>
        <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
          {title}
        </button>
        {open && (
          <SketchWorkspace title={title} onClose={() => setOpen(false)}>
            <SketchWidget strokes={strokes} onChange={onChange} onActive={() => {}}
              onAdopt={() => {
                onAdopt(createSketchFile(strokes));
                setOpen(false);
              }}/>
          </SketchWorkspace>
        )}
      </WidgetSurface>
    </WidgetProvider>
  );
}
