import { artifactTargets } from "./artifact-targets";
import type { ParameterKind } from "@mobile-input/controls/parameter-presets";
import { isParameter, type ParameterValue } from "./slide-parameters";
import { artifactPartNames, type ArtifactPart } from "./artifact-parts";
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
  menuReference?: { accent: string; surface: string; source?: "gallery" };
  pulse?: { scale: number; ms: number };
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
  kind: ParameterKind | "text" | "color" | "font" | "style" | "image" | "scan" | "layout" | "icon" | "delete" | "reference";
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
export function backgroundOwners(d: LiveDeck) {
  return d.pages.flatMap(p => p.objects.filter(o => o.type === "background" && !slideValue(o).hidden)
    .map(o => ownerKey(p.id, o.id)));
}
export function titleOwners(d: LiveDeck) {
  return d.pages.flatMap(p => p.objects.filter(o => o.type === "text" && o.role === "title" && !slideValue(o).hidden)
    .map(o => ownerKey(p.id, o.id)));
}
/** An all-or-nothing style commit. Each changed owner receives the same transaction. */
export function changeSlideBatch(d: LiveDeck, keys: string[], patch: Pick<Partial<SlideValue>, "color" | "fontFamily">,
  prompt: string, expected?: Record<string, number>, action?: ActionStamp): LiveDeck {
  const owners = [...new Set(keys)];
  const backgrounds = owners.length > 0 && findOwner(d,owners[0]).object?.type==="background";
  if (backgrounds && patch.fontFamily !== undefined) return d;
  if (!owners.length || owners.some(key => {
    const o = findOwner(d, key).object;
    return !o || (backgrounds ? o.type !== "background" : o.role !== "title" || o.type !== "text") || (expected && o.version !== expected[key]);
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
  correction?: boolean;
  openSketch?: boolean;
  includeDescriptions?: boolean;
  extendSketch?: boolean;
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
    | "gallery"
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
