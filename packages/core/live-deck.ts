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
export type SlideValue = {
  text?: string;
  color: string;
  fontFamily?: string;
  src?: string;
  flowNodes?: string[];
  outline?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageViewport?: SlideBox;
  imageFit?: "cover" | "contain";
  box: SlideBox;
  hidden?: boolean;
};
export type SlideRevision = {
  id: string;
  value: SlideValue;
  prompt: string;
  kind: "text" | "color" | "font" | "style" | "image" | "scan" | "layout" | "icon" | "delete";
  batch?: { id: string; keys: string[]; fields: ("color" | "fontFamily")[] };
  at: number;
};
export type SlideObject = {
  id: string;
  role: SlideRole;
  label: string;
  type: "text" | "image" | "icon" | "background";
  size: number;
  groupId?: string;
  aliases?: string[];
  style?: { weight?: number; lineHeight?: number; tracking?: number; align?: "left" | "center" | "right"; tone?: "muted" | "accent"; fit?: "cover" | "contain" };
  entries: SlideRevision[];
  index: number;
  version: number;
};
export type SlideRegion = { id: string; label: string; aliases: string[]; primary: string; objectIds: string[]; surface?: boolean };
export type LiveSlide = { id: string; name: string; objects: SlideObject[]; regions?: SlideRegion[]; theme?: "dark-product" };
export type DeckMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};
export type LiveDeck = {
  version: 1;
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
export function changeSlideObject(
  d: LiveDeck,
  key: string,
  patch: Partial<SlideValue>,
  prompt: string,
  kind: SlideRevision["kind"],
  expected?: number,
): LiveDeck {
  const { object } = findOwner(d, key);
  if (!object || (expected !== undefined && object.version !== expected))
    return d;
  const value = { ...slideValue(object), ...patch };
  if (JSON.stringify(value) === JSON.stringify(slideValue(object))) return d;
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
  const index = object.index + delta;
  if (index < 0 || index >= object.entries.length) return d;
  const batch = object.entries[delta === -1 ? object.index : index].batch;
  if (batch) return undoSlideBatch(d, batch.id, delta);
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
  return d.pages.flatMap(p => p.objects.filter(o => o.type === "text" && o.role === "title")
    .map(o => ownerKey(p.id, o.id)));
}
/** An all-or-nothing style commit. Each changed owner receives the same transaction. */
export function changeSlideBatch(d: LiveDeck, keys: string[], patch: Pick<Partial<SlideValue>, "color" | "fontFamily">,
  prompt: string, expected?: Record<string, number>): LiveDeck {
  const owners = [...new Set(keys)];
  if (!owners.length || owners.some(key => {
    const o = findOwner(d, key).object;
    return !o || o.role !== "title" || o.type !== "text" || (expected && o.version !== expected[key]);
  })) return d;
  const fields = (["color", "fontFamily"] as const).filter(f => patch[f] !== undefined);
  if (!fields.length) return d;
  const changed = owners.filter(k => fields.some(f => slideValue(findOwner(d,k).object!)[f] !== patch[f]));
  if (!changed.length) return d;
  const batch = {id:crypto.randomUUID(), keys:changed, fields};
  const at = Date.now();
  return {...d, pages:d.pages.map(p => ({...p, objects:p.objects.map(o => {
    if (!changed.includes(ownerKey(p.id,o.id))) return o;
    return {...o, index:o.index+1, version:o.version+1, entries:[...o.entries.slice(0,o.index+1), {
      id:crypto.randomUUID(), value:{...slideValue(o), ...Object.fromEntries(fields.map(f=>[f,patch[f]]))},
      prompt, kind:fields.length>1 ? "style" as const : fields[0]==="color" ? "color" as const : "font" as const,
      at, batch,
    }]};
  })}))};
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
        o.entries.slice(1).map((entry, i) => ({
          key: ownerKey(page.id, o.id),
          pageIndex,
          object: o,
          entry,
          applied: i + 1 <= o.index,
          undo: entry.batch ? batchReady(d,entry.batch,-1) : i + 1 === o.index,
          redo: entry.batch ? batchReady(d,entry.batch,1) : i + 1 === o.index + 1,
        })),
      ),
    )
    .sort((a, b) => a.entry.at - b.entry.at)
    .filter(s => {const id=s.entry.batch?.id; if (!id) return true; if(seen.has(id)) return false;seen.add(id);return true;});
}
const fonts: Record<string,string> = {
  微软雅黑:"Microsoft YaHei", 宋体:"SimSun", 黑体:"SimHei", 楷体:"KaiTi", 仿宋:"FangSong",
  "Microsoft YaHei":"Microsoft YaHei", SimSun:"SimSun", SimHei:"SimHei", KaiTi:"KaiTi", FangSong:"FangSong",
  Arial:"Arial", Calibri:"Calibri", "Times New Roman":"Times New Roman", Georgia:"Georgia", Consolas:"Consolas",
};
export const fontLabel = (family?:string) => Object.entries(fonts).find(([,id])=>id===family)?.[0] ?? family ?? "默认字体";
function number(s: string): number {
  if (/^\d+$/.test(s)) return Number(s);
  const digit = (v: string) => v === "两" ? 2 : "零一二三四五六七八九".indexOf(v);
  const [tens, units] = s.split("十");
  return units === undefined ? digit(s) : (tens ? digit(tens) : 1) * 10 + digit(units);
}
const pagePattern = /第\s*(\d+|[一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九])\s*页|(?:slide|page)\s*(\d+)/i;
const colors: Record<string, string> = {
  红色: "#C92A2A",
  红: "#C92A2A",
  蓝色: "#2878D4",
  蓝: "#2878D4",
  黑色: "#182431",
  黑: "#182431",
  白色: "#FFFFFF",
  白: "#FFFFFF",
  灰色: "#919191",
  绿色: "#228B22",
  粉色: "#D99DA6",
  紫色: "#7E57C2",
  橙色: "#E98236",
  red: "#C92A2A",
  blue: "#2878D4",
  black: "#182431",
  white: "#FFFFFF",
};
export const colorLabel = (v: string) =>
  Object.entries(colors).find(
    ([k, c]) => k.endsWith("色") && c.toLowerCase() === v.toLowerCase(),
  )?.[0] ?? v;
export type SlideIntent = {
  kind:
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
  explicitPage: boolean;
  newPage?: boolean;
  explicitTarget?: boolean;
  targets?: string[];
  ownerKeys?: string[];
  stylePatch?: Pick<Partial<SlideValue>, "color" | "fontFamily">;
};
export function resolveSlideIntent(
  raw: string,
  d: LiveDeck,
  fallback: string,
): SlideIntent {
  const text = raw.trim();
  const operation = text.split(/(?:改为|改成|换成|换为|写成|写为)/)[0];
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
  const newPage = /(?:新建|新增|添加|插入|加|建)(?:一|1)?(?:个|张)?(?:空白页|空白幻灯片|页空白(?:页|幻灯片)?|页(?:[，。！,]|$))/.test(command);
  const flowPage = page.objects.some(o => o.role === "flow") ? page
    : !explicitPage ? d.pages.find(p => p.id === "workflow") : undefined;
  const wantsScan = /文档扫描|扫描(?:一[下张份])?(?:纸上)?的?(?:手[绘写画]的?)?流程|扫一下.*流程|重扫|重新扫描/.test(command)
    || /(?:加|插入|放|导入|扫|拍|换).*手[绘写画](?:的)?(?:业务)?流程/.test(command)
    || /^(?:我的)?手[绘写画]的?流程图?[。！]?$/.test(clean);
  if ((wantsScan || newPage) && /不要|不用|取消|别加|别扫|[?？]|怎么|如何/.test(command))
    return {...base, kind:"wait", value:"请确认是否新增页面或扫描流程图"};
  if (!/删除|移除/.test(command)) {
    if (wantsScan) {
      if (explicitPage && !flowPage && !newPage)
        return {...base, kind:"wait", value:"请指定业务流程图页或新增空白页"};
      if (newPage || !flowPage) return {...base, kind:"scan", explicitTarget:true, newPage:true};
      return {...base, kind:"scan", pageId:flowPage.id, explicitTarget:true, newPage:false,
        key:ownerKey(flowPage.id, "flow")};
    }
    if (newPage) return {...base, kind:"add-page"};
  }
  let role: SlideRole | undefined;
  const row = operation.match(/第\s*([一二三123])\s*(?:行|条|个|枚)/);
  if (row)
    role = ((/图标|icon/i.test(operation) ? "icon" : "caption") +
      number(row[1])) as SlideRole;
  else if (/副标题|结束语|subtitle/i.test(operation)) role = "subtitle";
  else if (/主标题|标题|title/i.test(operation)) role = "title";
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
  const scope = operation.replace(pagePattern, "");
  const matches = page.objects.flatMap(o => (o.aliases ?? []).map(alias => ({alias, id:o.id})))
    .concat((page.regions ?? []).flatMap(r => r.aliases.map(alias => ({alias, id:r.primary}))))
    .filter(m => scope.toLowerCase().includes(m.alias.toLowerCase()))
    .sort((a,b) => b.alias.length - a.alias.length);
  const namedObject = matches.length ? page.objects.find(o => o.id === matches[0].id) : undefined;
  base.explicitTarget = !!role || !!namedObject;
  const selected = findOwner(d, fallback).object;
  const object = namedObject ?? (role
    ? page.objects.find((o) => o.role === role)
    : !explicitPage || page.id === current.id
      ? selected
      : undefined);
  const key = object ? ownerKey(page.id, object.id) : undefined;
  const allPages = /所有页|全部页|每[一]?页|整[套份个].*(?:PPT|演示|幻灯片)|all\s+(?:slides|pages)/i.test(operation);
  const styleText = text.replace(/[。.!！]+$/, "");
  const font = Object.entries(fonts).find(([alias])=>styleText.toLowerCase().includes(alias.toLowerCase()))?.[1];
  const styleValue = styleText.match(/(?:改为|改成|换成|换为)\s*(.+)/)?.[1];
  // Exact parameter clauses, not title copy containing a color/font word.
  const tokens = (styleValue ?? "").split(/[、，,；;]/).map(s=>s.trim().replace(/^(?:字体|颜色)?\s*(?:用|为|改为|改成)?\s*/, ""));
  const styleOnly = tokens.length>0 && tokens.every(t=>!!colors[t.toLowerCase()] || /^#[\da-f]{6}$/i.test(t) || Object.keys(fonts).some(f=>f.toLowerCase()===t.toLowerCase()));
  const styleRequested = /字体|font/i.test(operation) || (styleOnly && !!font);
  if (allPages || (styleRequested && object?.type === "text")) {
    if (allPages && role !== "title") return {...base, kind:"wait", value:"批量样式请指定所有页的主标题"};
    const ownerKeys = allPages ? titleOwners(d) : undefined;
    const styleKey = allPages ? ownerKeys!.find(k=>k.startsWith(page.id+"/")) ?? ownerKeys![0] : key;
    const colorToken = tokens.find(t=>colors[t.toLowerCase()] || /^#[\da-f]{6}$/i.test(t));
    const patch = {
      ...(colorToken ? {color:(colors[colorToken.toLowerCase()]??colorToken).toUpperCase()}:{}),
      ...((styleOnly || /字体|font/i.test(operation)) && font ? {fontFamily:font}:{}),
    };
    const kind = patch.fontFamily && patch.color ? "style" : patch.fontFamily || /字体|font/i.test(operation) ? "font" : "color";
    if (!Object.keys(patch).length && !/字体|颜色|font|color/i.test(operation))
      return {...base,kind:"wait",value:"请指定所有页主标题的颜色或字体"};
    return {...base,key:styleKey,explicitTarget:true,kind,ownerKeys,stylePatch:patch,
      value:kind==="font" ? patch.fontFamily : patch.color};
  }
  if (
    /文件|资料|文档|\bfile\b/i.test(operation) &&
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
  if (!/删除|移除/.test(operation) && /画一下|手绘|草图|布局|sketch|layout/i.test(operation))
    return { ...base, key: ownerKey(page.id, "background"), kind: "sketch" };
  if (
    /截图|截屏|screenshot|capture/i.test(operation) ||
    (object?.type === "image" && /换|替换|不对|错了|replace/i.test(text))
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
      value: "请选择要修改的对象，或说出标题、图片、第二行卖点",
    };
  if (/删除|移除|delete|remove/i.test(operation))
    return { ...base, key, kind: "delete" };
  const value = text
    .match(
      /(?:改为|改成|换成|换为|写成|写为|change\s+.+?\s+to)\s*[「『“"']?([\s\S]+?)[」』”"'。.!！]*$/i,
    )?.[1]
    ?.trim();
  const colorToken = (value ?? text).replace(/[。.!！\s]/g, "").toLowerCase();
  const exactColor =
    colors[colorToken] ??
    (/^#[\da-f]{6}$/i.test(colorToken) ? colorToken : undefined);
  const color =
    text.match(/#[\da-f]{6}\b/i)?.[0] ??
    Object.keys(colors)
      .sort((a, b) => b.length - a.length)
      .find((c) => new RegExp(c, "i").test(text));
  const isColor =
    !!exactColor ||
    /颜色|色彩|color/i.test(operation) ||
    (!value &&
      /改[成为]?\s*(红|蓝|黑|白|灰|绿|粉|紫|橙)色?[。.!！]*$/i.test(text));
  if (isColor)
    return {
      ...base,
      key,
      kind: "color",
      value:
        exactColor?.toUpperCase() ??
        (color
          ? (colors[color.toLowerCase()] ?? color).toUpperCase()
          : undefined),
    };
  if (object.type === "icon")
    return {
      ...base,
      key,
      kind: "icon",
      value: ["羽毛", "手提包", "平板", "显示器", "电池", "星形"].find((v) =>
        text.includes(v),
      ),
    };
  if (value && object.type === "text")
    return { ...base, key, kind: "text", value };
  return { ...base, key, kind: "wait", value: "等待补充具体改法" };
}
