// Offline test fixture only. Production has no interpreter or fallback for natural language.
import { backgroundOwners, titleOwners, slideValue, ownerKey, describeSelection, findOwner,
  slideTargets, slideComponentType, type SlideIntent, type SlideObject, type LiveSlide,
  type SlideSelection, type SlideRole, type LiveDeck } from "../../packages/core/live-deck";
import { isParameter, parameterName, parametersFor, currentParameter, type ParameterValue } from "../../packages/core/slide-parameters";
import { parameterPresets, type ParameterKind } from "@mobile-input/controls/parameter-presets";
import { resizeParameter, snapParameter, wrapAngle } from "@mobile-input/controls/parameter-math";
import {
  artifactPartNames, type ArtifactPart, parseOrdinal as number, parseComponentReference,
  deleteAction, guardedOperation, cleanScope, implicitDeletion, readStyle, splitInstruction,
} from "../../packages/core/artifact-parts";
const pagePattern = /第\s*(\d+|[一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九])\s*页|(?:slide|page)\s*(\d+)/i;
// Keep the exact spoken spelling (including spaces and Chinese ordinals).
// Never emphasize words that belong to the replacement copy.
export function slideTargetMention(raw: string, page: LiveSlide, object: SlideObject) {
  const {operation} = splitInstruction(raw);
  const scope = (readParameter(operation)?.scope ?? operation).replace(pagePattern, "").replace(/封面|上一页|下一页/, "");
  const ref = parseComponentReference(scope);
  const part = slideComponentType(object);
  const names = [
    ...(ref?.part === part ? [ref.noun] : []),
    object.label, ...(object.aliases ?? []), ...artifactPartNames[part],
    ...(page.regions ?? []).filter(r => r.primary === object.id).flatMap(r => r.aliases),
    /^caption/.test(object.role) ? scope.match(/第\s*[一二三123]\s*[行条个]卖点/)?.[0] ?? "" : "",
  ].filter(Boolean).sort((a,b) => b.length-a.length);
  const compact = scope.replace(/\s/g, "").toLowerCase();
  const offsets = Array.from(scope.matchAll(/\S/g), match => match.index!);
  for (const name of names) {
    const token = name.replace(/\s/g, "").toLowerCase();
    const start = compact.indexOf(token);
    if (start >= 0 && token) return scope.slice(offsets[start], offsets[start + token.length - 1] + 1);
  }
}

export function requestsDrawing(raw:string) {
  const {operation}=splitInstruction(raw);
  const instruction = /布局|排版/.test(operation) ? raw : operation;
  return /(?:我(?:来|想|要|自己)?(?:手绘|画(?:一?下|个|一?画|布局|草图))|打开画笔|开启画笔|让我画|画一下布局|手绘布局)/.test(instruction.replace(/\s/g,""));
}

// Split only at an independent object + operation. Quoted copy, style
// lists and material explanations ("我截图给你") stay with their owner.
export function splitSlideActions(raw: string): string[] {
  if (requestsDrawing(raw) && /布局|排版/.test(raw)) return [raw];
  const parts: string[] = [];
  const separators = /「[^」]*」|『[^』]*』|“[^”]*”|"[^"]*"|([，,。；;！\n]+|然后|并且|再把|再将|(?:、|和|以及)(?=\s*(?:字号|字间距|间距|透明度|角度|旋转|放大|缩小|圆角|尺寸|线宽|颜色|字体)))/gu;
  const verb = /改|换|设为|设置|删除|删掉|去掉|移除|更新|添加|加入|加上|插入|替换|不对|错了|调整|扫描|手绘|参考|截图|截屏/;
  const target = /标题|图片|图标|配图|大图|产品图|场景图|背景|注释|页码|页眉|卖点|说明|结束语|段落|正文|列表项|数据|流程|布局|第[一二三四五六七八九十\d]+[行条页段]/;
  let start = 0;
  for (const match of raw.matchAll(separators)) {
    if (!match[1]) continue;
    const first = raw.slice(start, match.index).trim();
    const rest = raw.slice(match.index! + match[0].length);
    const connector = rest.match(/^\s*(?:(?:然后|并且|同时|接着|再|并)\s*)*/u)![0];
    const next = rest.slice(connector.length).split(/[，,。；;！\n「『“"]/u)[0];
    const parameter = readParameter(next);
    const style = /^(?:颜色|字体|字色)(?:$|改|调|设|换|用|、|和|以及)/;
    if (!(verb.test(first) || readParameter(first) || style.test(first)) ||
        !(parameter || style.test(next) || /^(?:放大|缩小|变大|变小|再大一点|再小一点)/.test(next) || (verb.test(next) && target.test(next)))) continue;
    if (/文件|资料|文档/.test(first) && /说明|解释/.test(next) &&
        /同时|一起|也|连同/.test(rest) && !/改为|改成|换成/.test(next)) continue;
    if (guardedOperation(splitInstruction(first).operation)) continue;
    parts.push(first);
    start = raw.length - rest.length + connector.length;
  }
  return [...parts, raw.slice(start).trim()].filter(Boolean);
}

// Use the same component vocabulary as hover, even for decks saved before
// the labels were introduced. Only parse the instruction before replacement text.
export function resolveSlideIntent(raw: string, d: LiveDeck, fallback: string, selection?: SlideSelection): SlideIntent {
  const single = resolveSingleIntent(raw, d, fallback);
  const {operation} = splitInstruction(raw);
  if (single.ownerKeys || guardedOperation(operation) || /所有页|全部页|每一?页/.test(operation)) return single;
  const page = d.pages.find(p => p.id === single.pageId);
  if (!page || single.kind === "sketch" || single.kind === "navigate" || single.kind === "add-page" || single.kind === "scan") return single;
  const match = operation.match(/(?<!第\s*|[0-9])(?:中间的?|这|这页的?|本页的?)?\s*(所有|全部|各个|这些|[两二三四五六七八九十2-9]|\d{2,})\s*(?:个|条|项|张|枚|段|行)?的?\s*(小标题|图标|图片|正文|说明|列表项|数据|注释|段落)/);
  const wait = (value: string): SlideIntent => ({pageId:page.id, explicitPage:single.explicitPage, kind:"wait", value});
  let group = selection;
  let instruction = raw;
  if (match) {
    if (single.kind === "wait" && single.value === "没有这一页") return single;
    const name = match[2] === "段落" ? "正文" : match[2];
    const peers = slideTargets(page).items.filter(item => artifactPartNames[item.part][0] === name).map(item => item.value);
    const count = /所有|全部|各个|这些/.test(match[1]) ? peers.length : number(match[1].replace("两","二"));
    if (!count || count > peers.length) return wait("本页有 " + peers.length + " 个" + name + "，请确认选择范围");
    const offset = match[0].startsWith("中间") ? (peers.length-count)/2 : 0;
    if (!Number.isInteger(offset) || (!offset && count !== peers.length))
      return wait("请点选要一起修改的" + name);
    group = describeSelection(d,peers.slice(offset,offset+count).map(o => ownerKey(page.id,o.id)));
    instruction = raw.replace(match[0],"").replace(pagePattern,"").replace(/^(?:请|帮我|把|将|都|一起|统一|的|\s)+/,"");
  } else if (!group || single.explicitTarget || !group.keys.includes(fallback) ||
      single.key !== fallback || single.kind === "wait") return single;

  const key = group.keys[0];
  const scope = {pageId:page.id, explicitPage:single.explicitPage, explicitTarget:!!match,
    key, group, groupMention:match?.[0]};
  if (!instruction.replace(/[。！]/g,"").trim()) return {...scope,kind:"locate"};
  // Resolve relative sizes against each member, not the first member's size.
  const edits = group.keys.map(k => resolveSingleIntent(instruction,d,k));
  const first = edits[0];
  const error = edits.find(i => i.kind === "wait");
  if (error) return wait(error.value ?? "请补充修改要求");
  if (edits.some((i,n) => i.key !== group.keys[n] || i.kind !== first.kind) ||
      !(isParameter(first.kind) || ["color","font","style","delete"].includes(first.kind)))
    return wait("请单独选择要修改内容的对象");
  const parameters = first.parameter !== undefined
    ? Object.fromEntries(edits.map((edit,i) => [group.keys[i],edit.parameter!])) : undefined;
  return {...first,...scope,parameters};
}

function plainRewriteScope(operation: string, replacement?: string) {
  const scope = operation.replace(/\s/g, "");
  if (replacement !== undefined) {
    return /^(?:更|比较)?(?:大白话|人话|通俗易懂|口语化)(?:一点|一些|点|的说法)?(?:吧|啊|呀)?$/.test(replacement.replace(/\s/g,""))
      ? scope : undefined;
  }
  return /^(.*?)(?:说点?|用)(?:大白话|人话)(?:重写|说一遍)?(?:吧|啊|呀)?$/.exec(scope)?.[1];
}

function resolveSingleIntent(
  raw: string,
  d: LiveDeck,
  fallback: string,
): SlideIntent {
  const text = raw.trim();
  const { operation, replacement, literal } = splitInstruction(text);
  const namedParameter = readParameter(operation);
  const parameter = namedParameter ?? (!literal && replacement && /^(?:(?:再|更|稍微)*(?:透明|透|淡|圆润?)(?:一?点点?|一?些)?$|(?:半透明|透明度|圆角|字号|角度|字间距|线宽|尺寸)\s*(?:\d|$))/.test(replacement)
    ? readParameter(operation + replacement) : undefined);
  const named = operation.match(pagePattern);
  const current =
    findOwner(d, fallback).page ??
    d.pages.find((p) => p.id === d.currentPageId)!;
  const requested = named
    ? number(named[1] ?? named[2])
    : /封面/.test(operation)
      ? 1
      : /下一页/.test(operation)
        ? d.pages.indexOf(current) + 2
        : /上一页/.test(operation)
          ? d.pages.indexOf(current)
          : undefined;
  const explicitPage = requested !== undefined;
  const page = explicitPage ? d.pages[requested! - 1] : current;
  if (!page)
    return {
      kind: "wait",
      pageId: current.id,
      explicitPage,
      value: "没有这一页",
    };
  const base: {
    pageId: string;
    parameter?: ParameterValue;
  explicitPage: boolean;
    explicitTarget?: boolean;
  } = { pageId: page.id, explicitPage };
  const clean = text
    .replace(pagePattern, "")
    .replace(/[。.!！]/g, "")
    .trim();
  if (
    explicitPage &&
    (/^(?:切到|切换到|打开|看看|转到|跳到|去|go to|show)?\s*$/i.test(clean) ||
      /^(?:下一页|上一页|封面)$/.test(clean))
  )
    return { ...base, kind: "navigate" };
  // Only the instruction can request capture, never the replacement title.
  const command = operation.replace(/\s/g, "");
  const deleting = deleteAction.test(operation);
  if (guardedOperation(operation))
    return {...base, kind:"wait", value:"已保留当前内容"};
  if (page.prototype?.platform === "mini" && !deleting && !literal) {
    if (/录屏|屏幕录制/.test(text) && /动效|动画|弹一下|跳一下|效果/.test(text)) {
      const pointed = findOwner(d, fallback).object;
      const button = page.objects.filter(o => o.component === "button" && !slideValue(o).hidden);
      const target = button.find(o => o === pointed) ?? (/按钮/.test(text) && button.length === 1 ? button[0] : undefined);
      return target ? {...base,kind:"capture",key:ownerKey(page.id,target.id),explicitTarget:true}
        : {...base,kind:"wait",value:"请先指定要加动效的按钮"};
    }
    if (/视觉风格|页面风格|(?:这页|点餐页|页面).{0,18}(?:风格|样式|配色)/.test(text) &&
        /截图|截屏|截.{0,6}图|截.{0,5}屏|图库|相册|图片|照片|这张图|参考图/.test(text)) {
      // Sending an existing screenshot is distinct from taking a new one.
      const fresh = /(?:现在|现场|当场|马上|我来|我再|我先|我给你)(?:我|就|来|再|给你|重新|直接|先)*截(?!好|了|过|的)|打开截(?:图|屏)/.test(command);
      const existing = /图库|相册|已有|现成|已经|之前|刚才|保存|截好|截过|截了|截的|有(?:一张|个)?(?:图|照片|截)|我有|这张|那张|参考图|图片|照片/.test(command);
      return {...base,kind:existing && !fresh ? "gallery" : "capture",
        key:ownerKey(page.id,"background"),explicitTarget:true};
    }
  }
  const newPage = /(?:新建|新增|添加|插入|加|建)(?:一|1)?(?:个|张)?(?:空白页|空白幻灯片|页空白(?:页|幻灯片)?|页(?:[，。！,]|$))/.test(command);
  const flowPage = page.objects.some(o => o.role === "flow") ? page
    : !explicitPage ? d.pages.find(p => p.id === "workflow") : undefined;
  const wantsScan = /文档扫描|扫描(?:一[下张份])?(?:纸上)?的?(?:手[绘写画]的?)?流程|扫一下.*流程|重扫|重新扫描/.test(command)
    || /(?:加|插入|放|导入|扫|拍|换).*手[绘写画](?:的)?(?:业务)?流程/.test(command)
    || /^(?:我的)?手[绘写画]的?流程图?[。！]?$/.test(clean);
  if (page.prototype && (wantsScan || newPage || requestsDrawing(text) || /画一下|手绘|草图|布局|sketch|layout/i.test(operation)))
    return {...base,kind:"wait",value:"原型支持修改现有组件，请选择要调整的对象"};
  if ((wantsScan || newPage) && /不要|不用|取消|别加|别扫|[?？]|怎么|如何/.test(command))
    return {...base, kind:"wait", value:"请确认是否新增页面或扫描流程图"};
  if (!deleting) {
    if (wantsScan) {
      if (explicitPage && !flowPage && !newPage)
        return {...base, kind:"wait", value:"请指定业务流程图页或新增空白页"};
      if (newPage || !flowPage) return {...base, kind:"scan", explicitTarget:true, newPage:true};
      return {...base, kind:"scan", pageId:flowPage.id, explicitTarget:true, newPage:false,
        key:ownerKey(flowPage.id, "flow")};
    }
    if (newPage) return {...base, kind:"add-page"};
    if (requestsDrawing(text) && !/不要|不用|取消|别画|怎么|如何/.test(command))
      return {...base,key:ownerKey(page.id,"background"),kind:"sketch",explicitTarget:true};
  }
  let role: SlideRole | undefined;
  const row = operation.match(/第\s*([一二三123])\s*(?:行|条|个|枚)/);
  if (row && /卖点|图标|icon|标题|说明|[行条个枚]$/.test(operation))
    role = ((/图标|icon/i.test(operation) ? "icon" : "caption") +
      number(row[1])) as SlideRole;
  else if (/副标题|结束语|subtitle/i.test(operation)) role = "subtitle";
  else if (!/小标题/.test(operation) && /主标题|标题|title/i.test(operation)) role = "title";
  else if (/背景|background/i.test(operation)) role = "background";
  else if (
    /产品图|大图|图片|这[个张幅台]*图|电脑|产品不对|hero\s*image|product|image/i.test(
      operation,
    )
  )
    role = "product";
  else if (/正文|介绍|产品价值|body/i.test(operation)) role = "body";
  // Resolve aliases against the operation, never against the new replacement copy.
  // Most specific phrase wins (e.g. 卖点说明 over 卖点).
  const scope = (parameter?.scope ?? operation).replace(pagePattern, "");
  const selected = page.id === current.id ? findOwner(d, fallback).object : undefined;
  const allBackgrounds = page.prototype?.platform==="mini" && role==="background" && /(?:所有|全部)的?(?:页|背景)|每一?页|各个?页|整个小程序/.test(operation);
  const allPages = allBackgrounds || /所有页|全部页|每[一]?页|整[套份个].*(?:PPT|演示|幻灯片)|all\s+(?:slides|pages)/i.test(operation);
  const ref = !allPages && parseComponentReference(scope.replace(/封面|上一页|下一页/, ""));
  let byComponent: SlideObject | undefined;
  if (ref) {
    const registry = slideTargets(page);
    const candidates = registry.peers(ref.part);
    byComponent = registry.resolve(ref, selected?.id)?.value;
    if (!byComponent) {
      const name = artifactPartNames[ref.part][0];
      return {...base, kind:"wait", value: candidates.length && ref.index === undefined ?
        "请点选或说出" + name + "的序号" : (deleting ? "这一页没有可删除的" : "这一页没有对应的") + name};
    }
  }
  const matches = page.objects.flatMap(o => (o.aliases ?? []).map(alias => ({alias, id:o.id})))
    .concat((page.regions ?? []).flatMap(r => r.aliases.map(alias => ({alias, id:r.primary}))))
    .filter(m => scope.toLowerCase().includes(m.alias.toLowerCase()))
    .sort((a,b) => b.alias.length - a.alias.length);
  let namedObject = byComponent ?? (matches.length ? page.objects.find(o => o.id === matches[0].id) : undefined);
  if (page.theme === "generated" && !byComponent) {
    const ordinal = scope.match(/第\s*([一二两三四五六七八九十\d]+)\s*(?:个|段|条|项|行|张|幅|点|则)/);
    const image = /图片|配图|照片|相片|插图|[张幅]图|[左右]图|大图|photo|image/i.test(scope) || role==="product" || /截图|截屏/.test(scope);
    const paragraph = /正文|段落|要点|卖点|条目|列表|内容|bullet|paragraph/i.test(scope);
    const wanted = image ? "product" : "body";
    const candidates = page.objects.filter(o => o.role === wanted && !slideValue(o).hidden);
    const quote = scope.match(/[「『“"](.+?)[」』”"]/)?.[1];
    const spoken = quote ?? scope.replace(/^(?:请|帮我|把|将|的|这句|这行|\s)+/u,"").trim();
    const exact = page.objects.filter(o=>o.type==="text" && !slideValue(o).hidden && spoken && slideValue(o).text===spoken);
    if (quote || (exact.length && !role && !namedObject)) {
      if(exact.length!==1) return {...base,kind:"wait",value:"请点选要修改的文字"};
      namedObject=exact[0];
    } else if (ordinal || /最后一(?:个|段|条|项|行|张|幅|点)/.test(scope)) {
      namedObject=ordinal ? candidates[number(ordinal[1])-1] : candidates.at(-1);
      if(!namedObject) return {...base,kind:"wait",value:"这一页没有对应的"+(image?"图片":"段落")};
    } else if ((image || paragraph) && /左边|左侧|中间|右边|右侧/.test(scope)) {
      const cols = [...new Set(candidates.map(o=>slideValue(o).box.x))].sort((a,b)=>a-b);
      const pos=/左/.test(scope) ? 0 : /右/.test(scope) ? cols.length-1 : (cols.length-1)/2;
      const inColumn=candidates.filter(o=>slideValue(o).box.x===cols[pos]);
      if(inColumn.length!==1) return {...base,kind:"wait",value:"请点选具体的图片或段落"};
      namedObject=inColumn[0];
    } else if (!namedObject && (image || paragraph) && (!role || role === "product" || role === "body")) {
      namedObject=selected?.role===wanted ? selected : candidates.length===1 ? candidates[0] : undefined;
      if(!namedObject) return {...base,kind:"wait",value:image?"请指定要修改的图片":"请指定要修改的段落"};
    }
  }
  base.explicitTarget = !!role || !!namedObject;
  const object = namedObject ?? (role
    ? page.objects.find((o) => o.role === role)
    : !explicitPage || page.id === current.id
      ? selected
      : undefined);
  const key = object ? ownerKey(page.id, object.id) : undefined;
  // A register change needs a writer. Only a quoted “人话” is replacement copy.
  const rewriteScope = literal || deleting ? undefined : plainRewriteScope(scope, replacement);
  if (rewriteScope !== undefined) {
    const generic = /^(?:请|帮我|给我|把|将|让|这[个段句行条处里的]*|的|文字|文本|内容|文案|话|它|一下|[，,])*$/.test(rewriteScope);
    if (object?.type !== "text" || !key || allPages || /不要|别|不用|不需要/.test(rewriteScope) ||
        (!base.explicitTarget && !generic)) return {...base,kind:"wait",value:"请先选中要改写的文字"};
    return {...base,key,kind:"wait",plainRewrite:true,value:"请连接 GPT 后再改写，原文已保留"};
  }
  if (deleting && parameter)
    return {...base,kind:"wait",value:"请指定新的" + parameterName(parameter.kind) + "数值"};
  if (deleting) {
    const implicit = implicitDeletion(scope);
    const target = cleanScope(scope.replace(/封面|上一页|下一页/,""));
    const alias = matches.some(m=>m.id === object?.id && m.alias.toLowerCase() === target.toLowerCase());
    const familiar = /^(?:结束语|产品图|大图|场景大图|产品价值|介绍|电脑|图|(?:第[一二三123][行条个枚])(?:卖点|卖点说明|图标)?|[「『“"].+[」』”"])$/.test(target);
    if (allPages || !object || slideValue(object).hidden || !(byComponent || alias || implicit || familiar))
      return {...base, kind:"wait", value:"请点选要删除的对象"};
    return {...base, key, kind:"delete"};
  }
  if (parameter) {
    if (allPages) return {...base, kind:"wait", value:"请指定单页对象调整" + parameterName(parameter.kind)};
    if (!object || !key || slideValue(object).hidden) return {...base, kind:"wait", value:"请先选择要调整的对象"};
    if (!parametersFor(object).includes(parameter.kind))
      return {...base, kind:"wait", value:object.label + "不支持调整" + parameterName(parameter.kind)};
    const argument = namedParameter ? parameter.argument + (replacement ?? "") : parameter.argument;
    return {...base,key,kind:parameter.kind,parameter:spokenParameter(object, parameter.kind, argument, text)};
  }
  const style = readStyle(operation, replacement, literal);
  if (allBackgrounds) {
    const ownerKeys=backgroundOwners(d);
    const key=ownerKeys.find(k=>k.startsWith(page.id+"/")) ?? ownerKeys[0];
    if(!key || style?.kind!=="color") return {...base,kind:"wait",value:"请指定所有页面的背景颜色"};
    return {...base,key,ownerKeys,explicitTarget:true,kind:"color",stylePatch:style.patch,value:style.patch.color};
  }
  if (allPages) {
    if (role !== "title" || /小标题|副标题/.test(operation))
      return {...base, kind:"wait", value:"批量样式请指定所有页的主标题"};
    const ownerKeys = titleOwners(d);
    const styleKey = ownerKeys.find(k=>k.startsWith(page.id+"/")) ?? ownerKeys[0];
    if (!style || !styleKey) return {...base,kind:"wait",value:"请指定所有页主标题的颜色或字体"};
    return {...base,key:styleKey,explicitTarget:true,kind:style.kind,ownerKeys,stylePatch:style.patch,
      value:style.kind==="font" ? style.patch.fontFamily : style.patch.color};
  }
  if (object && slideValue(object).hidden)
    return {...base,kind:"wait",value:"该对象已删除，请先撤销删除"};
  if (object && key && base.explicitTarget && replacement === undefined && !style) {
    const noun = cleanScope(scope.replace(/封面|上一页|下一页/, "")).replace(/\s/g,"").toLowerCase();
    if ((ref && ref.noun === noun) || matches.some(m => m.id === object.id && m.alias.toLowerCase().replace(/\s/g, "") === noun)
        || /^(?:产品图|场景大图|大图|结束语|介绍|第[一二三123][行条个枚](?:卖点|图标)?)$/.test(noun))
      return {...base, key, kind:"locate"};
  }
  const scale = command.match(/(放大|缩小)(?:一点点?|百分之([一二三四五六七八九十]+)|([0-9]+)%)?$/);
  if (object && key && scale && !replacement && !allPages && object.type !== "background") {
    const amount = scale[2] ? number(scale[2]) : scale[3] ? Number(scale[3]) : undefined;
    const factor = 1 + (scale[1] === "放大" ? 1 : -1) * ((amount ?? 10) / 100);
    if (object.type === "text") {
      const current = slideValue(object)["font-size"] ?? object.size;
      const size = amount ? Math.round(current*factor) : current + (scale[1] === "放大" ? 2 : -2);
      return {...base,key,kind:"font-size",parameter:spokenParameter(object,"font-size",String(Math.max(1,size)),"")};
    }
    const width = Math.max(1, Math.round(slideValue(object).box.width * factor));
    return {...base,key,kind:"size",parameter:spokenParameter(object,"size",String(width),"")};
  }
  if (object?.type === "text" && !replacement && /(?:^(?:再|稍微|调|放|缩|变)*|变|调|放|缩)[大小]一?点点?$/.test(command)) {
    const direction = /大一?点点?$/.test(command) ? "调大" : "调小";
    return {...base, key, kind:"font-size", parameter:spokenParameter(object,"font-size","2",direction)};
  }
  if (object?.id==="notes") {
    return replacement && !style ? {...base,key,kind:"text",value:replacement} : {...base,key,kind:"wait",value:"请说出新的讲稿内容"};
  }
  if (object && style) {
    if (style.kind === "color") return {...base,key,kind:"color",value:style.patch.color};
    if (object.type !== "text" && !slideValue(object).flowNodes?.length)
      return {...base,kind:"wait",value:artifactPartNames[slideComponentType(object)][0]+"没有可调整字体的文字"};
    return {...base,key,kind:style.kind,stylePatch:style.patch,value:style.patch.fontFamily};
  }
  if (object?.role === "flow" && replacement && slideValue(object).flowNodes?.length) {
    const flowNodes = replacement.split(/(?:→|->|、|，|,|然后|再到)/).map(n=>n.trim()).filter(Boolean);
    if (flowNodes.length > 1) {
      if (flowNodes.length > 6 || flowNodes.some(n=>Array.from(n).length > 10))
        return {...base,kind:"wait",value:"流程图最多 6 步，每步请控制在 10 个字以内"};
      return {...base,key,kind:"text",flowNodes,value:flowNodes.join(" → ")};
    }
  }
  if (object?.role === "flow" && /换|改|替换|replace/i.test(text))
    return {...base,key,kind:"scan",newPage:false};
  if (
    !byComponent && page.theme !== "generated" && /文件|资料|文档|\bfile\b/i.test(operation) &&
    /参考|根据|提取|整理|更新|改|using|from/i.test(text)
  ) {
    const targets = page.objects
      .filter((o) => /^caption/.test(o.role) && (!(row || namedObject?.role.startsWith("caption")) || o === object))
      .map((o) => o.id);
    return {
      ...base,
      key: ownerKey(page.id, targets[0] ?? "title"),
      kind: targets.length ? "file" : "wait",
      targets,
      value: targets.length ? undefined : "请切到卖点页再选择资料",
    };
  }
  if (/画一下|手绘|草图|布局|sketch|layout/i.test(operation))
    return { ...base, key: ownerKey(page.id, "background"), kind: "sketch" };
  if (
    /截图|截屏|screenshot|capture/i.test(operation) ||
    (object?.type === "image" && /换|改用|改成(?:这|那|另|一).{0,5}(?:图|照片)|不对|错了|replace/i.test(text))
  )
    return {
      ...base,
      key: object?.type === "image" ? key : ownerKey(page.id, "product"),
      kind: object?.type === "image" || page.objects.some((o) => o.role === "product") ? "capture" : "wait",
    };
  if (!object)
    return {
      ...base,
      kind: "wait",
      value: page.prototype ? "请选择要修改的组件" : "请选择要修改的对象，或说出标题、图片、第二行卖点",
    };
  const value = replacement;
  if (object.type === "icon")
    return {
      ...base,
      key,
      kind: "icon",
      value: ["羽毛", "手提包", "平板", "显示器", "电池", "星形", "连接"].find((v) =>
        text.includes(v),
      ),
    };
  if (value && object.type === "text")
    return { ...base, key, kind: "text", value };
  return { ...base, key, kind: "wait", value: "等待补充具体改法" };
}

const patterns: [ParameterKind,RegExp][] = [
  ["opacity", /不?透明度|半透明|透明(?=\s*(?:一?点|一?些|一?丢丢|些许|$))|(?<!颜色|色彩|色调)(?:淡|透)(?=一?点|一?些)|opacity|transparen(?:t|cy)/i],
  ["corner-radius", /圆角(?:半径)?|(?:边角|四角|角|边缘)?圆(?:润)?(?:一?点|一?些)|corner[ -]?radius/i],
  ["angle", /旋转(?:角度)?|角度|(?:向左|向右|顺时针|逆时针)转|angle|rotate/i],
  ["font-size", /字号|字体大小|文字大小|(?:文字|字体|字)(?=(?:再|稍微|变|调|放|缩)*[大小]一?点)|font[ -]?size/i],
  ["spacing", /字间距|字(?:符|与字|和字)?(?:之间)?(?:太挤|挤在一起|贴得太紧|靠得太近|离得太远|分开一?点)|字符间距|字距|文字间距|间距|(?:letter[ -]?)?spacing/i],
  ["stroke-width", /(?:描边|边框|线条|轮廓)(?:宽度?|(?:再|稍微|调|变|加)*[粗细])|线宽|粗细|stroke[ -]?width/i],
  ["size", /(?<!展开|半折)尺寸|大小|宽高|宽度|高度|[宽高](?=改|调|设|为|\d)|\b(?:width|height|size)\b/i],
];
export function readParameter(operation: string) {
  for (const [kind, pattern] of patterns) {
    const match = pattern.exec(operation);
    if (!match) continue;
    const prefix = operation.slice(0,match.index);
    // Keep component ordinals, but never interpret a size as the component number.
    const scope = prefix.replace(/(?:向左|向右|逆时针|顺时针|调整|调节|设置|修改|打开|改变|稍微|有点|再|更|改|调|变|的|\s)+$/u,"");
    return {kind, scope, argument:operation.slice(match.index), suffix:operation.slice(match.index+match[0].length)};
  }
}

function numeric(text: string) {
  if (/^\d/.test(text)) return Number(text);
  let sum = 0, digit = 0;
  for (const c of text) {
    const unit = c === "千" ? 1000 : c === "百" ? 100 : c === "十" ? 10 : 0;
    if (unit) { sum += (digit || 1)*unit; digit = 0; }
    else digit = "零一二三四五六七八九".indexOf(c === "两" ? "二" : c);
  }
  return sum + digit;
}
export function spokenParameter(object: SlideObject, kind: ParameterKind, argument: string, raw: string): ParameterValue | undefined {
  const text = argument.replace(/百分之/g, "").replace(/一下|一点(?:点)?(?![零一二三四五六七八九\d])|一些|一丢丢|一起/g, "")
    .replace(/([零一二两三四五六七八九十百千\d]+)点([零一二三四五六七八九\d])/g,
      (_,whole,fraction) => numeric(whole)+"."+numeric(fraction));
  const numbers = [...text.matchAll(/\d+(?:\.\d+)?|[零一二两三四五六七八九十百千]+/g)].map(m=>numeric(m[0]));
  if (kind === "font-size" && !numbers.length && /[大小]一?点/.test(argument))
    return spokenParameter(object, kind, "2", /小一?点/.test(argument) ? "调小" : "调大");
  const current = currentParameter(object,kind);
  const preset = parameterPresets[kind];
  if (!numbers.length) {
    if (kind === "opacity" && /半透明/.test(argument)) return 50;
    if (typeof current !== "number" || /别动|不要|不改|不用|保持|只看|打开|看看|怎么|如何|[?？]/.test(raw)) return;
    // Relative adjustments start at the object's current value. A bare property stays unresolved.
    const small = /稍微|一点|一下|一些|点点|一丢丢|些|点/.test(raw);
    if (kind === "angle" && /旋转|向左转|向右转|顺时针转/.test(raw) && small)
      return wrapAngle(current + (/逆时针|向左/.test(raw) ? -5 : 5));
    let delta: number | undefined;
    if (kind === "opacity" && small) {
      if (/不透明度.*(?:增|高|大)|更不透明|透明度.*(?:降低|小|减)/.test(raw) && !/不透明度.*(?:降低|小|减)/.test(raw)) delta = 15;
      else if (/不透明度.*(?:降低|小|减)|透明度.*(?:增|高|大)|(?:透明|淡|透)(?:一?点|一?些|一丢丢)/.test(raw)) delta = -15;
    }
    if (kind === "spacing") {
      if (/太挤|挤在一起|贴得太紧|靠得太近|分开|拉开|宽一点|大一点/.test(raw)) delta = 2;
      if (/离得太远|收紧|紧一点|小一点/.test(raw)) delta = -2;
    }
    if (kind === "corner-radius" && small) {
      if (/太圆|收|小|减少|直一点/.test(argument)) delta = -6;
      else if (/圆润|圆一?点|大一?点|增加/.test(argument)) delta = 6;
    }
    if (kind === "stroke-width" && small) {
      if (/粗|加宽/.test(argument)) delta = .5;
      if (/细|减小/.test(argument)) delta = -.5;
    }
    if (delta !== undefined) return snapParameter(current + delta, kind === "stroke-width" ? 0 : preset.min, preset.max, preset.step);
    return;
  }
  if (typeof current !== "number") {
    const heightFirst = /^(?:尺寸|大小)?(?:改成|设为)?(?:高|height)/i.test(text);
    const [a,b] = numbers.map(n=>snapParameter(n,1,1280,1));
    if (b !== undefined) return {width:heightFirst?b:a, height:heightFirst?a:b, locked:false};
    return resizeParameter(current,heightFirst?"height":"width",a,current.width/current.height,
      {...parameterPresets.size,max:1280});
  }
  const n = numbers[0];
  if (kind === "angle") {
    const sign = /逆时针|向左|负|-\s*\d/.test(raw) ? -1 : 1;
    return wrapAngle((/旋转|向左转|向右转|rotate/i.test(raw) && !/到|为|成/.test(raw) ? current : 0) + sign*n);
  }
  const next = /增加|加大|增大|调大/.test(raw) ? current+n : /减少|减小|调小/.test(raw) ? current-n : n;
  return snapParameter(next, kind==="stroke-width" ? 0 : preset.min, preset.max, preset.step);
}
