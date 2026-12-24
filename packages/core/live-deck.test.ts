import { splitSlideActions, resolveSlideIntent, slideTargetMention } from "../../tests/fixtures/legacy-edit-fixture";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createLiveDeck } from "../../apps/web/src/presentation/seed";
import {
  groupSlideChanges,
  appendBlankSlide,
  changeSlideObject,
  findOwner,
  titleOwners,
  slideValue,
  slideComponentType, slideTargetName,
  type LiveDeck,
  undoSlideObject,
  deckSteps,
} from "./live-deck";
test("plain language is a rewrite instruction unless literal copy is specified", () => {
  const deck = createLiveDeck();
  const parse = (s:string) => resolveSlideIntent(s,deck,"closing/body");
  for (const text of ["文本改成人话。","把这段话改成大白话","正文改成口语化一点","说人话"]) {
    const intent = parse(text);
    assert.equal(intent.kind,"wait");
    assert.equal(intent.plainRewrite,true);
    assert.equal(intent.key,"closing/body");
  }
  for (const text of ["改成「人话」","改成让机器说人话"]) {
    const intent = parse(text);
    assert.equal(intent.kind,"text");
    assert.equal(intent.plainRewrite,undefined);
  }
  assert.equal(parse("不要改成人话").plainRewrite,undefined);
  assert.equal(parse("主标题改成人话").key,"closing/title");
});

test("spoken 题目 targets the current title before a red shade is refined", () => {
  const deck = createLiveDeck();
  const raw = "题目换成红色。";
  for (const fallback of ["cover/", "cover/product"]) {
    const intent = resolveSlideIntent(raw, deck, fallback);
    assert.equal(intent.key, "cover/title");
    assert.equal(intent.kind, "color");
    assert.equal(intent.value, "#C92A2A");
  }
  const title = findOwner(deck, "cover/title").object!;
  assert.equal(slideTargetMention(raw, deck.pages[0], title), "题目");
  assert.equal(resolveSlideIntent("副标题换成「题目」", deck, "cover/").key, "cover/subtitle");
});

test("five pages have stable independent objects and do not share histories", () => {
  let d = createLiveDeck();
  assert.equal(d.pages.length, 5);
  d = changeSlideObject(
    d,
    "cover/title",
    { text: "折叠屏敞开用" },
    "改标题",
    "text",
  );
  assert.equal(
    slideValue(findOwner(d, "cover/title").object!).text,
    "折叠屏敞开用",
  );
  assert.equal(findOwner(d, "features/title").object!.index, 0);
  d = undoSlideObject(d, "cover/title", -1);
  assert.equal(findOwner(d, "cover/title").object!.index, 0);
  assert.equal(deckSteps(d)[0].redo, true);
});
test("explicit page and semantic object override previous owner", () => {
  const d = createLiveDeck();
  assert.deepEqual(
    resolveSlideIntent("把第二页标题改成大屏随行", d, "cover/product"),
    {
      kind: "text",
      pageId: "features",
      key: "features/title",
      value: "大屏随行",
      explicitPage: true,
      explicitTarget: true,
    },
  );
  assert.equal(
    resolveSlideIntent("切到第二页", d, "cover/title").kind,
    "navigate",
  );
  assert.equal(
    resolveSlideIntent("第9页标题改成测试", d, "cover/title").kind,
    "wait",
  );
  assert.equal(
    resolveSlideIntent("改为红色", d, "features/title").key,
    "features/title",
  );
  assert.equal(
    resolveSlideIntent("这个图错了，我截图给你", d, "scenes/product").kind,
    "capture",
  );
});
test("file sources affect only requested selling-point captions", () => {
  const d = createLiveDeck();
  assert.deepEqual(
    resolveSlideIntent("三个卖点参考本地文件重新整理", d, "features/").targets,
    ["caption1", "caption2", "caption3"],
  );
  assert.deepEqual(
    resolveSlideIntent("第二行卖点参考这个文件修改", d, "features/").targets,
    ["caption2"],
  );
  assert.equal(
    resolveSlideIntent("参考文件修改卖点", d, "cover/").kind,
    "wait",
  );
});
test("stale jobs cannot overwrite undo or later changes; objects undo independently", () => {
  let d = createLiveDeck();
  d = changeSlideObject(
    d,
    "cover/title",
    { color: "#C92A2A" },
    "红色",
    "color",
    0,
  );
  d = changeSlideObject(
    d,
    "scenes/product",
    { src: "data:image/png;base64,a" },
    "换图",
    "image",
    0,
  );
  const stale = changeSlideObject(
    d,
    "cover/title",
    { color: "#000000" },
    "旧请求",
    "color",
    0,
  );
  assert.equal(stale, d);
  d = undoSlideObject(d, "cover/title", -1);
  assert.equal(
    slideValue(findOwner(d, "scenes/product").object!).src,
    "data:image/png;base64,a",
  );
  assert.equal(
    changeSlideObject(
      d,
      "cover/title",
      { color: "#FFFFFF" },
      "迟到请求",
      "color",
      1,
    ),
    d,
  );
  d = undoSlideObject(d, "cover/title", 1);
  assert.equal(
    slideValue(findOwner(d, "cover/title").object!).color,
    "#C92A2A",
  );
});

test("page and target names inside replacement copy are literal text", () => {
  const d = createLiveDeck();
  const intent = resolveSlideIntent(
    "把这个改为第一页新标题",
    d,
    "closing/body",
  );
  assert.equal(intent.pageId, "closing");
  assert.equal(intent.key, "closing/body");
  assert.equal(intent.explicitPage, false);
  assert.equal(intent.value, "第一页新标题");
  assert.equal(
    resolveSlideIntent("把标题改为红色未来", d, "cover/").kind,
    "text",
  );
});

test("replacement copy containing action words is text; closing line has its own target", () => {
  const d = createLiveDeck();
  for (const value of ["我截图给你", "新布局", "文件里的故事", "删除过去"])
    assert.equal(
      resolveSlideIntent("把标题改为" + value, d, "cover/").kind,
      "text",
    );
  assert.equal(
    resolveSlideIntent("结束语改为谢谢大家", d, "closing/").key,
    "closing/subtitle",
  );
});

test("slide footer deletion resolves the visible component independently of page numbers and selection", () => {
  const deck = createLiveDeck();
  const target = "scenes/source-note";
  for (const [prompt, fallback] of [
    ["删除注释", "scenes/"],
    ["把下方的注释删掉。", "scenes/product"],
    ["删除第三页的注释", "cover/title"],
    ["移除底部的资料注释", "scenes/page-number"],
    ["删除脚注", "scenes/title"],
    ["Delete the note", "scenes/"],
  ]) {
    const intent = resolveSlideIntent(prompt, deck, fallback);
    assert.equal(intent.kind, "delete", prompt);
    assert.equal(intent.key, target, prompt);
    assert.equal(intent.explicitTarget, true);
  }
  assert.equal(resolveSlideIntent("删除页码", deck, target).key, "scenes/page-number");
  assert.equal(resolveSlideIntent("删除注释", deck, "workflow/title").kind, "wait");
  assert.equal(resolveSlideIntent("不要删除注释", deck, target).kind, "wait");
  assert.equal(resolveSlideIntent("主标题改成删除注释", deck, target).kind, "text");
  const deleted = changeSlideObject(deck, target, {hidden:true}, "删除注释", "delete");
  assert.equal(resolveSlideIntent("删除注释", deleted, "scenes/product").kind, "wait");
  assert.equal(resolveSlideIntent("删除图标", deck, "features/title").kind, "wait");
  assert.equal(resolveSlideIntent("删除图标", deck, "features/icon2").key, "features/icon2");
});

test("dark template has meaningful editable regions and resolves their scoped names", () => {
  const d=createLiveDeck();
  assert.equal(d.templateVersion,2);
  for(const p of d.pages){
    assert.equal(p.theme,'dark-product');
    assert.equal(new Set(p.objects.map(o=>o.id)).size,p.objects.length);
    for(const r of p.regions??[]) assert.ok(r.objectIds.every(id=>p.objects.some(o=>o.id===id)));
  }
  for(const [prompt,key] of [
    ['第二页中间的卖点改成自由表达','features/caption2'],
    ['第三页场景大图错了，我截图给你','scenes/product'],
    ['第四页最后一步改成交付成果','closing/step-title3'],
    ['第二页第二条卖点说明改成用手写笔记录想法','features/description2'],
    ['封面产品重量改成约1.16公斤','cover/stat3'],
  ]) assert.equal(resolveSlideIntent(prompt,d,'cover/title').key,key,prompt);
});

test("template upgrade snapshots originals and preserves all edited fields, redo, drafts and custom objects", async () => {
 const {upgradeLiveDeck}=await import('../../apps/web/src/presentation/seed');
 let old=createLiveDeck(); delete old.templateVersion;
 old.pages.forEach(p=>{delete p.regions;delete p.theme;p.objects=p.objects.filter(o=>['title','subtitle','background','product','caption1','caption2','caption3','icon1','icon2','icon3','body'].includes(o.id));});
 const original=findOwner(old,'cover/title').object!;
 original.entries[0].value.text='旧标题';original.entries[0].value.color='#29313C';original.entries[0].value.box={x:80,y:130,width:615,height:190};
 old=changeSlideObject(old,'cover/title',{text:'用户标题'},'改标题','text');
 old=changeSlideObject(old,'cover/title',{color:'#00FF00'},'改绿','color');
 old=undoSlideObject(old,'cover/title',-1);
 old.currentPageId='scenes';old.drafts={'cover/title':'未发送'};
 const before=JSON.stringify(old), upgraded=upgradeLiveDeck(old);
 assert.equal(JSON.stringify(old),before,'does not mutate old data');
 assert.deepEqual(upgraded.templateBackup!.pages,old.pages);
 assert.equal(slideValue(findOwner(upgraded,'cover/title').object!).text,'用户标题');
 assert.equal(findOwner(upgraded,'cover/title').object!.entries.length,3);
 assert.equal(findOwner(upgraded,'cover/title').object!.index,1);
 assert.equal(slideValue(findOwner(upgraded,'cover/title').object!).box.x,64);
 assert.equal(slideValue(findOwner(undoSlideObject(upgraded,'cover/title',1),'cover/title').object!).color,'#00FF00');
 assert.equal(upgraded.currentPageId,'scenes');assert.equal(upgraded.drafts['cover/title'],'未发送');
 assert.ok(findOwner(upgraded,'cover/stat3').object);
 assert.equal(upgradeLiveDeck(upgraded),upgraded,'idempotent');
});

test('template migration never attaches a seed crop to a user replacement image',async()=>{
 const {upgradeLiveDeck}=await import('../../apps/web/src/presentation/seed');
 let d=createLiveDeck();delete d.templateVersion;
 const image=findOwner(d,'cover/product').object!;
 delete image.entries[0].value.src;delete image.entries[0].value.imageViewport;
 d=changeSlideObject(d,'cover/product',{src:'data:image/png;base64,user',outline:'M0 0H10V10H0Z',imageWidth:10,imageHeight:10},'采用截图','image');
 const v=slideValue(findOwner(upgradeLiveDeck(d),'cover/product').object!);
 assert.equal(v.src,'data:image/png;base64,user');assert.equal(v.imageViewport,undefined);assert.equal(v.imageWidth,10);
});

test("all-page main-title color/font intent is scoped, combined and never rewrites copy", async () => {
 const {titleOwners}=await import('./live-deck');
 const d=createLiveDeck();
 for(const prompt of ['所有页的主标题都改成红色、微软雅黑。','所有页主标题颜色改成红色，字体用微软雅黑']) {
  const intent=resolveSlideIntent(prompt,d,'features/caption2');
  assert.equal(intent.kind,'style',prompt);
  assert.deepEqual(intent.stylePatch,{color:'#C92A2A',fontFamily:'Microsoft YaHei'});
  assert.deepEqual(intent.ownerKeys,titleOwners(d));
 }
 assert.equal(resolveSlideIntent('所有页的主标题字体改成微软雅黑',d,'cover/').kind,'font');
 assert.equal(resolveSlideIntent('所有页的主标题改成红色',d,'cover/').kind,'color');
 assert.equal(resolveSlideIntent('所有页副标题改成红色',d,'cover/').kind,'wait');
 assert.equal(resolveSlideIntent('主标题改成红色未来',d,'cover/').kind,'text');
 assert.equal(resolveSlideIntent('主标题改成微软雅黑的故事',d,'cover/').kind,'text');
 assert.equal(resolveSlideIntent('第二页主标题字体改为宋体',d,'cover/').key,'features/title');
});

test("batch commits and undo/redo are atomic, persistent and isolated from non-titles", async () => {
 const {changeSlideBatch,titleOwners,undoSlideBatch}=await import('./live-deck');
 const original=createLiveDeck(), keys=titleOwners(original);
 const before=original.pages.flatMap(p=>p.objects.filter(o=>o.role!=='title'));
 let d=changeSlideBatch(original,keys,{color:'#C92A2A',fontFamily:'Microsoft YaHei'},'全部主标题');
 assert.equal(deckSteps(d).length,1);
 const id=deckSteps(d)[0].entry.batch!.id;
 for(const k of keys) assert.deepEqual({...slideValue(findOwner(d,k).object!),color:undefined,fontFamily:undefined},{...slideValue(findOwner(original,k).object!),color:undefined,fontFamily:undefined});
 assert.deepEqual(d.pages.flatMap(p=>p.objects.filter(o=>o.role!=='title')),before);
 assert.equal(changeSlideBatch(d,keys,{color:'#C92A2A',fontFamily:'Microsoft YaHei'},'重复'),d);
 d=JSON.parse(JSON.stringify(d));
 d=changeSlideObject(d,'features/caption2',{text:'新的卖点'},'文字','text');
 d=undoSlideBatch(d,id,-1);
 for(const k of keys) assert.deepEqual(slideValue(findOwner(d,k).object!),slideValue(findOwner(original,k).object!));
 assert.equal(slideValue(findOwner(d,'features/caption2').object!).text,'新的卖点');
 d=undoSlideBatch(d,id,1);
 for(const k of keys){assert.equal(slideValue(findOwner(d,k).object!).fontFamily,'Microsoft YaHei');assert.equal(slideValue(findOwner(d,k).object!).color,'#C92A2A');}
 // Even the legacy single-owner undo routes a grouped revision atomically.
 d=undoSlideObject(d,'scenes/title',-1);
 assert.ok(keys.every(k=>findOwner(d,k).object!.index===0));
});

test("batch version guards and later edits prevent partial commit or partial undo", async () => {
 const {changeSlideBatch,titleOwners,undoSlideBatch}=await import('./live-deck');
 let d=createLiveDeck();const keys=titleOwners(d);
 const versions=Object.fromEntries(keys.map(k=>[k,0]));
 d=changeSlideObject(d,'features/title',{color:'#FFFFFF'},'单页','color');
 assert.equal(changeSlideBatch(d,keys,{fontFamily:'SimSun'},'旧请求',versions),d);
 d=changeSlideBatch(d,keys,{fontFamily:'Microsoft YaHei'},'全部字体');
 const batch=deckSteps(d).find(s=>s.entry.batch)!.entry.batch!.id;
 d=changeSlideObject(d,'cover/title',{text:'后改的标题'},'新文案','text');
 assert.equal(undoSlideBatch(d,batch,-1),d);
 assert.equal(deckSteps(d).find(s=>s.entry.batch)!.undo,false);
 d=undoSlideObject(d,'cover/title',-1);
 d=undoSlideBatch(d,batch,-1);
 assert.ok(keys.every(k=>!slideValue(findOwner(d,k).object!).fontFamily));
 assert.equal(slideValue(findOwner(d,'features/title').object!).color,'#FFFFFF');
});

test("Live Edit separates adding a paper flow from drawing a layout and editing copy", () => {
  const deck = createLiveDeck();
  const intent = (raw: string) => resolveSlideIntent(raw, deck, "cover/title");
  assert.equal(intent("新增一个空白页。").kind, "add-page");
  assert.equal(intent("新建空白页，我这边加一个手绘流程").kind, "scan");
  assert.equal(intent("我这边加一个手绘流程").key, "workflow/flow");
  for (const text of ["第五页加上我的手写流程", "在第 5 页加上我的手写的业务流程图。", "第五页扫描手绘流程图"]) {
    const scan = intent(text);
    assert.equal(scan.kind, "scan");
    assert.equal(scan.key, "workflow/flow");
    assert.equal(scan.newPage, false);
  }
  assert.equal(intent("第五页标题改成我的手写流程").kind, "text");
  assert.equal(intent("我来手绘一下布局").kind, "sketch");
  assert.equal(intent("标题改成手绘流程").kind, "text");
  assert.equal(intent("标题改成新增一个空白页").kind, "text");
  assert.equal(intent("不用加手绘流程了").kind, "wait");
  const six = appendBlankSlide(deck);
  const command = resolveSlideIntent("我这边加一个手绘流程。", six, six.currentPageId + "/");
  assert.equal(command.kind, "scan");
  assert.equal(command.newPage, false);
  assert.equal(command.key, six.currentPageId + "/flow");
  assert.equal(deckSteps(six).length, 0);
  assert.deepEqual(titleOwners(six), titleOwners(deck));
  const layer = findOwner(six, command.key!).object!;
  assert.equal(slideValue(layer).hidden, true);
  const seven = appendBlankSlide(six);
  const rescan = resolveSlideIntent("第六页重新扫描", seven, seven.currentPageId + "/");
  assert.equal(rescan.key, command.key);
  assert.notEqual(seven.currentPageId, six.currentPageId);
  const edited = changeSlideObject(seven, command.key!, {hidden:false, src:"first"}, "手绘流程", "scan", 0);
  assert.equal(changeSlideObject(edited, command.key!, {src:"stale"}, "手绘流程", "scan", 0), edited);
  assert.deepEqual(edited.pages.slice(0,5), deck.pages);
  assert.equal(slideValue(findOwner(edited,seven.currentPageId+"/flow").object!).hidden, true);
});

test("workflow upgrade inserts the fifth slide once and keeps existing scans, drafts and undo", async () => {
  const {upgradeLiveDeck} = await import("../../apps/web/src/presentation/seed");
  const old = createLiveDeck();
  old.templateRevision = 1;
  old.pages.pop();
  let deck = appendBlankSlide(old);
  const key = deck.currentPageId + "/flow";
  deck.drafts[key] = "上一次的草稿";
  deck = changeSlideObject(deck, key, {hidden:false, src:"old-scan"}, "已扫描", "scan");
  const next = upgradeLiveDeck(deck);
  assert.equal(next.pages.length, 6);
  assert.equal(next.pages[4].id, "workflow");
  assert.equal(slideValue(findOwner(next, "workflow/title").object!).text, "业务流程图");
  assert.equal(slideValue(findOwner(next, "workflow/flow").object!).hidden, true);
  assert.equal(next.pages[5].id, deck.currentPageId);
  assert.equal(next.drafts[key], deck.drafts[key]);
  assert.equal(slideValue(findOwner(next,key).object!).src, "old-scan");
  assert.equal(slideValue(findOwner(undoSlideObject(next,key,-1),key).object!).hidden,true);
  assert.equal(upgradeLiveDeck(next), next);
});

import { artifactPartNames } from "./artifact-parts";

function checkVisibleComponents(deck: LiveDeck) {
  for (const [i, page] of deck.pages.entries()) {
    const objects = page.objects.filter(o => o.id !== "notes" && !slideValue(o).hidden);
    for (const o of objects) {
      const part = slideComponentType(o);
      const peers = objects.filter(other => slideComponentType(other) === part);
      const suffix = peers.length === 1 ? "" : " " + (peers.indexOf(o)+1);
      const target = "第"+(i+1)+"页的"+artifactPartNames[part][0]+suffix;
      const hasText = o.type === "text" || !!slideValue(o).flowNodes?.length;
      const commands = [
        ["删除"+target,"delete"],
        ["把"+target+"改成蓝色","color"],
        [target+"颜色改为#123456","color"],
        [target+"改字体",""+(hasText ? "font":"wait")],
        [target+"字体用微软雅黑",hasText ? "font":"wait"],
        ["把"+target+"改为红色、宋体",hasText ? "style":"wait"],
      ];
      if (o.type === "text") commands.push([target+"改成新文案","text"]);
      if (part === "icon") commands.push([target+"改成羽毛","icon"]);
      if (part === "image") commands.push(["替换"+target,"capture"]);
      if (part === "flow") commands.push(["替换"+target,"scan"]);
      for (const [prompt, kind] of commands) {
        const intent = resolveSlideIntent(prompt,deck,deck.pages[0].id+"/title");
        assert.equal(intent.kind,kind,prompt);
        if (kind === "wait") continue;
        assert.equal(intent.key,page.id+"/"+o.id,prompt);
        if (kind === "color") assert.equal(intent.value,prompt.includes("#")?"#123456":"#2878D4",prompt);
        if (kind === "style") assert.deepEqual(intent.stylePatch,{color:"#C92A2A",fontFamily:"SimSun"},prompt);
        if (prompt.endsWith("微软雅黑")) assert.equal(intent.stylePatch?.fontFamily,"Microsoft YaHei",prompt);
      }
      const english = "Delete the "+artifactPartNames[part][1]+suffix;
      assert.equal(resolveSlideIntent(english,deck,page.id+"/").key,page.id+"/"+o.id,english);
    }
  }
}
test("every visible component name round-trips for single and repeated targets",()=>{
  const d=changeSlideObject(createLiveDeck(),"workflow/flow",{hidden:false,flowNodes:["设计","交付"]},"扫描","scan");
  checkVisibleComponents(d);
  const resolve=(text:string)=>resolveSlideIntent(text,d,"features/title");
  assert.equal(resolve("第二个小标题改成示例").key,"features/caption2");
  assert.equal(resolve("删除小标题二").key,"features/caption2");
  assert.equal(resolve("删除小标题").kind,"wait");
  for (const prompt of ["删除所有小标题","删除第三个不存在的东西","删除主标题和副标题","删除注释的字体"])
    assert.equal(resolve(prompt).kind,"wait",prompt);
  assert.equal(resolve("把小标题二删了").key,"features/caption2");
  assert.equal(resolve("修改小标题2为新内容").value,"新内容");
  assert.equal(resolve("把小标题1改成深蓝色的").kind,"color");
  assert.equal(resolve("小标题4改成蓝色").kind,"wait");
  assert.equal(resolve("第一页第二个数据改成12寸").key,"cover/stat2");
  assert.equal(resolve("主标题改成『红色』").kind,"text");
  assert.equal(resolve("小标题 3 改成黑体").kind,"font");
  assert.equal(resolve("不要改注释颜色").kind,"wait");
  assert.equal(resolve("把小标题2改成删除主标题").kind,"text");
  const deleted=changeSlideObject(d,"features/caption1",{hidden:true},"删除小标题1","delete");
  assert.equal(resolveSlideIntent("删除小标题1",deleted,"features/title").key,"features/caption2");
});
import {createGeneratedDeck} from "./generated-deck";
import {upgradeLiveDeck} from "../../apps/web/src/presentation/seed";
import {extractLiveParameters} from "./live-workbuddy";
import type {WebDeck} from "./web-deck";
test("Generated HTML has its own stable page/object identities, not the sample migration",()=>{
  const ids=[crypto.randomUUID(),crypto.randomUUID()];
  const raw:WebDeck={schemaVersion:1,id:crypto.randomUUID(),title:"出行",input:{text:"做 PPT",parameters:[]},
    assets:ids.map(id=>({id,kind:"photo",name:"图片.png",mime:"image/png",size:10,scope:"全文"})),
    model:"fixture",layoutNotes:"",pages:[1,2].map(i=>({id:String(i),title:"标题"+i,subtitle:"副标题",label:"章节"+i,
      notes:"讲稿"+i,body:"- 车况\n- 路线\n- 灯光",photoIds:ids,layout:"stack",imageFit:"contain",
      background:"#132A48",textColor:"#FFFFFF",primary:"#77CCEE"}))};
  const live=createGeneratedDeck(raw,"做 PPT",raw.assets.map((asset,i)=>({asset,base64:"img"+i})));
  checkVisibleComponents(live);
  assert.equal(upgradeLiveDeck(live),live);
  assert.equal(live.pages.length,2);
  const resolve=(s:string,key="slide-1/title")=>resolveSlideIntent(s,live,key);
  assert.equal(resolve("第二页第二条改成确认路线").key,"slide-2/body-2");
  assert.equal(resolve("第二页第四条改成内容").kind,"wait");
  assert.equal(resolve("把「灯光」改为照明").key,"slide-1/body-3");
  assert.equal(resolve("把灯光改为照明").key,"slide-1/body-3");
  assert.equal(resolve("切到第二页").kind,"navigate");
  assert.equal(resolve("章节名改为标题").key,"slide-1/label");
  assert.equal(resolve("这个图错了，我截图给你","slide-2/product-2").key,"slide-2/product-2");
  assert.equal(resolve("第二张图换掉").key,"slide-1/product-2");
  assert.equal(resolve("把第二页副标题改为晴天").key,"slide-2/subtitle");
  assert.equal(resolve("改成文字","slide-2/body-2").key,"slide-2/body-2");
  assert.equal(resolve("把第二页正文改为文字").kind,"wait");
  assert.deepEqual(resolve("所有页主标题改为红色").ownerKeys,["slide-1/title","slide-2/title"]);
  assert.equal(slideValue(findOwner(live,"slide-2/product-2").object!).src,"data:image/png;base64,img1");
  assert.equal(slideValue(findOwner(live,"slide-2/notes").object!).text,"讲稿2");
  assert.equal(resolve("删除注释","slide-1/notes").kind,"wait");
  assert.equal(resolve("删除讲稿").key,"slide-1/notes");
  assert.equal(resolve("第二页讲稿改为第二部分").key,"slide-2/notes");
  assert.throws(()=>createGeneratedDeck(raw,"做 PPT",[]),/图片/);
});
test("Color before noun takes precedence over cross-clause ASR punctuation",()=>{
  assert.deepEqual(extractLiveParameters("做一份 PPT。深蓝色背景，白色文字。").map(p=>[p.role,p.value]),
    [["背景","#132A48"],["字体","#FFFFFF"]]);
});

test("separate committed actions, keeping quoted copy, batch styles and file scope intact", () => {
  assert.deepEqual(splitSlideActions("标题改成红色，产品图换成我的截图"),
    ["标题改成红色", "产品图换成我的截图"]);
  assert.deepEqual(splitSlideActions("把标题改成红色，然后把产品图换掉，我截图给你"),
    ["把标题改成红色", "把产品图换掉，我截图给你"]);
  assert.deepEqual(splitSlideActions("标题改成「新产品，删除注释」。然后删除页码"),
    ["标题改成「新产品，删除注释」", "删除页码"]);
  for (const text of ["三个卖点参考本地文件，说明也一起更新", "根据资料更新三条卖点，同时更新说明",
    "所有页主标题改成红色、微软雅黑", "流程图改成需求、原型、验证", "不要改标题，删除注释"]) {
    assert.deepEqual(splitSlideActions(text), [text]);
  }
});

test("one layout groups changed layers only, and history orders by recognition time", () => {
  const original = createLiveDeck();
  const value = (key:string) => slideValue(findOwner(original,key).object!);
  const keys = ["cover/title", "cover/subtitle"];
  const modified = keys.reduce((deck, key) => changeSlideObject(deck, key, {
    box: {...value(key).box, x:10}
  }, "更新布局", "layout"),original);
  const grouped = groupSlideChanges(original,modified,"cover",{id:"layout",at:5},"layout");
  assert.deepEqual(deckSteps(grouped).map(s => s.entry.batch?.keys), [keys]);
  const next = changeSlideObject(grouped, "cover/product", {hidden:true}, "删除图片", "delete",0,{id:"image",at:2});
  assert.deepEqual(deckSteps(next).map(s => s.entry.kind), ["delete","layout"]);
  const undone = undoSlideObject(next,keys[1],-1);
  for (const key of keys) assert.deepEqual(slideValue(findOwner(undone,key).object!),value(key));
  assert.equal(slideValue(findOwner(undone,"cover/product").object!).hidden,true);
  const redone = undoSlideObject(undone,keys[0],1);
  for (const key of keys) assert.equal(slideValue(findOwner(redone,key).object!).box.x,10);
});

test("slide parameters distinguish values from component ordinals, literal copy and unrelated layers", () => {
  const deck = createLiveDeck();
  for (const [input, owner, kind, value] of [
    ["主标题字号改成四十八", "cover/title","font-size",48],
    ["副标题字间距改为4px","cover/subtitle","spacing",4],
    ["第二页图标2线宽改为2.5","features/icon2","stroke-width",2.5],
    ["第三页图片的圆角改为32","scenes/product","corner-radius",32],
    ["把这个旋转负十五度","cover/product","angle",345],
    ["把这个透明度调到百分之六十","cover/product","opacity",60],
    ["调整图片尺寸","cover/product","size",undefined],
    ["图片尺寸改成400乘以300","cover/product","size",{width:400,height:300,locked:false}],
    ["图片宽度改成500","cover/product","size",{width:500,height:317,locked:true}],
  ] as const) {
    const intent = resolveSlideIntent(input,deck,"cover/product");
    assert.equal(intent.kind,kind,input);
    assert.equal(intent.key,owner,input);
    assert.deepEqual(intent.parameter,value,input);
  }
  for (const input of ["不要修改主标题字号","图片字号改成30","主标题圆角改成5","第二页图标的线宽改成2"])
    assert.equal(resolveSlideIntent(input,deck,"cover/product").kind,"wait",input);
  assert.equal(resolveSlideIntent("标题改成『尺寸和角度』",deck,"cover/title").value,"尺寸和角度");
  assert.deepEqual(splitSlideActions("标题字号48，间距4，图片圆角改成20"),["标题字号48","间距4","图片圆角改成20"]);
});

test("spoken names locate visible slide components without changing them", () => {
  const deck = createLiveDeck();
  const key = "features/caption1";
  const {page, object} = findOwner(deck, key);
  assert.equal(slideTargetName(page!, object!), "小标题 1");
  for (const name of ["小标题 1", "小标题一", "第一个小标题", "第一行卖点"]) {
    const intent = resolveSlideIntent("把" + name, deck, "features/icon2");
    assert.equal(intent.kind, "locate", name);
    assert.equal(intent.key, key);
    assert.equal(slideTargetMention("把" + name + "改成红色", page!, object!), name);
  }
  assert.equal(resolveSlideIntent("图标 2", deck, key).kind, "locate");
  assert.equal(resolveSlideIntent("图标 2 换成羽毛", deck, key).kind, "icon");
  assert.equal(resolveSlideIntent("改成红色", deck, key).key, key);
  assert.equal(resolveSlideIntent("再大一点。", deck, key).parameter, object!.size + 2);
  assert.equal(slideTargetMention("改成小标题 1", page!, object!), undefined);
  const removed = changeSlideObject(deck,key,{hidden:true},"删除","delete");
  const next = findOwner(removed, "features/caption2");
  assert.equal(slideTargetName(next.page!, next.object!), "小标题 1");
  assert.equal(deckSteps(deck).length,0);
});

test("grouped headings use each visible object's own size and protect literal copy", () => {
  let deck = createLiveDeck();
  deck = changeSlideObject(deck,"features/caption2",{"font-size":42},"字号42","font-size");
  const intent = resolveSlideIntent("把中间三个小标题字变小一点",deck,"features/");
  assert.equal(intent.kind,"font-size");
  assert.deepEqual(intent.parameters,{"features/caption1":32,"features/caption2":40,"features/caption3":32});
  for (const prompt of ["第二页三个小标题变小一点","第二页所有小标题字号调小一点","第二页这三个小标题的字小一点"]) {
    assert.deepEqual(resolveSlideIntent(prompt,deck,"cover/").parameters,intent.parameters,prompt);
  }
  const single = resolveSlideIntent("第二个小标题变小一点",deck,"features/caption1",intent.group);
  assert.equal(single.key,"features/caption2");
  assert.equal(single.parameter,40);
  assert.equal(single.group,undefined);
  assert.equal(resolveSlideIntent("主标题改成「三个小标题」",deck,"features/").kind,"text");
  assert.equal(resolveSlideIntent("不要改三个小标题",deck,"features/").kind,"wait");
  assert.equal(resolveSlideIntent("把三个小标题改成红色",deck,"cover/").kind,"wait");
  const hidden = changeSlideObject(deck,"features/caption3",{hidden:true},"删除","delete");
  assert.equal(resolveSlideIntent("三个小标题改成红色",hidden,"features/").kind,"wait");
  assert.equal(resolveSlideIntent("所有小标题改成红色",hidden,"features/").group?.keys.length,2);
});

test("one object's sentence is corrected without losing later independent edits",()=>{
  const original = createLiveDeck(), key="cover/title";
  const action = {id:"sentence", at:1};
  const read = (d:LiveDeck)=>slideValue(findOwner(d,key).object!);
  let deck = changeSlideObject(original,key,{color:"#AA0000"},"改红","color",0,action);
  deck = changeSlideObject(deck,key,{angle:15},"旋转15度","angle",1,action);
  deck = changeSlideObject(deck,key,{"font-size":66},"放大","font-size",2,action);
  assert.equal(deckSteps(deck).length,1);
  assert.deepEqual(read(undoSlideObject(deck,key,-1)),read(original));
  deck = changeSlideObject(deck,key,{spacing:4},"字距4","spacing",3,{id:"later",at:2});
  deck = changeSlideObject(deck,key,{color:"#B52626"},"修正","color",4,action);
  assert.equal(deckSteps(deck).length,2);
  assert.equal(read(deck).color,"#B52626");
  assert.equal(read(deck).spacing,4);
  const first = undoSlideObject(deck,key,-1);
  assert.equal(read(first).color,"#B52626");
  assert.equal(read(first).spacing,undefined);
  assert.deepEqual(read(undoSlideObject(first,key,-1)),read(original));
  assert.equal(changeSlideObject(deck,key,{color:"#FFFFFF"},"迟到","color",3,action),deck);
});

test("legacy color refinements display and undo together without rewriting stored snapshots",()=>{
  const key="cover/title";
  const seed=createLiveDeck();
  const title=(d:LiveDeck)=>findOwner(d,key).object!;
  let deck=changeSlideObject(seed,key,{color:"#C92A2A"},"主标题改为红色","color");
  deck=changeSlideObject(deck,key,{color:"#B52626"},"调整主标题颜色","color");
  assert.equal(title(deck).entries.length,3);
  assert.deepEqual(deckSteps(deck).map(s=>s.entry.value.color),["#B52626"]);
  const undone=undoSlideObject(deck,key,-1);
  assert.deepEqual(slideValue(title(undone)),slideValue(title(seed)));
  assert.equal(deckSteps(undone)[0].redo,true);
  assert.deepEqual(slideValue(title(undoSlideObject(undone,key,1))),slideValue(title(deck)));
});

test("directional canvas edits apply a small step and bare controls remain unresolved", () => {
  const deck=createLiveDeck();
  for(const [phrase,kind] of [
    ["改透明一点","opacity"],["改成透明一点。","opacity"],["稍微透明些","opacity"],
    ["改淡一点","opacity"],["这个边框粗一点","stroke-width"],["角圆润一些","corner-radius"],
    ["转个角度","angle"],["调整尺寸","size"],
  ]){
    const intent=resolveSlideIntent(phrase,deck,"cover/product");
    assert.equal(intent.key,"cover/product",phrase);
    assert.equal(intent.kind,kind,phrase);
    const first: Record<string,number> = {opacity:85,"stroke-width":.5,"corner-radius":6};
    assert.equal(intent.parameter,first[kind],phrase);
  }
  const resolve = (s:string) => resolveSlideIntent(s,deck,"cover/product").parameter;
  assert.equal(resolve("这个稍微旋转一下。"),5);
  assert.equal(resolve("向左转一点"),355);
  assert.equal(resolve("这个淡一点。"),85);
  assert.equal(resolve("透明度"),undefined);
  assert.equal(resolve("旋转角度"),undefined);
  assert.equal(resolveSlideIntent("主标题的字靠得太近了。",deck,"cover/").parameter,2);
  for (const key of ["cover/title","cover/product","cover/background","features/icon2"])
    assert.equal(resolveSlideIntent("改透明一点",deck,key).kind,"opacity");
  assert.equal(resolveSlideIntent("不要改透明一点",deck,"cover/product").kind,"wait");
  assert.equal(resolveSlideIntent("改透明一点",deck,"cover/").kind,"wait");
  assert.equal(resolveSlideIntent("改成「透明一点」",deck,"cover/title").kind,"text");
  assert.equal(resolveSlideIntent("改成半透明",deck,"cover/product").parameter,50);
  assert.equal(resolveSlideIntent("这个图错了，我截图给你",deck,"cover/product").kind,"capture");
});

test("mini style sources distinguish taking a screenshot from sending an existing one", () => {
  const deck = createLiveDeck();
  deck.pages[0].prototype = {platform:"mini", panels:[], layout:"cards", destination:2, accent:"#C32124"};
  const parse = (s:string) => resolveSlideIntent("点餐页的风格，"+s,deck,"cover/background");
  for (const s of ["我现在截图给你","我来截个图","我现场截屏","我现在截一张图给你参考"]) {
    assert.equal(parse(s).kind,"capture",s);
  }
  for (const s of ["参考这张截图","我现在把保存的截图给你","参考我刚截的图","我现在有一张截图","参考图库里的照片"]) {
    assert.equal(parse(s).kind,"gallery",s);
  }
});

test("mini background scope respects single-page and all-page requests", () => {
  const deck = createLiveDeck();
  deck.pages = deck.pages.slice(0,3);
  for (const p of deck.pages) p.prototype = {platform:"mini", panels:[], layout:"cards", destination:2, accent:"#C32124"};
  const parse = (s:string) => resolveSlideIntent(s,deck,"cover/background");
  assert.equal(parse("点餐页的背景改成白色。").ownerKeys,undefined);
  for(const s of ["所有页面的背景都改成白色。","所有的背景改成白色。","全部的页面背景改白色。"]) {
    assert.deepEqual(parse(s).ownerKeys,deck.pages.map(page=>page.id+"/background"),s);
  }
});
