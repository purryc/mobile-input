import { newDemoDraft, type DemoState } from "../../../../packages/core/workbuddy-demo-state";
import type { DemoArtifact } from "../../../../packages/core/workbuddy-demo-generation";
import { flowLayer } from "../../../../packages/core/live-deck";
import type { LiveDeck, LiveSlide, SlideObject, SlideRole, SlideBox, SlideRegion, SlideValue } from "../../../../packages/core/live-deck";
const ink = "#F4F1EC", rose = "#EF655F", muted = "#AEB3BE";
const asset = "./assets/xiaoyi-work/";
const rect = (x:number,y:number,width:number,height:number):SlideBox => ({x,y,width,height});
function text(id:string, role:SlideRole, label:string, content:string, box:SlideBox, size=26, color=ink, extra:Partial<SlideObject>={}):SlideObject {
  return {id,role,label,type:"text",size,index:0,version:0,...extra,entries:[{id:"initial",at:0,prompt:"产品资料模板 · 2026-11-02",kind:"text",value:{text:content,color,box}}]};
}
function background() { return {...text("background","background","背景","",rect(0,0,1280,720),0,"#14181F"),type:"background" as const}; }
function image(id:string,label:string,src:string,box:SlideBox,extra:Partial<SlideValue>={},aliases:string[]=[]):SlideObject {
  const o=text(id,"product",label,label,box,0,ink,{aliases});
  return {...o,type:"image",entries:[{...o.entries[0],value:{...o.entries[0].value,src,imageFit:label==="场景大图"?"cover":"contain",...extra}}]};
}
function region(id:string,label:string,ids:string[],aliases:string[],surface=false):SlideRegion {
  return {id,label,primary:ids.find(id=>id.startsWith("caption")||id.startsWith("step-title"))??ids[0],objectIds:ids,aliases,surface};
}
function chrome(n:number,section:string):SlideObject[] { return [
  text("eyebrow","eyebrow","页眉",`HUAWEI  /  MATEBOOK FOLD     ·     ${section}`,rect(64,36,1080,26),16,muted,{style:{tracking:1.8},aliases:["页眉"]}),
  text("page-number","note","页码",`0${n} / 05`,rect(1118,657,98,24),16,muted,{style:{align:"right"}}),
]; }
const note=(content:string)=>text("source-note","note","资料注释",content,rect(64,656,1024,28),15,"#A1A7B3",{aliases:["资料注释","来源说明"]});
const title=(content:string,box=rect(64,104,1152,90),size=54)=>text("title","title","主标题",content,box,size,ink,{style:{weight:700,lineHeight:1.15},aliases:["主标题"]});
function feature(i:number,caption:string,description:string,proof:string,icon:string) {
  const x=88+(i-1)*388, groupId=`feature${i}`;
  return [
    {...text(`icon${i}`,`icon${i}` as SlideRole,`第${i}枚图标`,icon,rect(x,300,64,64),32,rose,{groupId,aliases:[`第${["一","二","三"][i-1]}枚图标`,["左边图标","中间图标","右边图标"][i-1],["左边卖点的图标","中间卖点的图标","右边卖点的图标"][i-1]]}),type:"icon" as const},
    text(`caption${i}`,`caption${i}` as SlideRole,`第${i}行卖点`,caption,rect(x,395,310,48),34,ink,{groupId,style:{weight:600,align:"left"}}),
    text(`description${i}`,"detail",`第${i}条卖点说明`,description,rect(x,465,310,90),24,muted,{groupId,aliases:[`第${["一","二","三"][i-1]}条卖点说明`,`第${["一","二","三"][i-1]}行卖点说明`,`第${["一","二","三"][i-1]}列说明`]}),
    text(`evidence${i}`,"detail",`第${i}条卖点依据`,proof,rect(x,578,310,30),18,rose,{groupId,aliases:[`第${["一","二","三"][i-1]}条依据`]}),
  ];
}
const templateRevision = 3;
export function createLiveDeck():LiveDeck {
 const pages:LiveSlide[]=[
  {id:"cover",name:"展开，是大屏工作台",theme:"dark-product",objects:[background(),...chrome(1,"PRODUCT INTRODUCTION"),
    title("展开，是大屏\n工作台",rect(64,157,565,166),64),
    text("subtitle","subtitle","副标题","华为 MateBook Fold 非凡大师",rect(68,354,565,42),29,ink),
    text("positioning","detail","产品定位","折叠收纳，展开对照。\n让资料与创作，在同一块屏幕上继续。",rect(68,420,505,86),24,muted,{aliases:["产品定位","定位说明"]}),
    image("product","产品图",asset+"live-deck-fold-forms.png",rect(624,160,592,375),{imageWidth:1280,imageHeight:720,imageViewport:rect(628,184,636,354),outline:"M633 363 L640 377 L940 531 L951 531 L1230 389 L1252 376 L1258 366 L1201 189 L1185 192 L950 322 L940 322 L705 192 L690 189 L639 344 L637 365 Z"},["产品图","折叠形态图","hero image"]),
    text("stat1","stat","展开尺寸","18 英寸",rect(68,551,290,56),44,ink,{groupId:"stat1",style:{weight:600},aliases:["展开尺寸","第一项数据"]}),
    text("stat1-label","detail","展开比例","展开屏幕 · 4:3",rect(68,612,290,30),20,muted,{groupId:"stat1"}),
    text("stat2","stat","半折尺寸","13 英寸",rect(457,551,290,56),44,ink,{groupId:"stat2",style:{weight:600},aliases:["半折尺寸","第二项数据"]}),
    text("stat2-label","detail","半折比例","半折形态 · 3:2",rect(457,612,290,30),20,muted,{groupId:"stat2"}),
    text("stat3","stat","产品重量","约 1.16 kg",rect(846,551,354,56),44,ink,{groupId:"stat3",style:{weight:600},aliases:["产品重量","第三项数据"]}),
    text("stat3-label","detail","重量条件","含电池，不含键盘",rect(846,612,354,30),20,muted,{groupId:"stat3"}),
    note("资料基线 2026.11.02 · 屏幕尺寸按标准矩形测量，实际可视区域略小"),
  ],regions:[region("identity","产品定位",["title","subtitle","positioning"],["产品定位区"]),region("hero","折叠产品图",["product"],["右边大图"]),...[1,2,3].map(i=>region(`stat${i}`,`第${i}项数据`,[`stat${i}`,`stat${i}-label`],[]))]},
  {id:"features",name:"三种工作需要",theme:"dark-product",objects:[background(),...chrome(2,"WHY IT MATTERS"),
    title("一块屏幕，适应三种工作需要",rect(64,105,1152,80),52),
    text("subtitle","subtitle","副标题","把空间、表达与材料流转，放回真实任务。",rect(66,202,1110,40),26,muted),
    ...feature(1,"大屏看全局","原始资料与正在编辑的内容\n并排呈现，减少来回切换。","18 英寸展开屏幕 / 4:3","显示器"),
    ...feature(2,"多方式表达","长文用键鼠，选取用触控，\n批注与草图使用适配手写笔。","键鼠 · 触控 · HUAWEI M-Pen 3","羽毛"),
    ...feature(3,"跨设备衔接","在受支持的设备与应用间，\n连接、传送并继续处理资料。","先连接授权，再检查材料可用性","连接"),
    note("资料基线 2026.11.02 · 手写笔与跨设备能力取决于系统、应用及设备适配"),
  ],regions:[1,2,3].map(i=>region(`feature${i}`,`第${i}组卖点`,[`icon${i}`,`caption${i}`,`description${i}`,`evidence${i}`],[`第${["一","二","三"][i-1]}组卖点`,["左边的卖点","中间的卖点","右边的卖点"][i-1],["左边卖点","中间卖点","右边卖点"][i-1]],true))},
  {id:"scenes",name:"从资料到提案",theme:"dark-product",objects:[background(),...chrome(3,"IN YOUR WORKFLOW"),
    title("从资料到提案，在同一工作台继续",rect(64,104,1152,80),48),
    text("subtitle","subtitle","副标题","让参考信息与当前任务保持在同一个视野。",rect(66,199,1150,40),26,muted),
    image("product","场景大图",asset+"live-deck-work-scene.png",rect(64,282,724,338),{imageWidth:1242,imageHeight:718},["场景大图","场景图","场景图片","产品图","hero image"]),
    text("body","body","场景介绍","01  对照资料",rect(836,288,380,42),29,ink,{groupId:"scene1",style:{weight:600},aliases:["对照资料","第一步"]}),
    text("scene-detail1","detail","资料说明","左侧保留原始信息，\n右侧组织演示内容。",rect(836,337,380,70),24,muted,{groupId:"scene1"}),
    text("scene-title2","detail","调整提案","02  调整提案",rect(836,415,380,42),29,ink,{groupId:"scene2",style:{weight:600},aliases:["调整提案","第二步"]}),
    text("scene-detail2","detail","提案说明","用键鼠处理结构与措辞，\n保留可继续编辑的文件。",rect(836,464,380,70),24,muted,{groupId:"scene2"}),
    text("scene-title3","detail","标注反馈","03  标注反馈",rect(836,542,380,42),29,ink,{groupId:"scene3",style:{weight:600},aliases:["标注反馈","第三步"]}),
    text("scene-detail3","detail","反馈说明","用适配的笔与应用记录想法。",rect(836,591,380,40),23,muted,{groupId:"scene3"}),
    note("场景图片为 AI 示意，非功能实测 · 应用与外设需适配 · 资料基线 2026.11.02"),
  ],regions:[region("scene-image","场景大图",["product"],["左边大图"]),... [1,2,3].map(i=>region(`scene${i}`,`场景步骤${i}`,[i===1?"body":`scene-title${i}`,`scene-detail${i}`],[]))]},
  {id:"closing",name:"让工作随形态继续",theme:"dark-product",objects:[background(),...chrome(4,"FROM INPUT TO OUTCOME"),
    title("让工作随形态继续",rect(64,110,1152,90),64),
    text("body","body","产品价值","真正的价值，是让材料顺畅走到可交付成果。",rect(66,202,1150,45),28,muted,{aliases:["产品价值"]}),
    ...[ ["会前准备","收集资料，\n确认来源与版本。","输入  /  参考材料"], ["现场修改","对照原文，\n调整结构与表达。","处理  /  可编辑提案"], ["会后交付","核对决定，\n保存并交付成果。","输出  /  源文件与 PDF"] ].flatMap(([heading,body,result],i)=>{
      const y=284+i*104, groupId=`step${i+1}`;
      return [
        text(`step-number${i+1}`,"detail",`步骤${i+1}编号`,`0${i+1}`,rect(88,y,78,60),40,rose,{groupId,style:{weight:500}}),
        text(`step-title${i+1}`,"detail",`第${i+1}步标题`,heading,rect(190,y+5,220,52),34,ink,{groupId,style:{weight:600},aliases:[heading,`第${["一","二","三"][i]}步`,...(i===2?["最后一步"]:[])]}),
        text(`step-detail${i+1}`,"detail",`第${i+1}步说明`,body.replace("\n",""),rect(432,y+12,488,40),24,muted,{groupId,aliases:[`第${["一","二","三"][i]}步说明`]}),
        text(`step-output${i+1}`,"detail",`第${i+1}步成果`,result,rect(949,y+16,238,32),18,rose,{groupId,aliases:[`第${["一","二","三"][i]}步成果`]}),
      ];
    }),
    text("subtitle","subtitle","结束语","从你的真实工作流开始验证",rect(64,622,1152,34),26,ink,{aliases:["结束语"]}),
    note("场景流程为使用建议，不代表自动执行能力 · 资料基线 2026.11.02"),
  ],regions:[1,2,3].map(i=>region(`step${i}`,`第${i}步`,[`step-number${i}`,`step-title${i}`,`step-detail${i}`,`step-output${i}`],[],true))},
  {id:"workflow",name:"业务流程图",theme:"dark-product",objects:[
    background(), ...chrome(5,"BUSINESS PROCESS"),
    title("业务流程图",rect(64,104,1152,80),52),
    flowLayer(rect(64,206,1152,434)),
  ]},
 ];
 return {version:1,templateVersion:2,templateRevision,id:crypto.randomUUID(),currentPageId:"cover",pages,drafts:{},messages:[{id:crypto.randomUUID(),role:"assistant",text:"已打开五页产品演示，可以逐页修改文字、颜色和图片。"}]};
}
/** Upgrade seed fields only when no revision has changed that field. Keep one original snapshot. */
export function upgradeLiveDeck(deck:LiveDeck):LiveDeck {
  if (deck.source === "generated") return deck;
 if ((deck.templateVersion??1)>2 || (deck.templateVersion===2 && (deck.templateRevision??0)>=templateRevision)) return deck;
 const fresh=createLiveDeck();
 const pages=fresh.pages.map(np=>{
   const op=deck.pages.find(p=>p.id===np.id); if(!op)return np;
   // Never mix positions from an edited closing slide with a new row grid.
   if (np.id==="closing" && op.objects.some(o=>o.version>0 || o.entries.length>1)) return op;
   const objects=np.objects.map(no=>{
     const oo=op.objects.find(o=>o.id===no.id);if(!oo)return no;
     const original=oo.entries[0].value, newBase=no.entries[0].value;
     const keys=new Set([...Object.keys(original),...Object.keys(newBase)]) as Set<keyof SlideValue>;
     const imageKeys: (keyof SlideValue)[]=["src","outline","imageWidth","imageHeight","imageViewport","imageFit"];
     const imageEdited=oo.entries.some(e=>imageKeys.some(k=>JSON.stringify(e.value[k])!==JSON.stringify(original[k])));
     const unchanged=[...keys].filter(k=>!(imageEdited&&imageKeys.includes(k))&&oo.entries.every(e=>JSON.stringify(e.value[k])===JSON.stringify(original[k])));
     return {...no,...oo,groupId:no.groupId,aliases:no.aliases,style:no.style,size:no.size,entries:oo.entries.map(e=>({...e,value:{...e.value,...Object.fromEntries(unchanged.map(k=>[k,newBase[k]]))}}))};
   });
   return {...np,objects:[...objects,...op.objects.filter(o=>!objects.some(n=>n.id===o.id))]};
 });
 return {...deck,templateVersion:2,templateRevision,templateBackup:deck.templateBackup??{templateVersion:deck.templateVersion??1,pages:deck.pages,currentPageId:deck.currentPageId,drafts:deck.drafts,messages:deck.messages},pages:[...pages,...deck.pages.filter(p=>!pages.some(n=>n.id===p.id))]};
}
export function ensureSavedPresentationTask(state: DemoState): DemoState {
  const existing = state.drafts.find(d => d.sample === "slides" ||
    d.requests.some(r => r.artifacts?.some(a => a.liveDeck && a.liveDeck.source !== "generated")));
  if (existing) {
    return { ...state, drafts: state.drafts.map(d => d !== existing ? d : {
      ...d,
      sample: "slides",
      requests: d.requests.map(r => ({
        ...r, artifacts: r.artifacts?.map(a => a.liveDeck && a.liveDeck.source !== "generated"
          ? { ...a, liveDeck: upgradeLiveDeck(a.liveDeck) } : a),
      })),
    }) };
  }
  const liveDeck = createLiveDeck();
  const artifact: DemoArtifact = {
    kind: "slides",
    id: crypto.randomUUID(),
    title: "华为折叠 PC · 产品演示",
    model: "local-layered-presentation-template",
    liveDeck,
    deck: {
      schemaVersion: 1,
      id: liveDeck.id,
      title: "华为折叠 PC · 产品演示",
      assets: [],
      input: { text: "内置产品演示", parameters: [] },
      layoutNotes: "16:9 layered Live presentation",
      model: "local-template",
      pages: liveDeck.pages.map((p) => ({
        id: p.id,
        label: p.name,
        title: p.objects.find((o) => o.role === "title")!.entries[0].value
          .text!,
        body: "",
        notes: "",
        layout: "cover",
        photoIds: [],
        background: "#14181F",
        primary: rose,
        textColor: ink,
        imageFit: "contain",
      })),
    },
  };
  const draft = { ...newDemoDraft(), sample: "slides" as const, title: "编辑产品演示 PPT" };
  draft.requests = [
    {
      id: crypto.randomUUID(),
      at: Date.now(),
      text: "打开五页折叠 PC 产品演示模板",
      parameters: [],
      materials: [],
      status: "complete",
      artifacts: [artifact],
    },
  ];
  return { ...state, drafts: [...state.drafts, draft] };
}
