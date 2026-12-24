import { artifactPartNames, type ArtifactPart } from "./artifact-parts";

export type ArtifactTarget<T> = {
  id: string;
  part: ArtifactPart;
  value: T;
  x?: number;
  // Sheet adapters can supply an A1 address without making it the row ID.
  address?: string;
};

type Reference = {
  address?: string;
  part: ArtifactPart;
  index?: number;
  position?: string;
};

// Adapters pass visible, editable objects in model reading order. A mounted
// preview, thumbnail or virtualized DOM subset must never affect numbering.
export function artifactTargets<T>(scope: string, items: ArtifactTarget<T>[]) {
  const byId = new Map<string, ArtifactTarget<T>>();
  const groups = new Map<ArtifactPart, ArtifactTarget<T>[]>();
  const ordinal = new Map<string, number>();
  for (const item of items) {
    if (!item.id || byId.has(item.id))
      throw new Error("Invalid target ID in " + scope);
    byId.set(item.id, item);
    const group = groups.get(item.part) ?? [];
    ordinal.set(item.id, group.push(item));
    groups.set(item.part, group);
  }
  function peers(part: ArtifactPart): readonly ArtifactTarget<T>[] {
    return groups.get(part) ?? [];
  }
  function label(id: string, english = false) {
    const item = byId.get(id);
    if (!item) return;
    const name = artifactPartNames[item.part][english ? 1 : 0];
    if (item.address) return name + " " + item.address;
    return peers(item.part).length > 1 ? name + " " + ordinal.get(id) : name;
  }
  function resolve(ref: Reference, selectedId?: string) {
    const group = peers(ref.part);
    if (ref.address) {
      const matches = group.filter(
        (item) => item.address?.toUpperCase() === ref.address,
      );
      return matches.length === 1 ? matches[0] : undefined;
    }
    if (ref.index !== undefined) return group[ref.index];
    if (ref.position === "last") return group.at(-1);
    if (ref.position) {
      const xs = [
        ...new Set(
          group.map((o) => o.x).filter((x): x is number => x !== undefined),
        ),
      ].sort((a, b) => a - b);
      const x =
        xs[
          ref.position === "left"
            ? 0
            : ref.position === "right"
              ? xs.length - 1
              : (xs.length - 1) / 2
        ];
      if (x === undefined) return;
      const column = group.filter((o) => o.x === x);
      return column.length === 1 ? column[0] : undefined;
    }
    if (group.length === 1) return group[0];
    const selected = selectedId && byId.get(selectedId);
    return selected && selected.part === ref.part ? selected : undefined;
  }
  return {
    scope,
    items,
    get: (id: string) => byId.get(id),
    peers,
    label,
    resolve,
  };
}
