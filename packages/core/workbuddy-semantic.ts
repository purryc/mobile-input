// The model only sees numbered candidates. IDs, versions and effects stay local.
export type SemanticRequest = {
  artifact: "slides" | "document" | "prototype";
  voice?: true;
  text: string;
  current: number;
  native: string;
  targets: {
    page: number;
    label: string;
    text: string;
    selected: boolean;
    widgets?: WidgetName[];
  }[];
};
// Keep the model vocabulary independent of the localized chip captions.
export const parameterWidgets = {
  "font-size": "字号",
  angle: "角度",
  opacity: "透明度",
  spacing: "字间距",
  "corner-radius": "圆角",
  "stroke-width": "线宽",
  size: "尺寸",
} as const satisfies Record<
  import("@mobile-input/controls/parameter-presets").ParameterKind,
  string
>;
export const widgetNames = [
  "color",
  "font",
  "icon",
  ...Object.values(parameterWidgets),
] as const;
export type WidgetName = (typeof widgetNames)[number];
export const operations = ["text", "locate", ...widgetNames] as const;
export type SemanticAction = {
  target: number;
  kind: (typeof operations)[number];
  value: string;
};
export type SemanticPlan = {
  route: "native" | "edit" | "clarify" | "generate";
  // Only a validated, locally parsed single style can be rebound.
  target?: number;
  actions: SemanticAction[];
};
export function validSemanticPlan(
  plan: SemanticPlan,
  request: SemanticRequest,
): boolean {
  return (
    !!plan &&
    ["native", "edit", "clarify", "generate"].includes(plan.route) &&
    (plan.route !== "generate" || request.artifact === "document") &&
    (plan.target === undefined ||
      (plan.route === "native" &&
        /^(color|font)@(none|\d+)$/.test(request.native) &&
        Number.isInteger(plan.target) &&
        !!request.targets[plan.target])) &&
    Array.isArray(plan.actions) &&
    plan.actions.length <= (request.artifact !== "document" ? 10 : 1) &&
    (plan.route === "edit"
      ? plan.actions.length > 0
      : plan.actions.length === 0) &&
    plan.actions.every(
      (a) =>
        a &&
        Number.isInteger(a.target) &&
        !!request.targets[a.target] &&
        operations.includes(a.kind) &&
        typeof a.value === "string" &&
        ((request.artifact !== "document" &&
          a.kind !== "text" &&
          a.kind !== "locate" &&
          (request.targets[a.target].widgets?.includes(a.kind) ?? true) &&
          a.value === "") ||
          (a.kind === "locate"
            ? !a.value
            : a.kind === "text"
              ? !!a.value.trim() &&
                a.value.length <= 2000 &&
                !/[\r\n]/.test(a.value)
              : a.kind === "color"
                ? /^#[a-fA-F0-9]{6}$/.test(a.value)
                : a.kind === "font"
                  ? /^[a-zA-Z\u4e00-\u9fff ]{1,40}$/.test(a.value)
                  : request.artifact !== "document" &&
                    a.kind !== "icon" &&
                    /^-?\d{1,4}(\.\d{1,2})?$/.test(a.value))),
    )
  );
}
