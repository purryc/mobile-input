import { test } from "node:test";
import assert from "node:assert/strict";
import { createLiveDeck } from "../../apps/web/src/presentation/seed";
import {
  appendBlankSlide,
  changeSlideObject,
  findOwner,
  titleOwners,
  resolveSlideIntent,
  slideValue,
  undoSlideObject,
  deckSteps,
} from "./live-deck";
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
