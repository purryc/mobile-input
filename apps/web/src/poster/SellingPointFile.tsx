import {useEffect, useRef, useState} from 'react';
import {AuxiliaryPanel, DocumentWidget} from '@mobile-input/controls';
import type {CaptionTarget, SourcedCaption} from '../../../../packages/core/poster-file-source';

export function SellingPointFile({prompt, targets, close, adopted, status, onReading, includeDescriptions = false}: {
  prompt: string; targets: CaptionTarget[]; includeDescriptions?: boolean; close:()=>void;
  onReading?:(reading:boolean)=>void;
  adopted:(rows:SourcedCaption[],name:string)=>void; status:(text:string)=>void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const job = useRef<AbortController | null>(null);
  const [file,setFile] = useState<File>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  useEffect(()=>()=>{job.current?.abort();},[]);
  function select(next?: File) {
    if (!next) return;
    if (!/\.(pdf|txt|md|markdown)$/i.test(next.name) || !next.size || next.size>8*1024*1024) {
      setError('请选择 8 MB 以内的 PDF、TXT 或 Markdown 文件。');return;
    }
    setFile(next);setError('');status('待确认');
  }
  async function confirm() {
    if (job.current) return;
    if (!file) {setError('请先选择卖点文件。');return;}
    const controller=new AbortController();job.current=controller;setBusy(true);onReading?.(true);setError('');status('正在读取卖点');
    try {
      const bytes=new Uint8Array(await file.arrayBuffer());
      let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
      if(controller.signal.aborted)return;
      const response=await fetch('/api/workbuddy-demo/poster-selling-points',{
        method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
        body:JSON.stringify({prompt,targets,includeDescriptions,file:{name:file.name,mime:/\.pdf$/i.test(file.name)?'application/pdf':'text/plain',data:btoa(binary)}}),
      });
      const data=await response.json();
      if(!response.ok)throw Error(data.error || '读取失败，请重试。');
      if(!controller.signal.aborted)adopted(data.captions,file.name);
    } catch (err) {
      if(!controller.signal.aborted){setError(err instanceof Error ? err.message : '读取失败，请重试。');status('等待重试');}
    } finally {if(!controller.signal.aborted){job.current=null;setBusy(false);onReading?.(false);}}
  }
  return <AuxiliaryPanel title="卖点参考文件" busy={busy} onClose={close}>
    <div onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close();}}}>
      <input ref={picker} type="file" accept=".pdf,.txt,.md,.markdown" hidden onChange={e=>{select(e.target.files?.[0]);e.target.value='';}}/>
      <fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
        <DocumentWidget materials={file?[{id:'source',name:file.name}]:[]} onChoose={()=>picker.current?.click()}
          onRemoveMaterial={()=>{setFile(undefined);setError('');status('等待选择文件');}}
          onReset={()=>{setFile(undefined);setError('');status('等待选择文件');}} canReset={!!file}
          onDone={()=>void confirm()}/>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </div>
  </AuxiliaryPanel>;
}
