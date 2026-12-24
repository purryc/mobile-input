type Rect = Pick<DOMRect, "left" | "top" | "right" | "bottom">;
const gap = 6, inset = 8, cell = 8;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// A slide text layer can include a large empty area to the right of its last
// glyph. Select text nodes, not their full-width flex wrappers.
export function contentRects(node: Element): Rect[] {
  const frame = node.getBoundingClientRect();
  if (!node.matches('.ld-text:not([data-component="button"],[data-component="input"])')) return [frame];
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const clip = node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth;
  const range = document.createRange();
  const runs: Rect[] = [];
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    if (!text.textContent?.trim() || text.parentElement?.closest('[aria-hidden="true"]')) continue;
    range.selectNodeContents(text);
    for (const r of Array.from(range.getClientRects())) {
      if (!r.width || !r.height) continue;
      if (!clip) runs.push(r);
      else {
        const left = Math.max(frame.left, r.left), right = Math.min(frame.right, r.right);
        const top = Math.max(frame.top, r.top), bottom = Math.min(frame.bottom, r.bottom);
        if (left < right && top < bottom) runs.push({left, right, top, bottom});
      }
    }
  }
  return runs.length ? runs : [frame];
}

export function contentBounds(nodes: Element[]) {
  return nodes.flatMap(contentRects).reduce((a, b) => ({
    left: Math.min(a.left, b.left), right: Math.max(a.right, b.right),
    top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom),
  }));
}

// Only neighbouring text is a soft obstacle. Count each occupied cell once,
// even where two lines of text overlap. Hard limits use unrounded coordinates.
function textGrid(area: DOMRect, lines: Rect[]) {
  const cols = Math.ceil(area.width / cell), rows = Math.ceil(area.height / cell);
  const occupied = new Uint8Array(cols * rows);
  function scan(rect: Rect, mark = false) {
    const x0 = Math.max(0, Math.floor((rect.left - area.left) / cell));
    const x1 = Math.min(cols, Math.ceil((rect.right - area.left) / cell));
    const y0 = Math.max(0, Math.floor((rect.top - area.top) / cell));
    const y1 = Math.min(rows, Math.ceil((rect.bottom - area.top) / cell));
    let count = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const index = y * cols + x;
        if (mark) occupied[index] = 1;
        else count += occupied[index];
      }
    }
    return count;
  }
  lines.forEach(line => scan(line, true));
  return scan;
}

export function placeMouseChip(
  area: DOMRect, box: Rect, width: number, row: DOMRect, bodyHeight: number,
  lines: Rect[], steps?: Rect, point?: {x: number; y: number},
) {
  const x0 = area.left + inset, x1 = area.right - inset;
  const y0 = area.top + inset, y1 = area.bottom - inset;
  const h = row.height, w = Math.min(row.width, width);
  const at = point && point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom
    ? point : {x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2};
  const count = textGrid(area, lines);
  const candidates: {left:number; top:number; alignEnd:boolean; above:number; below:number; blocked:number; side:boolean}[] = [];
  function add(left: number, top: number, side: "right" | "left" | "above" | "below") {
    if (left < x0 || left + width > x1 || top < y0 || top + h > y1) return;
    let above = side === "below" ? 0 : top - y0;
    let below = side === "above" ? 0 : y1 - top - h;
    if (steps && left < steps.right + gap && left + width > steps.left - gap) {
      if (top >= steps.bottom + gap) above = Math.min(above, top - steps.bottom - gap);
      else if (top + h <= steps.top - gap) below = Math.min(below, steps.top - gap - top - h);
      else return;
    }
    const alignEnd = side === "left";
    const x = alignEnd ? left + width - w : left;
    const blocked = count({left:x, right:x+w, top, bottom:top+h});
    candidates.push({left, top, alignEnd, above, below, blocked, side:side==="right" || side==="left"});
  }
  // Search from the pointer (or content centre) outwards on each edge.
  // Side and anchor never depend on whether the widget has mounted.
  const mid = clamp(at.y - h/2, y0, y1-h);
  for (const side of ["right", "left"] as const) {
    const left = side === "right" ? box.right + gap : box.left - gap - width;
    add(left, mid, side);
    for (let d = cell; d < Math.min(area.height, box.bottom - box.top); d += cell) {
      if (mid - d >= box.top) add(left, mid - d, side);
      if (mid + d + h <= box.bottom) add(left, mid + d, side);
    }
  }
  // A centred fallback can run into the history column. Try the other
  // end of the same edge before shortening the widget.
  for (const origin of [at.x - w/2, box.left, box.right - width]) {
    const x = clamp(origin, x0, x1-width);
    add(x, box.bottom + gap, "below");
    add(x, box.top - gap - h, "above");
  }
  // In an extremely tight split view the target may fill the stage.
  // Keep the control reachable even when all four edges are unavailable.
  if (!candidates.length) {
    const top = clamp((steps?.bottom ?? y0) + gap, y0, y1-h);
    candidates.push({left:x0, top, alignEnd:false, above:0, below:y1-top-h, blocked:0, side:false});
  }
  // Reserve at least one usable scrolling region even while collapsed.
  const room = (c:typeof candidates[number]) => Math.max(c.above,c.below);
  const usable = candidates.filter(c => room(c) >= 140 + inset);
  const sides = usable.filter(c => c.side);
  const pool = sides.length ? sides : usable;
  const best = pool.length ? pool.reduce((a,b) => b.blocked < a.blocked ? b : a)
    : candidates.reduce((a,b) => room(b) > room(a) ? b : a);
  const {left, top, alignEnd, above, below} = best;
  const up = below < bodyHeight + inset && above > below;
  // Keep the panel connected to the chip. Slide only the panel outwards
  // in grid increments if this exposes more of the neighbouring text.
  let offset = 0;
  if (best.side && bodyHeight > 0) {
    const y = up ? top - inset : top + h + inset;
    const start = up ? Math.max(y-bodyHeight,top-above) : y;
    const end = up ? y : Math.min(y+bodyHeight,top+h+below);
    let min = count({left, right:left+width, top:start, bottom:end});
    for (let d=cell; min && d<=w-inset; d+=cell) {
      const x = left + (alignEnd ? -d : d);
      if (x < x0 || x+width > x1) break;
      if (steps && x < steps.right+gap && x+width > steps.left-gap && start < steps.bottom+gap && end > steps.top-gap) break;
      const n = count({left:x,right:x+width,top:start,bottom:end});
      if (n < min) { min=n; offset=x-left; }
    }
  }
  return {
    left, top, width, alignEnd, offset, maxHeight:h + (up ? above : below),
    flexDirection: up ? "column-reverse" as const : undefined,
    transform: up ? `translateY(calc(-100% + ${h}px))` : undefined,
  };
}
