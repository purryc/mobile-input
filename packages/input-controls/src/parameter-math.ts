export interface Scale {min: number; max: number; step: number}
export interface SizeValue {width: number; height: number; locked: boolean}

/** Snap to the scale starting at min. Never create a final tick above max. */
export function snapParameter(value: number, min: number, max: number, step: number) {
  const last = Math.floor((max - min) / step + 1e-9);
  const tick = Math.max(0, Math.min(last, Math.round((value - min) / step + 1e-9)));
  // Eliminate decimal artefacts such as 0.30000000000000004 in labels and callbacks.
  return Math.min(max, Number((min + tick * step).toPrecision(14)));
}

/** Each linked slider spans only the values that also keep its partner in range. */
export function linkedRange(axis: 'width' | 'height', widthOverHeight: number, {min, max, step}: Scale) {
  const ratio = axis === 'width' ? widthOverHeight : 1 / widthOverHeight;
  const snap = (n: number) => snapParameter(n, min, max, step);
  return {min: snap(min * ratio), max: snap(snap(max) * ratio)};
}

/** Use the original locked ratio, never the last rounded pair. */
export function resizeParameter(size: SizeValue, axis: 'width' | 'height', next: number,
  widthOverHeight: number, {min, max, step}: Scale): SizeValue {
  const snap = (n: number) => snapParameter(n, min, max, step);
  if (!size.locked) return {...size, [axis]: snap(next)};
  const ratio = axis === 'width' ? widthOverHeight : 1 / widthOverHeight;
  const bounds = linkedRange(axis, widthOverHeight, {min, max, step});
  const primary = snapParameter(next, bounds.min, bounds.max, step);
  const secondary = snap(primary / ratio);
  return axis === 'width'
    ? {width: primary, height: secondary, locked: true}
    : {width: secondary, height: primary, locked: true};
}

export function wrapAngle(value: number) {
  return ((Math.round(value) % 360) + 360) % 360;
}

/** Track the arc from the grab point, retaining fractional motion between samples. */
export class AngleDrag {
  private last?: {x: number; y: number};
  private readonly dead: number;
  constructor(private value: number, radius: number) {
    this.dead = Math.max(12, radius * 0.32);
  }

  /** Coordinates are relative to the fixed centre. */
  move(x: number, y: number) {
    const from = this.last;
    this.last = Math.hypot(x, y) < this.dead ? undefined : {x, y};
    if (from && this.last) {
      // Sparse samples can jump over the centre without landing inside it.
      const dx = x - from.x, dy = y - from.y;
      const t = Math.max(0, Math.min(1, -(from.x * dx + from.y * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(from.x + t * dx, from.y + t * dy) >= this.dead) {
        const cross = from.x * y - from.y * x, dot = from.x * x + from.y * y;
        this.value += Math.atan2(cross, dot) * 180 / Math.PI;
      }
    }
    return wrapAngle(this.value);
  }
}
