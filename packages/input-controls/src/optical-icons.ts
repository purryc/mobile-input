// SVG artwork from the supplied Lumina Icons.tsx. All markup is constant.
const artwork: Record<string,string> = {
  scanner: `<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M7.5 16.75H5.25C4.14543 16.75 3.25 15.8546 3.25 14.75V5.25C3.25 4.14543 4.14543 3.25 5.25 3.25H10.5858C10.9836 3.25 11.3651 3.40804 11.6464 3.68934L14.5607 6.60355C14.842 6.88486 15 7.26639 15 7.66421V8.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path><path d="M11 3.5V6.25C11 6.80228 11.4477 7.25 12 7.25H14.75" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"></path><circle cx="13.25" cy="13.5" r="3.25" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-dasharray="2.3 2.3"></circle></svg>`,
  duration: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10.5" r="6.25" stroke="currentColor" stroke-width="1.45"></circle><path d="M10 7.2V10.6L12.3 12" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"></path><path d="M8 2.5H12" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"></path></svg>`,
  sketch: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3.5 14.5C5.2 11.2 7.6 10.6 9.5 12.2C11.1 13.5 13 13.2 15.8 9.2" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"></path><path d="M12.6 4.1L15.9 7.4L9.2 14.1L5.8 14.4L6.1 11L12.6 4.1Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" opacity="0.82"></path></svg>`,
  document: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 3.25H11.2L15 7.05V14.75C15 15.85 14.1 16.75 13 16.75H5.5C4.4 16.75 3.5 15.85 3.5 14.75V5.25C3.5 4.15 4.4 3.25 5.5 3.25Z" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"></path><path d="M11 3.5V7H14.5" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" opacity="0.7"></path><path d="M6.5 10.75H12M6.5 13.5H10.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"></path></svg>`,
  photo: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="3.25" y="4" width="13.5" height="12" rx="2.5" stroke="currentColor" stroke-width="1.45"></rect><circle cx="7.4" cy="8" r="1.25" fill="currentColor" opacity="0.85"></circle><path d="M4.2 14L8.1 10.6C8.6 10.2 9.3 10.2 9.8 10.6L11.6 12.2L13.4 10.7C13.9 10.3 14.6 10.3 15.1 10.7L16.3 11.8" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"></path></svg>`,
  palette: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3.25C6.2 3.25 3.25 6.1 3.25 9.8C3.25 13.45 6.15 16.5 9.85 16.5C10.95 16.5 11.7 15.85 11.7 14.9C11.7 14.4 11.45 14 11.45 13.55C11.45 12.95 11.95 12.5 12.6 12.5H14.15C15.65 12.5 16.75 11.4 16.75 9.9C16.75 6.1 13.75 3.25 10 3.25Z" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"></path><circle cx="7.1" cy="8.4" r="0.95" fill="currentColor"></circle><circle cx="10.2" cy="6.8" r="0.95" fill="currentColor"></circle><circle cx="13.2" cy="8.4" r="0.95" fill="currentColor"></circle></svg>`,
  font: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 5.5V4.25H15.5V5.5M10 4.5V15.75M7.5 15.75H12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>`,
  expert: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="7.1" r="2.85" stroke="currentColor" stroke-width="1.45"></circle><path d="M4.75 16C5.3 13.3 7.35 11.9 10 11.9C12.65 11.9 14.7 13.3 15.25 16" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"></path></svg>`,
  skill: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 15.5L13.5 6.5M11.6 4.6L15.4 8.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path><path d="M14.5 3.5L15 4.9L16.4 5.4L15 5.9L14.5 7.3L14 5.9L12.6 5.4L14 4.9L14.5 3.5Z" fill="currentColor"></path></svg>`,
  link: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M8.4 11.6L11.6 8.4M7.2 8.2L5.5 9.9C4.4 11 4.4 12.8 5.5 13.9L6.1 14.5C7.2 15.6 9 15.6 10.1 14.5L11.8 12.8M12.8 11.8L14.5 10.1C15.6 9 15.6 7.2 14.5 6.1L13.9 5.5C12.8 4.4 11 4.4 9.9 5.5L8.2 7.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"></path></svg>`,
  capture: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3.75 7.2V5.4C3.75 4.49 4.49 3.75 5.4 3.75H7.2M12.8 3.75H14.6C15.51 3.75 16.25 4.49 16.25 5.4V7.2M16.25 12.8V14.6C16.25 15.51 15.51 16.25 14.6 16.25H12.8M7.2 16.25H5.4C4.49 16.25 3.75 15.51 3.75 14.6V12.8" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"></path><rect x="7.25" y="7.25" width="5.5" height="5.5" rx="1.2" stroke="currentColor" stroke-width="1.35"></rect></svg>`,
  star: `<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="LUMINA_STAR" x1="2" y1="3" x2="18" y2="17" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#22B8FF"></stop><stop offset="52%" stop-color="#568DFF"></stop><stop offset="100%" stop-color="#9C84FF"></stop></linearGradient></defs><path d="M8.75 3.1C9.02 6.08 10.67 7.73 13.65 8C10.67 8.27 9.02 9.92 8.75 12.9C8.48 9.92 6.83 8.27 3.85 8C6.83 7.73 8.48 6.08 8.75 3.1Z" stroke="url(#LUMINA_STAR)" stroke-width="1.35" stroke-linejoin="round" fill="url(#LUMINA_STAR)" fill-opacity="0.14"></path><path d="M15.3 11.4C15.44 12.78 16.22 13.56 17.6 13.7C16.22 13.84 15.44 14.62 15.3 16C15.16 14.62 14.38 13.84 13 13.7C14.38 13.56 15.16 12.78 15.3 11.4Z" fill="url(#LUMINA_STAR)" fill-opacity="0.88"></path></svg>`,
  plus: `<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M8 3.25V12.75M3.25 8H12.75" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path></svg>`,
  close: `<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M4.25 4.25L11.75 11.75M11.75 4.25L4.25 11.75" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"></path></svg>`,
};

// Single stroke artwork shared by all three Chip states.
export const parameterPaths = {
  opacity: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 3v18m3-16v14m3-12v10',
  'corner-radius': 'M4 20V11a7 7 0 0 1 7-7h9M4 4v.1M10 20h.1M16 20h.1M20 10h.1M20 16h.1',
  angle: 'M20 10a8 8 0 1 0-.6 6M20 4v6h-6M12 8v4l3 2',
  'font-size': 'M2 19 8 5l6 14M4 14h8M16 12q5-2 5 2v5M21 15h-3a2 2 0 0 0 0 4q3 0 3-2',
  spacing: 'M3 4v16M21 4v16M7 12h10m-7-3-3 3 3 3m4-6 3 3-3 3',
  'stroke-width': 'M4 5h16M4 11h16M4 12h16M4 17h16M4 18h16M4 19h16',
  size: 'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5M4 20 20 4',
};
for (const [kind, d] of Object.entries(parameterPaths)) {
  artwork[kind] = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="${d}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

let sequence = 0;
export function opticalIcon(kind: string, className: string): SVGSVGElement {
  const template = document.createElement('template');
  const shape = Object.hasOwn(artwork, kind) ? artwork[kind] : artwork.document;
  template.innerHTML = kind === 'star' ? shape.replaceAll('LUMINA_STAR', 'ic-optical-star-' + ++sequence) : shape;
  const icon = template.content.firstElementChild as SVGSVGElement;
  icon.setAttribute('class', className);
  return icon;
}
