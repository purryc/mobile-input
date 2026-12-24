// Only numbered objects go to the planner. Stable IDs, versions and mutations stay in the client.
export const parameterWidgets = {
  "font-size": "字号", angle: "角度", opacity: "透明度", spacing: "字间距",
  "corner-radius": "圆角", "stroke-width": "线宽", size: "尺寸",
} as const satisfies Record<import("@mobile-input/controls/parameter-presets").ParameterKind,string>;
export const widgetNames = ["color","font","icon", ...Object.values(parameterWidgets)] as const;
export type WidgetName = (typeof widgetNames)[number];
export const operations = ["text","locate","delete","navigate","add-page","scan","capture","gallery",
  "file","sketch","extend-sketch","flow", ...widgetNames] as const;
export type Operation = (typeof operations)[number];
export type SemanticRequest = {
  artifact: "slides" | "document" | "prototype";
  voice?: true;
  text: string;
  current: number;
  targets: {
    page: number;
    label: string;
    text: string;
    selected: boolean;
    allowed: Operation[];
    context?: string;
  }[];
};
export type SemanticAction = {
  target: number;
  others?: number[];
  kind: Operation;
  value: string;
};
export type SemanticPlan = {
  route: "edit" | "clarify" | "generate";
  correction?: boolean;
  clarification?: string;
  incomplete?: boolean;
  actions: SemanticAction[];
};
export const iconChoices = ["羽毛","手提包","平板","显示器","电池","星形","连接"];
const numeric = /^(?:delta:)?-?\d{1,4}(?:\.\d{1,2})?$/;
function validValue({kind,value}: SemanticAction, doc: boolean) {
  if (typeof value !== "string" || /[\r\n\0]/.test(value)) return false;
  if (kind === "text") return !!value.trim() && value.length <= 2000;
  if (kind === "flow") {
    const nodes = value.split("→");
    return nodes.length >= 2 && nodes.length <= 6 && nodes.every(n => n.trim() && Array.from(n.trim()).length <= 10);
  }
  if (!value) return !doc || kind === "locate" || kind === "delete";
  switch(kind) {
    case "color": return /^#[a-fA-F0-9]{6}$/.test(value);
    case "font": return /^[a-zA-Z\u4e00-\u9fff0-9 -]{1,60}$/.test(value) && !!value.trim();
    case "icon": return iconChoices.includes(value);
    case "file": return value === "descriptions";
    case "scan": return value === "new";
    case "sketch": return value === "open";
    case "尺寸": return /^(?:[1-9]\d{0,3}(?:x[1-9]\d{0,3})?|height:[1-9]\d{0,3}|scale:\d{1,3}(?:\.\d{1,3})?)$/.test(value);
    default: return Object.values<string>(parameterWidgets).includes(kind) && numeric.test(value);
  }
}
export function validSemanticPlan(plan: SemanticPlan, request: SemanticRequest): boolean {
  const doc = request.artifact === "document";
  if (!plan || typeof plan !== "object" || !["edit","clarify","generate"].includes(plan.route) || "target" in plan ||
      (plan.incomplete !== undefined && (typeof plan.incomplete !== "boolean" || (plan.incomplete && plan.route!=="clarify"))) ||
      (plan.clarification !== undefined && (typeof plan.clarification !== "string" ||
        plan.clarification.length>120 || /[\r\n\0]/.test(plan.clarification) ||
        (plan.route !== "clarify" && plan.clarification !== ""))) ||
      (plan.correction !== undefined && typeof plan.correction !== "boolean") ||
      (!doc && plan.route === "generate") || !Array.isArray(plan.actions) ||
      plan.actions.length > (doc ? 2 : 10) || (plan.route === "edit") !== !!plan.actions.length) return false;
  if (doc && plan.actions.length === 2) {
    const [x,y] = plan.actions;
    if (!x || !y || x.target !== y.target || !["color","font"].includes(x.kind) ||
        !["color","font"].includes(y.kind) || x.kind === y.kind) return false;
  }
  return plan.actions.every(a => {
    if (!a || !operations.includes(a.kind) || !validValue(a,doc) ||
        (a.others !== undefined && !Array.isArray(a.others))) return false;
    const ids = [a.target,...(a.others ?? [])];
    if (new Set(ids).size !== ids.length || ids.length > request.targets.length ||
        !ids.every(i=>Number.isInteger(i) && request.targets[i]?.allowed.includes(a.kind))) return false;
    if (doc) return ids.length === 1 && ["text","locate","delete","color","font"].includes(a.kind);
    if (["add-page","navigate","extend-sketch"].includes(a.kind) && plan.actions.length !== 1) return false;
    return ids.length === 1 || ["locate","delete","file","color","font",...Object.values(parameterWidgets)].includes(a.kind);
  });
}
