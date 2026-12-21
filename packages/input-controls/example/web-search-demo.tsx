import {useId,useRef,useState} from 'react';
import {TaskWebSearch} from './task-web-search';
import {AuxiliaryPanel} from '../src/auxiliary-panel';
import {InlineChip} from '../src/inline-chip';
import {webSearchTopic} from '../../core/workbuddy-demo-web-search';
import {ComposerStage} from './composer-stage';

export function WebSearchDemo({language,assetBase}:{language:string;assetBase:string}){
  const [text,setText]=useState('');
  const [composing,setComposing]=useState(false);
  const [dismissed,dismiss]=useState(false);
  const id=useId();
  const details=useRef<HTMLDetailsElement>(null);
  const refs=useRef<(HTMLSpanElement|null)[]>([]);
  const en=language==='en';
  const topic=webSearchTopic(text);
  const title=en?'Web Search':'网页搜索';
  return <div className="lite-composer-preview input-controls-theme">
    <textarea className="controls-web-draft" aria-label={en?'Task input':'任务输入'} value={text} rows={3} style={{fieldSizing:'content',maxHeight:200}}
      onChange={e=>setText(e.target.value)}
      onCompositionStart={()=>setComposing(true)} onCompositionEnd={()=>setComposing(false)}
      placeholder={en?'Look up the Louvre and draft a visitor guide':'帮我上网查一下故宫博物院，整理成参观指南'}/>
    <TaskWebSearch assetBase={assetBase} text={text} language={language} edit={setText} enabled={!composing}
      examples={({open,toggle,anchor,id:panelId,widget})=><>
        <div className="lite-specimens">
          {(['needs-input','default-selected','ambiguous-recommendation'] as const).map((state,i)=>{
            const label=i===0?title:i===1?(topic|| (en?'Web source':'网页资料')):(en?'Find sources':'查找网页资料');
            return <div className="lite-specimen" key={state} data-example={state}>
              <span id={id+i} className="lite-state-label">{(en?['Needs input','Selected','Recommendation']:['待补充','已选','推荐'])[i]}</span>
              <span ref={node=>{refs.current[i]=node;}} className="controls-chip-anchor">
                {i===2 && dismissed?<button type="button" className="controls-restore" onClick={()=>dismiss(false)}>{en?'Restore':'恢复推荐'}</button>:
                <InlineChip token={{kind:'web-search',id:id+i,role:title,label,phrase:'',value:i===1?label:'',
                  iconPath:'M17.5 10.3A7.2 7.2 0 1 1 3.1 10.3a7.2 7.2 0 1 1 14.4 0ZM15.4 15.4l5.5 5.5',
                  semanticState:state,origin:i===2?'recommended':'manual',removable:i===2}}
                  expanded={open===i} controlsId={panelId} describedBy={id+i}
                  onRemove={i===2?()=>{dismiss(true);if(open===i)toggle(i);}:undefined}
                  onOpen={()=>{anchor.current=refs.current[i];toggle(i);}}/>}
              </span>
            </div>;
          })}
        </div>
        <details className="lite-widget-preview" ref={details} open>
          <summary className="ic-glass-action">{en?'Standalone widget':'独立 Widget'}</summary>
          <ComposerStage kind="web-search">
            <div className="lite-inline-panel" style={{width:408,maxWidth:'100%'}}>
              <AuxiliaryPanel title={title} onClose={()=>{if(details.current)details.current.open=false;}}>{widget}</AuxiliaryPanel>
            </div>
          </ComposerStage>
        </details>
      </>}/>
  </div>;
}
