import { parameterPresets, type ParameterKind } from "@mobile-input/controls/parameter-presets";
import { type SizeValue } from "@mobile-input/controls/parameter-math";
import type { SlideObject, SlideValue } from "./live-deck";

export type ParameterValue = number | SizeValue;
export const isParameter = (kind: string): kind is ParameterKind => Object.hasOwn(parameterPresets, kind);
export const parameterName = (kind: ParameterKind) => parameterPresets[kind].zh;
export function parametersFor(object: SlideObject): ParameterKind[] {
  if (object.id === "notes") return [];
  if (object.type === "background") return ["opacity"];
  if (object.component === "input" || object.component === "button") return ["font-size","spacing","opacity","angle","size","corner-radius","stroke-width"];
  if (object.type === "text") return ["font-size", "spacing", "opacity", "angle", "size"];
  if (object.role === "flow" && object.entries[object.index].value.flowNodes)
    return ["stroke-width", "opacity", "angle", "size"];
  return ["size", "corner-radius", "opacity", "angle", "stroke-width"];
}

export function currentParameter(object: SlideObject, kind: ParameterKind, v = object.entries[object.index].value): ParameterValue {
  const {width, height} = v.box;
  if (kind === "size") return {width: Math.round(width), height: Math.round(height), locked: v.sizeLocked ?? true};
  if (v[kind] !== undefined) return v[kind];
  switch (kind) {
    case "font-size": return object.size;
    case "opacity": return 100;
    case "angle": return 0;
    case "spacing": return object.style?.tracking ?? 0;
    case "corner-radius": return object.type === "icon" ? Math.round(Math.min(width,height)*.2) : 0;
    case "stroke-width": return object.type === "icon" ? 1.5 : v.flowNodes ? 3.5 : 0;
  }
}
export function parameterLabel(kind: ParameterKind, value: ParameterValue) {
  return typeof value === "number" ? value + parameterPresets[kind].unit : value.width + "×" + value.height;
}

// Sizes are in slide coordinates. Keep the old origin unless a larger box would run off the slide.
export function parameterPatch(object: SlideObject, kind: ParameterKind, value: ParameterValue): Partial<SlideValue> {
  if (JSON.stringify(currentParameter(object,kind)) === JSON.stringify(value)) return {};
  if (typeof value === "number") return {[kind]: value};
  const {box} = object.entries[object.index].value;
  const canvasWidth=object.canvasWidth??1280;
  const scale = Math.min(1,canvasWidth/value.width,720/value.height);
  const width = Math.max(1,Math.round(value.width*scale)), height = Math.max(1,Math.round(value.height*scale));
  return {sizeLocked:value.locked, box:{width, height, x:Math.min(box.x,canvasWidth-width), y:Math.min(box.y,720-height)}};
}
