import {useRef,useState} from 'react';
import {WebSearchWidget, type WebSearchWidgetProps, type WebReference} from '@mobile-input/controls/web-search-widget';
import {WidgetProvider, WidgetSurface, type WidgetEnvironment} from '@mobile-input/controls/environment';
import '@mobile-input/controls/desktop.css';

// The caller mounts this for one task, keyed by its draft and revision.
// Supply a stable adapter and only the search topic, never the complete draft.
export function WebSearchExample({adapter,start,environment}:
  Pick<WebSearchWidgetProps,'adapter'|'start'> & {environment:WidgetEnvironment}) {
  const [open,setOpen]=useState(false);
  const anchor=useRef<HTMLButtonElement>(null);
  const [ref,setRef]=useState<WebReference>();
  return <WidgetProvider {...environment}><WidgetSurface>
    <button type="button" ref={anchor} aria-expanded={open} onClick={()=>setOpen(!open)}>网页搜索</button>
    <WebSearchWidget adapter={adapter} start={start} anchor={anchor} expanded={open}
      onReference={setRef} onClose={()=>setOpen(false)}/>
    {ref && <blockquote cite={ref.url}>{ref.text} <a href={ref.url}>{ref.title}</a>
      <button type="button" onClick={()=>setRef(undefined)}>撤销</button></blockquote>}
  </WidgetSurface></WidgetProvider>;
}
