import { artifactTargets } from "./artifact-targets";
import {
  artifactPartNames,
  parseComponentEdit,
  parseComponentReference,
  guardedOperation,
  cleanScope,
  type ArtifactPart,
  type ArtifactStyle,
} from "./artifact-parts";
import { markdownUnits, type MarkdownUnit } from "./markdown-selection";
import type { DemoOutput } from "./workbuddy-demo-generation";

type DocumentOutput = Extract<DemoOutput, { kind: "document" }>;

export function markdownPart(unit: MarkdownUnit): ArtifactPart {
  if (unit.cell !== undefined) return "cell";
  if (unit.listItem) return "listItem";
  if (unit.heading === 1) return "title";
  if (unit.heading === 2) return "subtitle";
  return unit.heading ? "heading" : "body";
}

export function documentTargets(doc: DocumentOutput & { id?: string }) {
  const units = markdownUnits(doc.markdown);
  return artifactTargets(
    doc.id ?? "document",
    units.map((unit, i) => ({
      id: doc.blockIds?.[i] ?? "block-" + (i + 1),
      part: markdownPart(unit),
      x: unit.cell,
      value: { unit, i, style: doc.styles?.[i] },
    })),
  );
}

export type DocumentBinding = {
  targets: ReturnType<typeof documentTargets>;
  pointedId?: string;
};

// Preserve exact blocks across moves. In the remaining gaps a one-to-one
// replacement is an edit. A fresh insertion must never reuse a deleted ID.
export function updateMarkdown(
  doc: DocumentOutput,
  markdown: string,
  editedId?: string,
): DocumentOutput {
  const old = documentTargets(doc).items;
  const next = markdownUnits(markdown);
  const keys = new Map<string, number[]>();
  const key = (u: MarkdownUnit) => markdownPart(u) + ":" + u.text;
  const match = new Map<number, number>();
  const used = new Set<number>();
  function assign(i: number, j: number) {
    match.set(i, j);
    used.add(j);
  }
  if (editedId && next.length === old.length) {
    // An explicit block edit can make its value identical to a sibling.
    old.forEach((_, i) => assign(i, i));
  } else {
    for (let j = old.length - 1; j >= 0; j--) {
      const k = key(old[j].value.unit);
      const indices = keys.get(k) ?? [];
      indices.push(j);
      keys.set(k, indices);
    }
    next.forEach((u, i) => {
      const j = keys.get(key(u))?.pop();
      if (j !== undefined) assign(i, j);
    });
    const unmatched = old.map((_, j) => j).filter((j) => !used.has(j));
    if (unmatched.length === next.length - match.size) {
      let index = 0;
      next.forEach((u, i) => {
        if (match.has(i)) return;
        const j = unmatched[index++];
        if (old[j].part === markdownPart(u)) assign(i, j);
      });
    }
  }
  const styles: Record<number, ArtifactStyle> = {};
  const blockIds = next.map((_, i) => {
    const j = match.get(i);
    if (j === undefined) return crypto.randomUUID();
    const item = old[j];
    if (item.value.style) styles[i] = item.value.style;
    return item.id;
  });
  return { kind: "document", markdown, blockIds, styles };
}

type ResultEdit =
  | { next: DemoOutput; targetId?: string }
  | { error: string }
  | { locate: string }
  | { pickImage: true };
export function editResultByName(
  doc: DemoOutput,
  raw: string,
  binding?: DocumentBinding,
): ResultEdit | undefined {
  if (doc.kind === "slides" || doc.kind === "prototype") return;
  const pointed = binding?.pointedId
    ? binding.targets.get(binding.pointedId)
    : undefined;
  const ref =
    doc.kind === "document" &&
    !guardedOperation(raw) &&
    parseComponentReference(raw);
  const edit =
    parseComponentEdit(raw, pointed?.part) ??
    (ref && ref.noun === cleanScope(raw).replace(/\s/g, "").toLowerCase()
      ? { ...ref, kind: "locate" as const }
      : undefined);
  if (!edit) {
    if (doc.kind === "document" && !pointed && parseComponentEdit(raw, "body"))
      return { error: "请先点选或说出要修改的对象" };
    return;
  }
  const name = artifactPartNames[edit.part][0];
  if (doc.kind === "image") {
    if (edit.part !== "image" || (edit.index ?? 0) !== 0)
      return { error: "当前图片中没有独立的" + name + "组件" };
    if (edit.kind === "replace" || edit.kind === "text")
      return { pickImage: true };
    if (doc.hidden) return { error: "图片已删除，可撤销恢复" };
    if (edit.kind === "delete")
      return {
        next: { kind: "image", data: "", mime: doc.mime, hidden: true },
      };
    if (edit.kind !== "color") return { error: "图片没有可调整字体的文字" };
    if (!edit.patch.color) return { error: "请指定图片色调" };
    return {
      next: {
        kind: "image",
        data: doc.data,
        mime: doc.mime,
        tint: edit.patch.color,
      },
    };
  }
  const current = documentTargets(doc);
  const targets = binding?.targets ?? current;
  const target = targets.resolve(edit, binding?.pointedId);
  if (!target)
    return {
      error:
        targets.peers(edit.part).length > 1 && edit.index === undefined
          ? "请说出" + name + "的序号"
          : "这份文档没有对应的" + name,
    };
  return applyDocumentEdit(doc,targets,target.id,edit);
}

type DocumentEdit =
  | {kind:"locate" | "delete" | "replace"}
  | {kind:"text"; value:string}
  | {kind:"font" | "color" | "style"; patch:ArtifactStyle};

export function applyDocumentEdit(
  doc: DocumentOutput & {id?: string}, targets:DocumentBinding["targets"],
  id:string, edit:DocumentEdit
): ResultEdit {
  const target = targets.get(id);
  if (!target) return {error:"原对象已变化，请重新指定"};
  const name = artifactPartNames[target.part][0];
  const current = documentTargets(doc);
  const latest = current.get(target.id);
  if (
    current.scope !== targets.scope ||
    !latest ||
    latest.part !== target.part ||
    latest.value.unit.text !== target.value.unit.text ||
    JSON.stringify(latest.value.style) !== JSON.stringify(target.value.style)
  )
    return { error: "原对象已变化，请重新指向要修改的内容" };
  if (edit.kind === "locate") return { locate: latest.id };
  const { unit, i } = latest.value;
  const blockIds = current.items.map((item) => item.id);
  const text = doc.markdown;
  if (edit.kind === "delete") {
    const cell = unit.cell !== undefined;
    const start = cell
      ? unit.start
      : text.lastIndexOf("\n", unit.start - 1) + 1;
    const markdown =
      text.slice(0, start) + text.slice(unit.end + (cell ? 0 : 1));
    const styles: Record<number, ArtifactStyle> = {};
    for (const [key, style] of Object.entries(doc.styles ?? {})) {
      const n = Number(key);
      if (n !== i) styles[n > i && !cell ? n - 1 : n] = style;
    }
    if (!cell) blockIds.splice(i, 1);
    return { next: { kind: "document", markdown, styles, blockIds } };
  }
  if (edit.kind === "text") {
    const value =
      unit.cell === undefined ? edit.value : edit.value.replace(/\|/g, "\\|");
    return {
      targetId: latest.id,
      next: updateMarkdown(
        doc,
        text.slice(0, unit.start) + value + text.slice(unit.end),
        latest.id,
      ),
    };
  }
  if (edit.kind === "replace") return { error: "请说出新的" + name + "内容" };
  if (!("patch" in edit) || !Object.keys(edit.patch).length)
    return { error: "请指定具体的颜色或字体" };
  return {
    targetId: latest.id,
    next: {
      kind: "document",
      markdown: text,
      blockIds,
      styles: { ...doc.styles, [i]: { ...doc.styles?.[i], ...edit.patch } },
    },
  };
}
