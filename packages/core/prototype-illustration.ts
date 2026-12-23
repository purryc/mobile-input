import type { PrototypeArt } from "./workbuddy-prototype";

// Composition in a square with the focal subject centered so both crops work.
// Only built-in shapes and a hex color enter the SVG image.
export function illustration(motif: PrototypeArt["motif"], accent: string) {
  const ink = /^#[a-f0-9]{6}$/i.test(accent) ? accent : "#174c4c";
  const petals = Array.from(
    { length: 13 },
    (_, i) =>
      `<ellipse cx="0" cy="-103" rx="37" ry="106" transform="rotate(${(i * 360) / 13})"/>`,
  ).join("");
  const city = Array.from({ length: 19 }, (_, i) => {
    const h = 70 + ((i * 131) % 244);
    return `<path d="M${i * 45} 540v-${h}h42v${h}z" opacity="${0.46 + (i % 4) * 0.16}"/>`;
  }).join("");
  const scenes = {
    coffee: `<path d="M0 600L800 140V800H0Z" fill="#dab589"/><ellipse cx="355" cy="475" rx="269" ry="147" fill="#3e291e" opacity=".23"/>
 <ellipse cx="410" cy="445" rx="246" ry="136" fill="#fffaed"/><ellipse cx="410" cy="447" rx="191" ry="104" fill="#e5ddc9"/>
 <path d="M542 337C705 238 672 442 536 418" fill="none" stroke="${ink}" stroke-width="34"/>
 <path d="M214 316C220 607 570 627 580 316Z"/><ellipse cx="397" cy="316" rx="183" ry="94" fill="#fff2d4"/><ellipse cx="397" cy="321" rx="164" ry="80" fill="#904725"/>
 <path fill="#fff4da" d="M396 380C357 357 270 324 307 302Q338 285 392 315Q462 259 491 307Q509 338 396 380M397 303Q321 265 396 256Q470 265 397 303"/>
 <path d="M210 210Q78 225 80 30Q220 52 210 210M168 176Q-8 263 0 129Z"/>`,
    garden: `<path d="M154 800Q170 540 422 341Q310 610 400 800M358 725Q406 514 686 485Q657 686 358 725"/><g transform="translate(425 340)" fill="#ec602f">${petals}<circle r="64" fill="#ffda7d"/></g><g transform="translate(86 520) scale(.5)">${petals}<circle r="60" fill="#f4c848"/></g>`,
    orbit: `<circle cx="396" cy="393" r="218"/><circle cx="405" cy="404" r="148" fill="#ffe2a7"/><g fill="none" stroke="#e66835" stroke-width="9">${[0, 30, 60, 90, 120, 150].map((a) => `<ellipse cx="400" cy="400" rx="345" ry="82" transform="rotate(${a} 400 400)"/>`).join("")}</g>`,
    city: `<circle cx="510" cy="292" r="147" fill="#ef764c"/>${city}<path d="M0 540H800V800H0Z"/><path d="M0 673Q394 610 458 540H516Q442 679 76 800H0Z" fill="#efb862"/>`,
    trail: `<circle cx="504" cy="276" r="102" fill="#fa7945"/><path d="M0 357L201 214L470 430L702 251L800 332V800H0Z" opacity=".42"/><path d="M0 523L179 389L338 501L579 346L800 527V800H0Z" opacity=".74"/><path d="M0 438Q320 638 800 392V800H0Z"/><path fill="#f6c064" d="M510 463 Q167 540 436 597T212 800H541Q699 660 488 590T510 463"/>`,
  };
  const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800" fill="${ink}"><rect width="800" height="800" fill="#f4e7cd"/><rect width="800" height="800" opacity=".10"/>${scenes[motif]}</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(source);
}
