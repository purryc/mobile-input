import { artifactTargets } from "./artifact-targets";
import type { ParameterKind } from "@mobile-input/controls/parameter-presets";
import { isParameter, parameterName, parametersFor, readParameter, spokenParameter, type ParameterValue } from "./slide-parameters";
import {
  artifactPartNames, type ArtifactPart, parseOrdinal as number, parseComponentReference,
  deleteAction, guardedOperation, cleanScope, implicitDeletion, readStyle, splitInstruction,
} from "./artifact-parts";
export { colorLabel, fontLabel } from "./artifact-parts";

/** Versioned object model for the standalone Live presentation editor. */
export type SlideRole =
  | "title"
  | "subtitle"
  | "product"
  | "flow"
  | "body"
  | "caption1"
  | "caption2"
  | "caption3"
  | "icon1"
  | "icon2"
  | "icon3"
  | "background"
  | "detail"
  | "eyebrow"
  | "stat"
  | "note";
export type SlideBox = { x: number; y: number; width: number; height: number };
export type SlideValue = Partial<Record<Exclude<ParameterKind, "size">, number>> & {
  sizeLocked?: boolean;
  text?: string;
  color: string;
  fontFamily?: string;
  src?: string;
  tint?: string;
  flowNodes?: string[];
  outline?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageViewport?: SlideBox;
  imageFit?: "cover" | "contain";
  box: SlideBox;
  hidden?: boolean;
};
export type ActionStamp = { id: string; at: number };
export type SlideRevision = {
  id: string;
  value: SlideValue;
  prompt: string;
  kind: ParameterKind | "text" | "color" | "font" | "style" | "image" | "scan" | "layout" | "icon" | "delete";
  kinds?: SlideRevision["kind"][];
  batch?: { id: string; keys: string[]; fields: ("color" | "fontFamily")[];
    action?: "file" | "layout" | "selection" | "pictures"; name?: string; targets?: string[] };
  at: number;
};
export type SlideObject = {
  canvasWidth?: number;
  binding?: string;
  component?: "heading" | "detail" | "button" | "input";
  id: string;
  role: SlideRole;
  label: string;
  type: "text" | "image" | "icon" | "background";
  size: number;
  tag?: "h1" | "h2" | "p" | "li";
  groupId?: string;
  aliases?: string[];
  style?: { weight?: number; lineHeight?: number; tracking?: number; align?: "left" | "center" | "right"; tone?: "muted" | "accent"; fit?: "cover" | "contain" };
  entries: SlideRevision[];
  index: number;
  version: number;
};
export type SlideRegion = { id: string; label: string; aliases: string[]; primary: string; objectIds: string[]; surface?: boolean };
export type LiveSlide = {
  prototype?: {panels:SlideBox[]; palette?:string; mark?:string} & Pick<import("./workbuddy-prototype").PrototypeScreen, "layout"|"destination"> & Pick<import("./workbuddy-prototype").Prototype,"platform"|"accent">;
  id: string; name: string; objects: SlideObject[]; regions?: SlideRegion[]; theme?: "dark-product" | "generated" };
export type DeckMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};
export type LiveDeck = {
  version: 1;
  source?: "generated";
  templateVersion?: number;
  templateRevision?: number;
  templateBackup?: { templateVersion: number; pages: LiveSlide[]; currentPageId: string; drafts: Record<string, string>; messages: DeckMessage[] };
  id: string;
  currentPageId: string;
  pages: LiveSlide[];
  drafts: Record<string, string>;
  messages: DeckMessage[];
};
/** Each slide owns its own hidden baseline. Undoing the first scan restores an empty body. */
export function flowLayer(box: SlideBox): SlideObject {
  return {
    id:"flow", role:"flow", label:"手绘流程", type:"image", size:0, index:0, version:0,
    aliases:["手绘流程", "手写流程", "流程图", "扫描图"],
    entries:[{id:crypto.randomUUID(), kind:"image", prompt:"", at:0,
      value:{color:"#14181F", hidden:true, imageFit:"contain", box}}],
  };
}

export function appendBlankSlide(deck: LiveDeck): LiveDeck {
  const id = crypto.randomUUID();
  const page: LiveSlide = {
    id, name: "空白页", theme: "dark-product",
    objects: [
      {id:"background", role:"background", label:"背景", type:"background", size:0, index:0, version:0,
        entries:[{id:crypto.randomUUID(), kind:"color", prompt:"", at:0,
          value:{color:"#FFFFFF", box:{x:0,y:0,width:1280,height:720}}}]},
      flowLayer({x:64, y:48, width:1152, height:624}),
    ],
  };
  return {...deck, currentPageId:id, pages:[...deck.pages, page]};
}

export const slideValue = (o: SlideObject) => o.entries[o.index].value;
export const ownerKey = (page: string, object = "") => `${page}/${object}`;
export function findOwner(d: LiveDeck, key: string) {
  const [pid, oid] = key.split("/");
  const page = d.pages.find((p) => p.id === pid);
  return { page, object: page?.objects.find((o) => o.id === oid) };
}
export function revisionKinds(entry: SlideRevision): SlideRevision["kind"][] {
  return entry.kinds ?? (entry.kind === "style" ? ["color","font"] : [entry.kind]);
}

function isControl(kind: SlideRevision["kind"]) {
  return isParameter(kind) || kind === "color" || kind === "font" || kind === "icon";
}

// A named control has the same owner whether reached by speech, typing or chip.
// Never turn an individual correction into an edit of a batch or replaced image.
export function controlRevision(object: SlideObject, kind: SlideIntent["kind"]) {
  for (let i = object.index; i > 0; i--) {
    const entry = object.entries[i];
    if (entry.batch || ["image","scan","layout","delete"].includes(entry.kind)) break;
    const kinds = revisionKinds(entry);
    if (kind === "style" && kinds.includes("color") && kinds.includes("font")) return entry;
    if (kinds.some(k => k === kind && isControl(k))) return entry;
    if (kind === "style" && (kinds.includes("color") || kinds.includes("font"))) break;
  }
}

// Old decks may have stored each refinement as a separate snapshot. Use the
// latest value for display and step across the run without rewriting the data.
function sameControl(a: SlideRevision, b: SlideRevision) {
  if (a.batch || b.batch) return false;
  const first = revisionKinds(a), second = revisionKinds(b);
  return first.length === 1 && second.length === 1 && first[0] === second[0] && isControl(first[0]);
}

// Values are snapshots. Carry a correction forward through later unrelated
// edits so undoing those edits retains the corrected value.
function amendObject(o: SlideObject, action: ActionStamp, kind: SlideRevision["kind"],
    patch: Partial<SlideValue>): SlideObject | undefined {
  const at = o.entries.findIndex((e,i) => i > 0 && i <= o.index && (e.batch?.id ?? e.id) === action.id);
  if (at < 0) return;
  const fields = Object.keys(patch) as (keyof SlideValue)[];
  const entries = o.entries.map((entry,i) => {
    if (i < at) return entry;
    if (i === at) {
      const kinds = [...new Set([...revisionKinds(entry), ...(kind === "style" ? ["color","font"] as const : [kind])])];
      return {...entry,kinds,value:{...entry.value,...patch}};
    }
    const previous = o.entries[i-1].value;
    for (let j=fields.length-1;j>=0;j--) {
      const field = fields[j];
      if (JSON.stringify(entry.value[field]) !== JSON.stringify(previous[field])) fields.splice(j,1);
    }
    if (!fields.length) return entry;
    return {...entry,value:{...entry.value,...Object.fromEntries(fields.map(f=>[f,patch[f]]))}};
  });
  return {...o,entries,version:o.version+1};
}

export function changeSlideObject(
  d: LiveDeck,
  key: string,
  patch: Partial<SlideValue>,
  prompt: string,
  kind: SlideRevision["kind"],
  expected?: number,
  action?: ActionStamp,
): LiveDeck {
  const { object } = findOwner(d, key);
  if (!object || (expected !== undefined && object.version !== expected))
    return d;
  const value = { ...slideValue(object), ...patch };
  if (object.type === "image" && patch.color) {
    patch = {...patch,tint:patch.color};
    value.tint = patch.color;
  }
  if (JSON.stringify(value) === JSON.stringify(slideValue(object))) return d;
  const amended = action && amendObject(object,action,kind,patch);
  if (amended) return {...d,pages:d.pages.map(p => ({...p,objects:p.objects.map(o=>o===object ? amended : o)}))};
  return {
    ...d,
    pages: d.pages.map((p) => ({
      ...p,
      objects: p.objects.map((o) =>
        o === object
          ? {
              ...o,
              version: o.version + 1,
              index: o.index + 1,
              entries: [
                ...o.entries.slice(0, o.index + 1),
                {
                  id: crypto.randomUUID(),
                  value,
                  prompt,
                  kind,
                  at: Date.now(),
                  ...action,
                },
              ],
            }
          : o,
      ),
    })),
  };
}
export function undoSlideObject(
  d: LiveDeck,
  key: string,
  delta: -1 | 1,
): LiveDeck {
  const { object } = findOwner(d, key);
  if (!object) return d;
  let index = object.index + delta;
  if (index < 0 || index >= object.entries.length) return d;
  const batch = object.entries[delta === -1 ? object.index : index].batch;
  if (batch) return undoSlideBatch(d, batch.id, delta);
  while (index > 0 && index + 1 < object.entries.length &&
      sameControl(object.entries[index], object.entries[index + 1])) index += delta;
  return {
    ...d,
    pages: d.pages.map((p) => ({
      ...p,
      objects: p.objects.map((o) =>
        o === object ? { ...o, index, version: o.version + 1 } : o,
      ),
    })),
  };
}
export function titleOwners(d: LiveDeck) {
  return d.pages.flatMap(p => p.objects.filter(o => o.type === "text" && o.role === "title" && !slideValue(o).hidden)
    .map(o => ownerKey(p.id, o.id)));
}
/** An all-or-nothing style commit. Each changed owner receives the same transaction. */
export function changeSlideBatch(d: LiveDeck, keys: string[], patch: Pick<Partial<SlideValue>, "color" | "fontFamily">,
  prompt: string, expected?: Record<string, number>, action?: ActionStamp): LiveDeck {
  const owners = [...new Set(keys)];
  if (!owners.length || owners.some(key => {
    const o = findOwner(d, key).object;
    return !o || o.role !== "title" || o.type !== "text" || (expected && o.version !== expected[key]);
  })) return d;
  const fields = (["color", "fontFamily"] as const).filter(f => patch[f] !== undefined);
  if (!fields.length) return d;
  const changed = owners.filter(k => fields.some(f => slideValue(findOwner(d,k).object!)[f] !== patch[f]));
  if (!changed.length) return d;
  if (action && owners.some(k => {
    const o = findOwner(d,k).object!;
    return o.entries.slice(1,o.index+1).some(e => e.batch?.id === action.id);
  })) {
    const next = changed.reduce((deck,k) => changeSlideObject(deck,k,patch,prompt,
      fields.length > 1 ? "style" : fields[0] === "color" ? "color" : "font",undefined,action),d);
    return updateBatchMembers(next,owners,action.id);
  }
  const batch = {id:action?.id ?? crypto.randomUUID(), keys:changed, fields};
  const at = action?.at ?? Date.now();
  return {...d, pages:d.pages.map(p => ({...p, objects:p.objects.map(o => {
    if (!changed.includes(ownerKey(p.id,o.id))) return o;
    return {...o, index:o.index+1, version:o.version+1, entries:[...o.entries.slice(0,o.index+1), {
      id:crypto.randomUUID(), value:{...slideValue(o), ...Object.fromEntries(fields.map(f=>[f,patch[f]]))},
      prompt, kind:fields.length>1 ? "style" as const : fields[0]==="color" ? "color" as const : "font" as const,
      at, batch,
    }]};
  })}))};
}
// A correction can include owners that already matched the original value.
// Link only the matching revisions, never an unrelated later change.
function updateBatchMembers(deck: LiveDeck, owners: string[], id: string): LiveDeck {
  const members = owners.flatMap(key => {
    const object = findOwner(deck,key).object!;
    const entry = object.entries.slice(1,object.index+1).find(e => (e.batch?.id ?? e.id) === id);
    return entry ? [{key,entry}] : [];
  });
  const source = members.find(m=>m.entry.batch)?.entry;
  if (!source?.batch || members.length === source.batch.keys.length) return deck;
  const batch = {...source.batch,keys:members.map(m=>m.key)};
  const entries = new Set(members.map(m=>m.entry));
  return {...deck,pages:deck.pages.map(p=>({...p,objects:p.objects.map(o=>({...o,
    entries:o.entries.map(e=>entries.has(e) ? {...e,at:source.at,batch} : e)
  }))}))};
}

// File adoption and layout can touch many layers in one user action.
// Only include layers that actually changed, so unrelated undo stays available.
export function groupSlideChanges(before: LiveDeck, after: LiveDeck, pageId: string,
  stamp: ActionStamp, action: "file" | "layout" | "selection" | "pictures", name?: string, targets?: string[]): LiveDeck {
  const page = after.pages.find(p => p.id === pageId);
  if (!page || before === after) return before;
  const keys = page.objects.map(o => ownerKey(page.id, o.id)).filter(key =>
    findOwner(before, key).object?.version !== findOwner(after, key).object?.version);
  if (!keys.length) return before;
  const batch = { id: stamp.id, keys, fields: [], action, name, targets };
  return { ...after, pages: after.pages.map(p => p !== page ? p : {
    ...p, objects: p.objects.map(o => !keys.includes(ownerKey(page.id, o.id)) ? o : {
      ...o, entries: o.entries.map((e, i) => i !== o.index ? e : { ...e, at: stamp.at, batch }),
    }),
  }) };
}
function batchReady(d: LiveDeck, batch: NonNullable<SlideRevision["batch"]>, delta: -1 | 1) {
  return batch.keys.every(key => {
    const o = findOwner(d,key).object;
    return o && o.entries[delta===-1 ? o.index : o.index+1]?.batch?.id===batch.id;
  });
}
export function undoSlideBatch(d: LiveDeck, id: string, delta: -1 | 1): LiveDeck {
  const batch = d.pages.flatMap(p=>p.objects).flatMap(o=>o.entries).find(e=>e.batch?.id===id)?.batch;
  if (!batch || !batchReady(d,batch,delta)) return d;
  return {...d,pages:d.pages.map(p=>({...p,objects:p.objects.map(o=>batch.keys.includes(ownerKey(p.id,o.id))
    ? {...o,index:o.index+delta,version:o.version+1}:o)}))};
}
export function deckSteps(d: LiveDeck) {
  const seen = new Set<string>();
  return d.pages
    .flatMap((page, pageIndex) =>
      page.objects.flatMap((o) =>
        o.entries.slice(1).flatMap((entry, i) => {
          const position = i + 1;
          if (position !== o.index && position + 1 < o.entries.length &&
              sameControl(entry, o.entries[position + 1])) return [];
          let start = position;
          while (start > 1 && start !== o.index + 1 && sameControl(o.entries[start-1],entry)) start--;
          return [{
            key: ownerKey(page.id, o.id),
            pageIndex,
            object: o,
            entry,
            applied: position <= o.index,
            undo: entry.batch ? batchReady(d,entry.batch,-1) : position === o.index,
            redo: entry.batch ? batchReady(d,entry.batch,1) : start === o.index + 1,
          }];
        }),
      ),
    )
    .sort((a, b) => a.entry.at - b.entry.at)
    .filter(s => {const id=s.entry.batch?.id; if (!id) return true; if(seen.has(id)) return false;seen.add(id);return true;});
}
const pagePattern = /第\s*(\d+|[一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九])\s*页|(?:slide|page)\s*(\d+)/i;
export type SlideSelection = { keys: string[]; label: string };
export function describeSelection(d: LiveDeck, keys: string[]): SlideSelection {
  const parts = new Set(keys.map(key => slideComponentType(findOwner(d,key).object!)));
  const name = parts.size === 1 ? artifactPartNames[Array.from(parts)[0]][0] : "对象";
  return {keys, label: keys.length + " 个" + name};
}

// Validate every owner before writing. A group is a single undoable step,
// including when one member already has the requested value.
export function changeSlideSelection(d: LiveDeck, group: SlideSelection, versions: Map<string,number>,
  patch: (object: SlideObject, key: string) => Partial<SlideValue>,
  prompt: string, kind: SlideRevision["kind"], action: ActionStamp): LiveDeck {
  const pageId = findOwner(d,group.keys[0]).page?.id;
  if (!pageId || group.keys.some(key => {
    const {object,page} = findOwner(d,key);
    return page?.id !== pageId || !object || slideValue(object).hidden || object.version !== versions.get(key);
  })) return d;
  const next = group.keys.reduce((deck,key) => changeSlideObject(deck,key,
    patch(findOwner(deck,key).object!,key),prompt,kind,versions.get(key),action), d);
  if (group.keys.some(k => {
    const o = findOwner(d,k).object!;
    return o.entries.slice(1,o.index+1).some(e=>e.batch?.id === action.id);
  })) return updateBatchMembers(next,group.keys,action.id);
  return groupSlideChanges(d,next,pageId,action,"selection",group.label,group.keys);
}

export type SlideIntent = {
  plainRewrite?: boolean;
  group?: SlideSelection;
  groupMention?: string;
  parameters?: Record<string, ParameterValue>;
  kind:
    | ParameterKind
    | "locate"
    | "navigate"
    | "add-page"
    | "scan"
    | "text"
    | "color"
    | "font"
    | "style"
    | "capture"
    | "file"
    | "sketch"
    | "icon"
    | "delete"
    | "wait";
  pageId: string;
  key?: string;
  value?: string;
  parameter?: ParameterValue;
  explicitPage: boolean;
  newPage?: boolean;
  explicitTarget?: boolean;
  targets?: string[];
  flowNodes?: string[];
  ownerKeys?: string[];
  stylePatch?: Pick<Partial<SlideValue>, "color" | "fontFamily">;
};
export function slideComponentType(object: SlideObject): ArtifactPart {
  if (object.component) return object.component;
  if (object.role === "flow") return "flow";
  if (object.type !== "text") return object.type;
  if (/^(?:scene|step)-title/.test(object.id) || (object.id === "body" && object.groupId === "scene1")) return "heading";
  if (/^step-number/.test(object.id)) return "number";
  if (object.tag === "li") return "listItem";
  switch (object.role) {
    case "title": case "subtitle": return object.role;
    case "detail": return "detail";
    case "eyebrow": return "header";
    case "note": return object.id === "page-number" ? "pageNumber" : "note";
    case "stat": return "number";
    case "caption1": case "caption2": case "caption3": return "heading";
    default: return "body";
  }
}

export function slideTargets(page: LiveSlide) {
  return artifactTargets(page.id, page.objects
    .filter(o => o.id !== "notes" && !slideValue(o).hidden)
    .map(o => ({id:o.id, part:slideComponentType(o), x:slideValue(o).box.x, value:o})));
}

export function slideTargetName(page: LiveSlide, object: SlideObject, english = false) {
  return slideTargets(page).label(object.id,english) ?? object.label;
}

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
  const allPages = /所有页|全部页|每[一]?页|整[套份个].*(?:PPT|演示|幻灯片)|all\s+(?:slides|pages)/i.test(operation);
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
