import {useLayoutEffect, useRef, useState, type RefObject} from 'react';
import {Globe, RefreshCw, X} from 'lucide-react';
import {useWidgetEnvironment} from './environment';
import {AnchoredPanel} from './anchored-panel';

export interface WebReference {url:string;title:string;text:string}
export interface WebSearchAdapter {
  search(query:string, options:{
    signal:AbortSignal;
    language:string;
    frame:(jpeg:string)=>void;
    progress?:(step:'searching'|'reading')=>void;
  }):Promise<WebReference|null>;
}
export type WebPhase='idle'|'searching'|'reading'|'done'|'empty'|'offline'|'cancelled';
export interface WebSearchWidgetProps {
  adapter?:WebSearchAdapter;
  /** Pass only the extracted topic. An empty topic performs no I/O. */
  start:string;
  id?:string;
  onReference:(reference:WebReference)=>void;
  onClose:()=>void;
  onPhase?:(phase:WebPhase)=>void;
  anchor?:RefObject<HTMLElement|null>;
  expanded?:boolean;
  inline?:boolean;
}

function valid(result:WebReference|null):result is WebReference {
  if(!result?.title?.trim() || !result.text?.trim())return false;
  const url=new URL(result.url);
  return url.protocol==='https:' && !url.username && !url.password;
}

/** Keep the job mounted for the draft lifetime. Only the view opens and closes. */
export function WebSearchWidget({adapter,start,id,onReference,onClose,onPhase,anchor,expanded,inline}:WebSearchWidgetProps){
  const {language}=useWidgetEnvironment();
  const t=(zh:string,en:string)=>language==='en'?en:zh;
  const query=start.trim();
  const [attempt,retry]=useState(0);
  const [phase,setPhase]=useState<WebPhase>('idle');
  const [image,frame]=useState('');
  const [result,finish]=useState<WebReference|null>(null);
  const actions=useRef({onReference,onClose,onPhase});
  useLayoutEffect(()=>{actions.current={onReference,onClose,onPhase};});
  const cancel=useRef(()=>{});
  useLayoutEffect(()=>{
    function change(next:WebPhase){setPhase(next);actions.current.onPhase?.(next);}
    frame('');finish(null);
    if(!query || !adapter){change(query?'offline':'idle');return;}
    const controller=new AbortController();
    const {signal}=controller;
    change('searching');
    function stop(){controller.abort();clearTimeout(timeout);}
    function fail(){if(!signal.aborted){stop();change('offline');}}
    const timeout=setTimeout(fail,28000);
    cancel.current=()=>{stop();change('cancelled');};
    window.addEventListener('pagehide',fail);
    void Promise.resolve().then(async()=>{
      if(signal.aborted)return;
      let ref:WebReference|null;
      try{
        ref=await adapter.search(query,{signal,language,
          progress:step=>{if(!signal.aborted)change(step);},
          frame:jpeg=>{if(!signal.aborted && jpeg.startsWith('data:image/jpeg;base64,'))frame(jpeg);}
        });
        if(signal.aborted)return;
        if(!valid(ref)){stop();change('empty');return;}
      }catch{fail();return;}
      stop();finish(ref);change('done');
      actions.current.onReference(ref);
    });
    return ()=>{stop();window.removeEventListener('pagehide',fail);};
  },[adapter,query,language,attempt]);

  const labels:Record<WebPhase,string>={
    idle:t('等待搜索任务','Waiting for a task'), searching:t('正在搜索','Searching'),
    reading:t('正在读取网页','Reading page'), done:t('已插入原文和来源','Excerpt and source inserted'),
    offline:adapter?t('搜索暂时不可用','Search interrupted'):t('当前环境未连接搜索服务','Search unavailable'),
    empty:t('未找到相关资料','No matching sources'), cancelled:t('已取消搜索','Search cancelled')
  };
  const active=phase==='searching'||phase==='reading';
  const title=t('网页搜索','Web Search');
  function view(popover:boolean){
    return <section className="ic-web-surface" data-phase={phase}>
      {popover && <header><strong>{title}</strong><button type="button" aria-label={t('收起网页搜索','Hide web search')} onClick={onClose}><X size={17}/></button></header>}
      <div className="ic-web-viewport">
        {image?<img alt={t('搜索页面','Search page')} src={image}/>:<Globe size={30} aria-hidden/>}
      </div>
      <div className="ic-web-job" data-searching={active}>
        <span role="status">{labels[phase]}{query && <small>{query}</small>}</span>
        {active && <button type="button" onClick={()=>cancel.current()}>{t('取消','Cancel')}</button>}
        {result && <a href={result.url} title={result.title} rel="noopener noreferrer" target="_blank">{new URL(result.url).hostname}</a>}
        {adapter && (phase==='empty'||phase==='offline'||phase==='cancelled') && <button type="button" onClick={()=>retry(n=>n+1)}><RefreshCw size={14}/>{t('重试','Retry')}</button>}
      </div>
    </section>;
  }
  return <>
    {(!anchor || inline) && view(false)}
    {anchor && <AnchoredPanel anchor={anchor} id={id || 'web-search'} open={!!expanded} label={title} width={408} onClose={onClose}>
      {view(true)}
    </AnchoredPanel>}
  </>;
}
