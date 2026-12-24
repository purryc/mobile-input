import { parameterPresets, type ParameterKind } from "@mobile-input/controls/parameter-presets";
import { resizeParameter, snapParameter, wrapAngle } from "@mobile-input/controls/parameter-math";
import {
  parameterWidgets, validSemanticPlan, type SemanticRequest, type SemanticPlan, type Operation,
} from "../../../packages/core/workbuddy-semantic";
import {
  backgroundOwners, describeSelection, findOwner, ownerKey, slideTargets, slideValue, titleOwners,
  type LiveDeck, type SlideObject, type SlideIntent,
} from "../../../packages/core/live-deck";
import { currentParameter, parametersFor, type ParameterValue } from "../../../packages/core/slide-parameters";
import { applyDocumentEdit, type DocumentBinding } from "../../../packages/core/artifact-result-edit";
import type { DemoArtifact } from "../../../packages/core/workbuddy-demo-generation";

type Target = SemanticRequest["targets"][number];
type Candidate = Target & {key:string; truncated?:boolean};
export class Clarification extends Error {
  constructor(message:string, readonly incomplete = false) { super(message); }
}
const clarify = "请指定要修改的对象和改法";
async function understand(
  artifact:SemanticRequest["artifact"], text:string, current:number, candidates:Candidate[],
  signal:AbortSignal, voice=false,
): Promise<SemanticPlan> {
  const request:SemanticRequest = {
    artifact, text, current, ...(voice ? {voice:true} : {}),
    targets:candidates.map(({key,truncated,...data})=>data),
  };
  if (request.targets.length > 400 || text.length > 5000) throw Error("请缩小编辑范围后重试");
  const response = await fetch("/api/workbuddy-demo/interpret", {
    method:"POST", headers:{"Content-Type":"application/json"},body:JSON.stringify(request),signal,
  });
  if (!response.ok) throw Error(response.status === 504 ? "请稍后重试，模型响应超时，原文已保留" : "编辑模型不可用");
  const plan = await response.json();
  if (!validSemanticPlan(plan,request)) throw Error(clarify);
  if (plan.route === "clarify") throw new Clarification(plan.clarification || clarify,plan.incomplete);
  return plan;
}

// Interpret typed model values only. Relative amounts are evaluated independently for each member.
function parameterValue(o:SlideObject, kind:ParameterKind, value:string):ParameterValue {
  const current = currentParameter(o,kind);
  const preset = parameterPresets[kind];
  if (typeof current === "number") {
    const amount = value.startsWith("delta:") ? current + Number(value.slice(6)) : Number(value);
    if (!Number.isFinite(amount)) throw Error(clarify);
    return kind === "angle" ? wrapAngle(Math.round(amount))
      : snapParameter(amount,kind === "stroke-width" ? 0 : preset.min,preset.max,preset.step);
  }
  if (value.includes("x")) {
    const [width,height] = value.split("x").map(Number);
    return {width,height,locked:false};
  }
  const height = value.startsWith("height:");
  const n = value.startsWith("scale:") ? current.width * Number(value.slice(6))
    : Number(height ? value.slice(7) : value);
  if (!(n > 0)) throw Error(clarify);
  return resizeParameter(current,height ? "height" : "width",n,current.width/current.height,
    {...parameterPresets.size,max:1280});
}

function allowed(o:SlideObject, mini:boolean, prototype:boolean, sketch:boolean):Operation[] {
  const v = slideValue(o);
  if (v.hidden) return ["scan"];
  if (o.id === "notes") return ["text"];
  const ops:Operation[] = ["locate","delete","color",...parametersFor(o).map(k=>parameterWidgets[k])];
  if (o.type === "text") ops.push("text","font");
  if (o.type === "icon") ops.push("icon");
  if (o.role === "flow") {
    ops.push("scan");
    if (v.flowNodes?.length) ops.push("flow","font");
  } else if (o.type === "image" || (mini && o.component === "button")) ops.push("capture");
  if (o.role.startsWith("caption")) ops.push("file");
  if (o.type === "background") {
    ops.push("navigate");
    if (!prototype) ops.push("add-page","scan","sketch");
    if (mini) ops.push("gallery","capture");
    if (sketch) ops.push("extend-sketch");
  }
  return ops;
}

export async function slideSemantics(
  raw:string, deck:LiveDeck, fallback:string, selection:string[], signal:AbortSignal,
  voice=false, sketchKey?:string,
):Promise<SlideIntent[]> {
  const current = deck.pages.findIndex(p=>p.id===fallback.split("/")[0])+1;
  if (!current) throw Error(clarify);
  const candidates:Candidate[] = [];
  deck.pages.forEach((page,i)=>{
    const registry = slideTargets(page);
    for (const o of page.objects) {
      const v = slideValue(o);
      if (v.hidden && o.role !== "flow") continue;
      const key = ownerKey(page.id,o.id);
      const text = v.text ?? v.flowNodes?.join("→") ?? "";
      const selected = selection.length ? selection.includes(key) : key === fallback;
      const limit = i+1 === current || selected ? 1000 : 300;
      candidates.push({
        key,page:i+1,label:registry.label(o.id) ?? o.label,selected,
        allowed:allowed(o,page.prototype?.platform==="mini",!!page.prototype,sketchKey===key),
        context:[page.name,o.label,o.role,...(o.aliases??[]),...((page.regions??[]).filter(r=>r.primary===o.id).flatMap(r=>r.aliases)),
          'x='+Math.round(v.box.x),'y='+Math.round(v.box.y),v.color,v.fontFamily].filter(Boolean).join(" ").slice(0,500),
        text:text.slice(0,limit),truncated:text.length>limit,
      });
    }
  });
  const plan = await understand(deck.pages[0]?.prototype?"prototype":"slides",raw,current,candidates,signal,voice);
  const intents = plan.actions.map((a):SlideIntent=>{
    const members = [a.target,...(a.others??[])].map(n=>candidates[n]);
    const {key,page,truncated} = members[0];
    const pageId = deck.pages[page-1].id;
    const keys = members.map(t=>t.key);
    const base = {key,pageId,explicitTarget:true,explicitPage:page!==current,correction:plan.correction};
    const {kind,value} = a;
    if (members.some(t=>t.page!==page)) {
      const owners = findOwner(deck,key).object?.type==="background" ? backgroundOwners(deck) : titleOwners(deck);
      if (!["color","font"].includes(kind) || owners.length!==keys.length || !owners.every(k=>keys.includes(k)) ||
          (findOwner(deck,key).object?.type==="background" && (kind !== "color" || deck.pages[0]?.prototype?.platform!=="mini")))
        throw Error(clarify);
      base.key = owners.find(k=>k.startsWith(deck.pages[current-1].id+"/")) ?? key;
      base.pageId = base.key.split("/")[0];
      base.explicitPage = false;
      return {...base,kind:kind as "color"|"font",ownerKeys:owners,value:value||undefined,
        stylePatch:value ? (kind==="color"?{color:value}:{fontFamily:value}) : undefined};
    }
    if (kind==="file") return {...base,kind,targets:keys.map(k=>findOwner(deck,k).object!.id),includeDescriptions:value==="descriptions"};
    const group = keys.length>1 ? describeSelection(deck,keys) : undefined;
    if (kind==="text") {
      if (truncated) throw Error("请先选择较短的文字再改写");
      return {...base,kind,value};
    }
    if (kind==="flow") return {...base,kind:"text",value,flowNodes:value.split("→").map(s=>s.trim())};
    if (kind==="scan") {
      const newPage = value==="new";
      if ((findOwner(deck,key).object?.role==="flow") === newPage) throw Error(clarify);
      return {...base,kind,newPage};
    }
    if (kind==="extend-sketch" || kind==="sketch")
      return {...base,kind:"sketch",extendSketch:kind==="extend-sketch",openSketch:value==="open"};
    if (kind==="font") return {...base,group,kind,value:value||undefined,stylePatch:value ? {fontFamily:value}:undefined};
    if (kind==="icon" || kind==="color") return {...base,group,kind,value:value||undefined};
    if (kind==="capture" || kind==="gallery" || kind==="locate" || kind==="delete" || kind==="add-page" || kind==="navigate")
      return {...base,group,kind};
    const parameter = (Object.keys(parameterWidgets) as ParameterKind[]).find(k=>parameterWidgets[k]===kind);
    if (!parameter) throw Error(clarify);
    const values = value ? Object.fromEntries(keys.map(k=>[k,parameterValue(findOwner(deck,k).object!,parameter,value)])) : undefined;
    return {...base,group,kind:parameter,parameter:values?.[key],parameters:values};
  });
  // Keep simultaneous typeface and color changes in the same undo transaction.
  if (intents.length===2) {
    const color = intents.find(i=>i.kind==="color"), font = intents.find(i=>i.kind==="font");
    if (color?.value && font?.value && color.key===font.key &&
        JSON.stringify(color.ownerKeys??color.group?.keys)===JSON.stringify(font.ownerKeys??font.group?.keys))
      return [{...font,kind:"style",stylePatch:{color:color.value,fontFamily:font.value}}];
  }
  return intents;
}

export async function documentSemantics(
  artifact:DemoArtifact,raw:string,binding:DocumentBinding,signal:AbortSignal,
) {
  if (artifact.kind!=="document") throw Error(clarify);
  const candidates:Candidate[] = binding.targets.items.map(({id,value})=>({
    page:1,key:id,label:binding.targets.label(id)!,text:value.unit.text.slice(0,2000),
    selected:id===binding.pointedId,allowed:["text","font","color","delete","locate"],
  }));
  const plan = await understand("document",raw,1,candidates,signal);
  if (plan.route==="generate") return;
  const {kind,target,value} = plan.actions[0];
  if (kind==="text" && binding.targets.items[target].value.unit.text.length>2000)
    return {error:"请先选择较短的文字再改写"};
  const id = candidates[target].key;
  if (kind==="text" || kind==="delete" || kind==="locate")
    return applyDocumentEdit(artifact,binding.targets,id,{kind,value});
  if (kind==="color" || kind==="font") {
    const patch = Object.fromEntries(plan.actions.map(a=>[a.kind==="font"?"fontFamily":"color",a.value]));
    return applyDocumentEdit(artifact,binding.targets,id,{kind,patch});
  }
  throw Error(clarify);
}
