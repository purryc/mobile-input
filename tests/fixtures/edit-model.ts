// Playwright only: replay the original deterministic sample scenarios as model responses.
// Production and the real-provider tests never import this from the editor or server.
import type { Page } from "@playwright/test";
import { createLiveDeck } from "../../apps/web/src/presentation/seed";
import { ensureDemoSamples } from "../../apps/web/src/workbuddy-demo-samples";
import { newDemoState } from "../../packages/core/workbuddy-demo-state";
import { ownerKey, describeSelection, slideTargets, slideValue } from "../../packages/core/live-deck";
import { isParameter } from "../../packages/core/slide-parameters";
import { parameterWidgets, type SemanticRequest, type SemanticAction } from "../../packages/core/workbuddy-semantic";
import { resolveSlideIntent, requestsDrawing, splitSlideActions } from "./legacy-edit-fixture";

function fixture({artifact,text,current,targets}:SemanticRequest) {
  const actions:SemanticAction[]=[];
  const sketch=targets.findIndex(t=>t.allowed.includes("extend-sketch"));
  if(sketch>=0 && text.includes("三张产品图"))
    return {route:"edit",actions:[{target:sketch,kind:"extend-sketch",value:""}]};
  const selected=targets.findIndex(t=>t.selected);
  const byLabel=(label:string,page=current)=>targets.findIndex(t=>t.page===page && t.label===label);
  const plan=()=>actions.length ? {route:"edit",correction:text.startsWith("不对"),actions} : {route:"clarify",actions};
  if(artifact==="document"){
    const first=byLabel("正文 1"),second=byLabel("正文 2");
    switch(text.trim()){
      case "正文 2": actions.push({target:second,kind:"locate",value:""});break;
      case "正文 2改成红色、微软雅黑": actions.push({target:second,kind:"color",value:"#C92A2A"},{target:second,kind:"font",value:"Microsoft YaHei"});break;
      case "第二段正文改为发布会准备": actions.push({target:second,kind:"text",value:"发布会准备"});break;
      case "删除正文 1": actions.push({target:first,kind:"delete",value:""});break;
      case "把这个改成开场文字": actions.push({target:selected,kind:"text",value:"开场文字"});break;
      case "第二段正文改成蓝色": case "正文 2 改成蓝色": actions.push({target:second,kind:"color",value:"#2878D4"});break;
      default:return {route:"generate",actions};
    }
    return plan();
  }
  // Generated examples and edited/renumbered objects differ from the static sample.
  const direct=(target:number,kind:SemanticAction["kind"],value="")=>({route:"edit",actions:[{target,kind,value}]});
  if (text==="图片再透明一点")return direct(byLabel("图片"),"透明度","delta:-15");
  if (text==="图片2旋转15度")return direct(byLabel("图片 2"),"角度","15");
  if (text==="数据一改成红色")return direct(byLabel("数据 1"),"color","#C92A2A");
  if (text==="删除注释" && byLabel("注释")<0) return {route:"clarify",actions,clarification:"这一页没有可删除的注释"};
  if (text==="图片改成黑体") return {route:"clarify",actions,clarification:"图片没有可调整字体的文字"};
  if (text==="第五页重新扫描。" || text==="我这边加一个手绘流程")
    return direct(targets.findIndex(t=>t.page===current && t.allowed.includes("scan") && !t.allowed.includes("navigate")),"scan");
  if (byLabel("讲稿")>=0) {
    const titles=targets.flatMap((t,i)=>t.label==="主标题"?[i]:[]);
    const [target,...others]=titles;
    switch(text){
      case "第二页第二条改成检查车灯。":return direct(byLabel("列表项 2",2),"text","检查车灯");
      case "把这个改为佩戴头盔。":return direct(selected,"text","佩戴头盔");
      case "改成安全第一":return direct(selected,"text","安全第一");
      case "所有页主标题改成红色、微软雅黑":return {route:"edit",actions:[{kind:"color",target,others,value:"#C92A2A"},{kind:"font",target,others,value:"Microsoft YaHei"}]};
      case "标题改成蓝色，产品图换成我的截图":return {route:"edit",actions:[{kind:"color",target:byLabel("主标题"),value:"#2878D4"},{kind:"capture",target:byLabel("图片"),value:""}]};
      case "产品图换成我的截图":return direct(byLabel("图片"),"capture");
      case "第二页讲稿改成骑行前请检查装备":return direct(byLabel("讲稿",2),"text","骑行前请检查装备");
      case "第二页第三个列表项字号改成30":return direct(byLabel("列表项 3",2),"字号","30");
    }
  }
  if(artifact==="prototype"){
    if(text==="输入框 2 改为几点到店")return direct(byLabel("输入框 2"),"text","几点到店");
    if(text==="按钮文字改为去预约")return direct(byLabel("按钮"),"text","去预约");
    if(text==="按钮圆角改为20")return direct(byLabel("按钮"),"圆角","20");
    if(text==="这个改成红色。")return direct(selected,"color","#C92A2A");
  }
  const deck=artifact==="prototype"?ensureDemoSamples(newDemoState()).drafts.find(d=>d.sample==="haidilao")!.requests[0].artifacts[0].liveDeck!:createLiveDeck();
  const page=deck.pages[current-1];
  if(!page) return plan();
  deck.currentPageId=page.id;
  const ids=new Map<string,number>();
  for(const [i,p] of deck.pages.entries()){
    const registry=slideTargets(p);
    for(const o of p.objects){
      const idx=o.role==="flow"?targets.findIndex(t=>t.page===i+1 && t.allowed.includes("scan") && !t.allowed.includes("navigate")):byLabel(registry.label(o.id)??o.label,i+1);
      if(idx<0) continue;
      ids.set(ownerKey(p.id,o.id),idx);
      if(targets[idx].allowed.includes("flow")) Object.assign(slideValue(o),{hidden:false,flowNodes:["A","B"]});
    }
  }
  const keys=[...ids].filter(([,i])=>targets[i].selected).map(([k])=>k);
  let fallback=keys[0]??ownerKey(page.id);
  const group=keys.length>1?describeSelection(deck,keys):undefined;
  for(const part of splitSlideActions(text.replace(/^不对，/,""))){
    const hint=resolveSlideIntent(part,deck,fallback,group);
    const {kind,parameter}=hint;
    if(kind==="wait") continue;
    fallback=hint.key??ownerKey(hint.pageId);
    const members=hint.ownerKeys??hint.group?.keys??hint.targets?.map(id=>ownerKey(hint.pageId,id))??[hint.key??ownerKey(hint.pageId,"background")];
    const [target,...others]=members.map(k=>ids.get(k)!);
    const add=(kind:SemanticAction["kind"],value="")=>actions.push({target,others,kind,value});
    if(kind==="style"){
      add("color",hint.stylePatch?.color);add("font",hint.stylePatch?.fontFamily);
    } else if(isParameter(kind)) add(parameterWidgets[kind],typeof parameter==="object"?parameter.width+"x"+parameter.height:parameter?.toString());
    else if(kind==="sketch") add("sketch",requestsDrawing(text)?"open":"");
    else if(kind==="file") add("file",text.includes("说明")?"descriptions":"");
    else if(hint.flowNodes) add("flow",hint.flowNodes.join("→"));
    else add(kind,hint.value);
  }
  return plan();
}
export async function mockEditModel({page}:{page:Page}){
  await page.route("**/api/workbuddy-demo/slide-layout", async route=>{
    const {columnSample,strokes}=route.request().postDataJSON();
    if(!columnSample) return route.fallback();
    await new Promise(r=>setTimeout(r,400));
    return route.fulfill({json:{layout:strokes.length===6?"columns":"clarify"}});
  });
  await page.route("**/api/workbuddy-demo/interpret",route=>route.fulfill({json:fixture(route.request().postDataJSON())}));
}
