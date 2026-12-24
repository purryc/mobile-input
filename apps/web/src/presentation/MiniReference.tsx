import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { AuxiliaryPanel, ImageWidget, ScreenCaptureWidget, type CaptureMaterial } from "@mobile-input/controls";
import type {SlideValue} from "../../../../packages/core/live-deck";

// Sample the dominant saturated UI accent and the light surface. Never persist source pixels.
async function styleFromCrop(blob:Blob) {
  const image=await createImageBitmap(blob);
  const canvas=document.createElement("canvas");
  canvas.width=128;canvas.height=192;
  const ctx=canvas.getContext("2d")!;
  ctx.drawImage(image,0,0,128,192);image.close();
  const pixels=ctx.getImageData(0,0,128,192).data;
  const bins=new Map<number,number[]>();
  const light=[0,0,0,0];
  for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);
    if(hi-lo<28 && lo>205){light[0]+=r;light[1]+=g;light[2]+=b;light[3]++}
    if(hi-lo<90||hi<145)continue;
    const key=(r>>5)*64+(g>>5)*8+(b>>5);
    const bin=bins.get(key)??[0,0,0,0];
    bin[0]+=r;bin[1]+=g;bin[2]+=b;bin[3]++;bins.set(key,bin);
  }
  const dominant=[...bins.values()].sort((a,b)=>b[3]-a[3])[0];
  if(!dominant||dominant[3]<15||!light[3])throw Error("请框选包含浅色底和醒目按钮的区域");
  const hex=(bin:number[])=>"#"+bin.slice(0,3).map(n=>Math.round(n/bin[3]).toString(16).padStart(2,"0")).join("");
  // Keep white lettering legible on the accent button.
  while (dominant.slice(0,3).reduce((sum,n,i)=>{
    const c=n/dominant[3]/255;
    return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },0)>.174) for(let i=0;i<3;i++)dominant[i]*=.975;
  return {menuReference:{accent:hex(dominant),surface:hex(light)}};
}

// Only the pulse of a colored subject on a light background is supported.
async function pulseFromClip(blob:Blob,signal:AbortSignal) {
  const video=document.createElement("video"),url=URL.createObjectURL(blob);
  video.src=url;video.muted=true;video.playbackRate=3;
  const canvas=document.createElement("canvas");canvas.width=canvas.height=80;
  const ctx=canvas.getContext("2d",{willReadFrequently:true})!;
  const samples:{t:number,n:number}[]=[];
  try{
    await video.play();
    const end=performance.now()+5500;
    while(!video.ended && video.currentTime<6 && performance.now()<end && !signal.aborted){
      ctx.drawImage(video,0,0,80,80);
      const pixels=ctx.getImageData(0,0,80,80).data;
      let n=0;
      for(let i=0;i<pixels.length;i+=4){
        const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
        if(Math.max(r,g,b)-Math.min(r,g,b)>64)n++;
      }
      if(n>15)samples.push({t:video.currentTime,n});
      await new Promise(r=>setTimeout(r,22));
    }
    const counts=samples.map(s=>s.n).sort((a,b)=>a-b);
    const low=counts[Math.floor(counts.length*.1)],high=counts[Math.floor(counts.length*.9)];
    if(counts.length<8||high<low*1.08)throw Error("请框住跳动的图案，至少录一次完整的放大和缩小");
    const peaks:number[]=[];
    let ready=true;
    for(const {t,n} of samples){
      if(n<low+(high-low)*.35)ready=true;
      if(ready && n>low+(high-low)*.75){peaks.push(t);ready=false}
    }
    const period=peaks.length>1?(peaks.at(-1)!-peaks[0])/(peaks.length-1):samples.at(-1)!.t;
    return {pulse:{ms:Math.round(Math.min(720,Math.max(360,period*440))),scale:Math.min(1.12,1+(Math.sqrt(high/low)-1)*.45)}};
  }finally{video.pause();URL.revokeObjectURL(url)}
}

// The ordering sample pairs the sampled accent with a local photo and a fixed card style.
async function prepareMenu(blob:Blob){
  const photo=new Image();
  photo.src="./assets/xiaoyi-work/hotpot-table.jpg";
  const [style]=await Promise.all([
    styleFromCrop(blob),photo.decode().catch(()=>{throw Error("火锅照片加载失败，请重试")}),
    new Promise(resolve=>setTimeout(resolve,1600))
  ]);
  return style;
}

export function MiniReference({motion,owner,language,onAdopt,onCancel,canvas,menuSample,gallery}:{
  gallery:boolean;
  canvas:HTMLElement|null;menuSample:boolean;
  motion:boolean;owner:string;language:string;onAdopt:(patch:Partial<SlideValue>)=>void;onCancel:()=>void;
}){
  const [items,setItems]=useState<CaptureMaterial[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const file=useRef<HTMLInputElement>(null);
  const [photo,setPhoto]=useState<File>();
  const [preview,setPreview]=useState("");
  useEffect(()=>{
    if(!photo){setPreview("");return}
    const url=URL.createObjectURL(photo);
    setPreview(url);
    return ()=>URL.revokeObjectURL(url);
  },[photo]);
  const job=useRef<AbortController|null>(null);
  useEffect(()=>()=>job.current?.abort(),[]);
  async function commit(){
    const item=gallery ? photo && {blob:photo} : items[0];
    if(!item||busy)return;
    const controller=new AbortController();job.current=controller;
    setBusy(true);setError("");
    try{
      const result=motion ? await pulseFromClip(item.blob,controller.signal) :
        menuSample ? await prepareMenu(item.blob) : await styleFromCrop(item.blob);
      if(!controller.signal.aborted)onAdopt(gallery && "menuReference" in result
        ? {menuReference:{...result.menuReference,source:"gallery"}} : result);
    }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"无法读取参考，请重试")}
    finally{if(!controller.signal.aborted)setBusy(false)}
  }
  if (busy && !motion && menuSample && canvas) return createPortal(
    <div className="menu-preparing" role="status">
      <span>正在应用参考风格…</span>
    </div>, canvas);
  if(gallery) return <AuxiliaryPanel title="图库" onClose={onCancel}>
    <input type="file" ref={file} hidden accept="image/*" onChange={e=>{
      const next=e.currentTarget.files?.[0];
      if(next){setPhoto(next);setError("")}
      e.currentTarget.value="";
    }}/>
    <ImageWidget busy={busy} onChoose={()=>file.current?.click()}
      canReset={!!photo} onReset={()=>{setPhoto(undefined);setError("")}}
      onDone={()=>photo ? void commit() : file.current?.click()}>
      {preview && <img src={preview} alt="参考图预览" style={{width:"100%",maxHeight:180,objectFit:"contain"}}/>}
    </ImageWidget>
    {error&&<span role="alert">{error}</span>}
  </AuxiliaryPanel>;
  return <div className="pe-refinement input-controls-theme" style={{width:288,padding:12,background:"white",borderRadius:14}}>
    {busy ? <span role="status">正在提取{motion?"跳动节奏":"参考色"}…</span> :
    <ScreenCaptureWidget ownerId={owner} language={language} items={items} screenIntent={motion?"recording":"screenshot"}
      onAdd={item=>{setItems([item]);setError("")}} onRemove={()=>{setItems([]);setError("")}}
      onCancel={onCancel} onConfirm={commit}/>}
    {error&&<span role="alert">{error}</span>}
  </div>;
}
