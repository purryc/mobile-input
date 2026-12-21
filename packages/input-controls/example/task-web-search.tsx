import {useEffect,useId,useRef,useState,type ReactNode,type RefObject} from 'react';
import {Globe,Check,Undo2} from 'lucide-react';
import {webSearchTopic,webInsertion} from '../../core/workbuddy-demo-web-search';
import {WidgetProvider} from '../src/environment';
import {WebSearchWidget,type WebPhase} from '../src/web-search-widget';
import {localBrowser} from './web-search-adapter';
import '../src/web-search.css';

export interface SearchExamples {
  open:number;
  toggle:(index:number)=>void;
  anchor:RefObject<HTMLElement|null>;
  id:string;
  widget:ReactNode;
}
interface Props {
  assetBase?:string;
  language:string;
  text:string;
  enabled:boolean;
  edit:(change:(latest:string)=>string)=>void;
  external?:{anchor:RefObject<HTMLElement|null>;open:boolean;hide:()=>void};
  examples?:(state:SearchExamples)=>ReactNode;
}

/** Key by draft ID. A change to the query supersedes its request. Other edits stay intact. */
export function TaskWebSearch({language,text,enabled,edit,examples,external,assetBase=''}:Props){
  const id=useId();
  const anchor=useRef<HTMLElement|null>(null);
  const [open,show]=useState(-1);
  const [phase,setPhase]=useState<WebPhase>('idle');
  const [settled,settle]=useState('');
  const [last,remember]=useState<{query:string;insertion:string}>();
  const en=language==='en';
  const query=webSearchTopic(text);
  const completed=!!last && last.query===query;
  const attached=completed && text.includes(last.insertion);
  const canStart=enabled && !!query && !completed &&
    (!!last || !/^【(?:网页参考|Web source)】/m.test(text));
  useEffect(()=>{
    if(!query){show(-1);remember(undefined);}
    if(!canStart){settle('');return;}
    const timer=setTimeout(()=>settle(query),900);
    return ()=>clearTimeout(timer);
  },[query,canStart]);
  const active=canStart && settled===query;
  // Retain the completed job and its final frame while the draft contains this reference.
  const start=active || attached ? query : '';
  const toggle=(index:number)=>show(v=>v===index?-1:index);
  function undo(){
    if(!last)return;
    edit(value=>value.replace(last.insertion,''));
    show(-1);
  }
  const undoAction=attached && <button type="button" onClick={undo}><Undo2 size={14}/>{en?'Undo insertion':'撤销插入'}</button>;
  const widget=<WebSearchWidget start={start} id={id} adapter={localBrowser} anchor={external?.anchor??anchor}
    expanded={external?.open??(open>=0)} inline={!!examples} onPhase={setPhase} onClose={external?.hide??(()=>show(-1))}
    onReference={ref=>{
      if(!active)return;
      const insertion=webInsertion(text,ref,en);
      edit(value=>webSearchTopic(value)===query && !value.includes(insertion)?value+insertion:value);
      remember({query,insertion});
    }}/>;
  const status=attached?(en?'Source added':'已插入来源')
    :phase==='offline'||phase==='empty'?(en?'Search incomplete':'未找到资料')
    :phase==='cancelled'?(en?'Search cancelled':'已取消搜索')
    :(en?'Searching the web':'正在搜索网页');
  if(!examples && !external && !start)return null;
  return <WidgetProvider language={language} assetBase={assetBase} translate={s=>en && s==='关闭辅助输入'?'Close panel':s}>
    {external ? widget : examples ? examples({open,toggle,anchor,id,widget}) : <div className="ic-web-task">
      <button type="button" ref={node=>{anchor.current=node;}} className="ic-web-trigger"
        aria-expanded={open===0} aria-controls={id} onClick={()=>toggle(0)}
        title={query}>{attached?<Check size={16}/>:<Globe size={16}/>}{status}</button>
      {widget}
      {undoAction}
    </div>}
    {(examples || external) && attached && <div className="ic-web-task ic-web-undo">{undoAction}</div>}
  </WidgetProvider>;
}
