import {
  validSemanticPlan,
  parameterWidgets,
  type SemanticRequest,
  type SemanticPlan,
  type SemanticAction,
} from "../../../packages/core/workbuddy-semantic";
import {
  guardedOperation,
  parseComponentReference,
  splitInstruction,
  readStyle,
} from "../../../packages/core/artifact-parts";
import {
  findOwner,
  ownerKey,
  slideTargets,
  slideValue,
  resolveSlideIntent,
  type LiveDeck,
  type SlideObject,
  type SlideIntent,
} from "../../../packages/core/live-deck";
import {
  parametersFor,
  isParameter,
  readParameter,
} from "../../../packages/core/slide-parameters";
import {
  editResultByName,
  type DocumentBinding,
} from "../../../packages/core/artifact-result-edit";
import type { DemoArtifact } from "../../../packages/core/workbuddy-demo-generation";

type Candidate = SemanticRequest["targets"][number] & {
  key: string;
  truncated?: boolean;
};
const clarify = "请指定要修改的对象和改法";
async function understand(
  artifact: SemanticRequest["artifact"],
  text: string,
  current: number,
  native: string,
  candidates: Candidate[],
  signal: AbortSignal,
  voice = false,
): Promise<SemanticPlan | undefined> {
  const { operation, replacement, literal } = splitInstruction(text);
  const style =
    !literal &&
    !guardedOperation(operation) &&
    !parseComponentReference(operation)
      ? readStyle(operation, replacement)
      : undefined;
  const styleValue =
    style?.kind === "color"
      ? style.patch.color
      : style?.kind === "font"
        ? style.patch.fontFamily
        : undefined;
  // A color/font may be known locally even when only a description identifies
  // the target. Keep this value in the browser and ask only for its owner.
  if (
    style &&
    styleValue &&
    /^(unknown|error|wait|next|font|color)(@\d+)?$/.test(native)
  ) {
    native = style.kind + "@" + (native.split("@")[1] ?? "none");
  }
  const request: SemanticRequest = {
    artifact,
    ...(voice ? { voice: true as const } : {}),
    text,
    current,
    native,
    targets: candidates.map(({ page, label, text, selected, widgets }) => ({
      page,
      label,
      text,
      selected,
      widgets,
    })),
  };
  if (request.targets.length > 400 || text.length > 5000)
    throw Error("请缩小编辑范围后重试");
  const response = await fetch("/api/workbuddy-demo/interpret", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal,
  });
  if (!response.ok) {
    if (response.status === 504) throw Error("请稍后重试，GPT 响应超时，原文已保留");
    throw Error("GPT 暂时不可用");
  }
  const plan = await response.json();
  if (plan?.route === "offline") return;
  if (!validSemanticPlan(plan, request)) throw Error(clarify);
  if (plan.target !== undefined) {
    if (!styleValue || !style || style.kind === "style") throw Error(clarify);
    return {
      route: "edit",
      actions: [{ target: plan.target, kind: style.kind, value: styleValue }],
    };
  }
  // The generative fallback can spell the same color differently from the
  // control library. Preserve the literal style on both paths.
  if (
    styleValue &&
    style &&
    plan.route === "edit" &&
    plan.actions.length === 1 &&
    plan.actions[0].kind === style.kind
  ) {
    return {
      route: "edit",
      actions: [{ ...plan.actions[0], value: styleValue }],
    };
  }
  return plan;
}

function componentCommand(label: string, a: SemanticAction) {
  if (a.kind === "locate") return label;
  if (a.kind === "text") return label + "改成「" + a.value + "」";
  if (a.kind === "color" || a.kind === "font") return label + "改为" + a.value;
  return label + "的" + a.kind + "调整为" + a.value;
}

function supportsFont(object: SlideObject) {
  return object.type === "text" || !!slideValue(object).flowNodes?.length;
}

function hasStyleValue(hint: SlideIntent) {
  return !!(hint.value || hint.stylePatch?.color || hint.stylePatch?.fontFamily);
}

export async function slideSemantics(
  raw: string,
  deck: LiveDeck,
  fallback: string,
  selection: string[],
  hints: SlideIntent[],
  signal: AbortSignal,
  voice = false,
) {
  const current =
    deck.pages.findIndex((p) => p.id === fallback.split("/")[0]) + 1;
  const candidates: Candidate[] = [];
  deck.pages.forEach((page, i) => {
    if (
      i + 1 !== current &&
      !hints.some((h) => h.explicitPage && h.pageId === page.id)
    )
      return;
    const registry = slideTargets(page);
    for (const { id, value } of registry.items) {
      const key = ownerKey(page.id, id);
      candidates.push({
        key,
        page: i + 1,
        label: registry.label(id)!,
        widgets:
          id === "notes"
            ? []
            : [
                ...parametersFor(value).map((k) => parameterWidgets[k]),
                ...(supportsFont(value) ? ["font" as const] : []),
                ...(value.type === "icon" ? ["icon" as const] : []),
                "color",
              ],
        text: slideValue(value).text?.slice(0, 1000) ?? "",
        truncated: (slideValue(value).text?.length ?? 0) > 1000,
        selected: selection.length ? selection.includes(key) : key === fallback,
      });
    }
  });
  const plan = await understand(
    deck.pages[0]?.prototype ? "prototype" : "slides",
    raw,
    current,
    hints
      .map((h) => {
        if (!h.key || h.group || h.ownerKeys) return h.kind;
        const index = candidates.findIndex((t) => t.key === h.key);
        return index < 0 ? h.kind : (h.plainRewrite ? "rewrite" : h.kind) + "@" + index;
      })
      .join(","),
    candidates,
    signal,
    voice,
  );
  if (!plan || plan.route === "native") return;
  const rewrite = hints.length === 1 && hints[0].plainRewrite ? hints[0] : undefined;
  if (rewrite && (plan.actions.length !== 1 || plan.actions[0].kind !== "text" ||
      candidates[plan.actions[0].target]?.key !== rewrite.key)) throw Error(clarify);
  // Keep the existing material/confirmation paths, group invariants and explicit literals.
  const { operation, literal } = splitInstruction(raw);
  // A recognized style only settles the value. A description may
  // identify a different object than the one under the pointer.
  const styleHint =
    hints.length === 1 &&
    !hints[0].explicitTarget &&
    !hints[0].ownerKeys &&
    !hints[0].group &&
    (hints[0].kind === "color" || hints[0].kind === "font") &&
    hasStyleValue(hints[0])
      ? hints[0]
      : undefined;
  if (
    !styleHint &&
    hints.every(
      (h) =>
        ["color", "style", "font"].includes(h.kind) &&
        hasStyleValue(h),
    )
  )
    return;
  if (
    guardedOperation(operation) ||
    literal ||
    hints.some(
      (h) =>
        h.ownerKeys ||
        h.group ||
        [
          "navigate",
          "add-page",
          "scan",
          "sketch",
          "file",
          "capture",
          "delete",
          "icon",
        ].includes(h.kind),
    )
  )
    return;
  // A named parameter on a bound object already has a safe local action.
  // Do not turn "透明一点" into invented percentages or lose explicit values.
  const local = hints.length === 1 ? hints[0] : undefined;
  if (
    local?.key &&
    isParameter(local.kind) &&
    (local.explicitTarget || local.key === fallback) &&
    (plan.route === "clarify" ||
      (plan.actions.length === 1 &&
        candidates[plan.actions[0].target]?.key === local.key &&
        (plan.actions[0].kind === "locate" ||
          plan.actions[0].kind === parameterWidgets[local.kind])))
  )
    return;
  if (plan.route !== "edit") throw Error(clarify);
  return plan.actions.map((a) => {
    const target = candidates[a.target];
    const page = deck.pages[target.page - 1];
    const hint = hints.length === 1 ? hints[0] : undefined;
    if (hint?.explicitPage && hint.pageId !== page.id) throw Error(clarify);
    if (hint?.explicitTarget && hint.key && hint.key !== target.key)
      throw Error(clarify);
    if (
      hint?.kind === "wait" &&
      /没有这一页|序号|对象已变化/.test(hint.value ?? "")
    )
      throw Error(clarify);
    if (a.kind === "text" && target.truncated)
      throw Error("请先选择较短的文字再改写");
    if (styleHint) {
      if (plan.actions.length !== 1 || styleHint.kind !== a.kind || !a.value)
        throw Error(clarify);
      const object = findOwner(deck, target.key).object;
      if (
        !object ||
        object.id === "notes" ||
        (a.kind === "font" && !supportsFont(object))
      )
        throw Error(clarify);
      return {
        ...styleHint,
        key: target.key,
        pageId: page.id,
        explicitTarget: true,
        explicitPage: target.page !== current,
      };
    }
    if (a.kind === "locate") {
      return {
        kind: "locate",
        key: target.key,
        pageId: page.id,
        explicitPage: target.page !== current,
        explicitTarget: true,
      } satisfies SlideIntent;
    }
    if (!a.value) {
      const object = findOwner(deck, target.key).object;
      if (!object || object.id === "notes") throw Error(clarify);
      const kind =
        a.kind === "color" || a.kind === "font" || a.kind === "icon"
          ? a.kind
          : readParameter(a.kind)?.kind;
      if (
        !kind ||
        (isParameter(kind) && !parametersFor(object).includes(kind)) ||
        (kind === "font" && !supportsFont(object)) ||
        (kind === "icon" && object.type !== "icon")
      )
        throw Error(clarify);
      return {
        kind,
        key: target.key,
        pageId: page.id,
        explicitPage: target.page !== current,
        explicitTarget: true,
      } satisfies SlideIntent;
    }
    const intent = resolveSlideIntent(
      componentCommand(target.label, a),
      deck,
      target.key,
    );
    if (
      intent.key !== target.key ||
      intent.pageId !== page.id ||
      (intent.kind !== a.kind &&
        !(
          isParameter(intent.kind) &&
          intent.parameter !== undefined &&
          readParameter(a.kind)?.kind === intent.kind
        )) ||
      (a.kind === "text" && intent.value !== a.value) ||
      (a.kind === "font" && !intent.stylePatch?.fontFamily)
    )
      throw Error(clarify);
    return {
      ...intent,
      explicitPage: page.id !== fallback.split("/")[0],
      explicitTarget: true,
    };
  });
}

export async function documentSemantics(
  artifact: DemoArtifact,
  raw: string,
  binding: DocumentBinding,
  signal: AbortSignal,
) {
  const local = editResultByName(artifact, raw, binding);
  const candidates = binding.targets.items.map(({ id, value }) => ({
    page: 1,
    key: id,
    label: binding.targets.label(id)!,
    text: value.unit.text.slice(0, 2000),
    selected: id === binding.pointedId,
  }));
  const localKey =
    local &&
    ("locate" in local
      ? local.locate
      : "next" in local
        ? local.targetId
        : undefined);
  const localIndex = candidates.findIndex((t) => t.key === localKey);
  const plan = await understand(
    "document",
    raw,
    1,
    local
      ? Object.keys(local)[0] + (localIndex < 0 ? "" : "@" + localIndex)
      : "unknown",
    candidates,
    signal,
  );
  if (!plan) return local;
  if (local && "error" in local && /原对象已变化|序号/.test(local.error))
    return local;
  if (plan.route === "native") return local ?? { error: clarify };
  const { operation, literal, replacement } = splitInstruction(raw);
  if (guardedOperation(operation)) return local ?? { error: clarify };
  const style = readStyle(operation, replacement, literal);
  const rebindStyle =
    !parseComponentReference(operation) &&
    style &&
    (style.kind === "color" || style.kind === "font") &&
    plan.route === "edit" &&
    plan.actions[0]?.kind === style.kind &&
    !!(style.patch.color ?? style.patch.fontFamily);
  if (
    literal ||
    (local && "next" in local && (!local.targetId || (style && !rebindStyle)))
  )
    return local;
  if (plan.route === "generate" && !local) return;
  if (plan.route !== "edit") return { error: clarify };
  const a = plan.actions[0],
    target = candidates[a.target];
  if (
    a.kind === "text" &&
    binding.targets.items[a.target].value.unit.text.length > 2000
  )
    return { error: "请先选择较短的文字再改写" };
  const edit = editResultByName(
    artifact,
    componentCommand(target.label, a),
    binding,
  );
  if (
    !edit ||
    ("next" in edit &&
      edit.next.kind === "document" &&
      a.kind !== "text" &&
      edit.next.markdown !==
        (artifact.kind === "document" ? artifact.markdown : "")) ||
    ("next" in edit && edit.targetId !== target.key) ||
    ("locate" in edit && edit.locate !== target.key) ||
    (!rebindStyle && local && "next" in local && local.targetId !== target.key)
  )
    return { error: clarify };
  return edit;
}
