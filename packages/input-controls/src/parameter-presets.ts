/** Defaults for the standalone widgets. Linear controls also accept host-defined ranges. */
export const parameterPresets = {
  opacity: {zh: '透明度', en: 'Opacity', initial: 80, min: 0, max: 100, step: 1, unit: '%'},
  'corner-radius': {zh: '圆角', en: 'Corner radius', initial: 12, min: 0, max: 100, step: 1, unit: 'px'},
  angle: {zh: '角度', en: 'Angle', initial: 45, min: 0, max: 359, step: 1, unit: '°'},
  'font-size': {zh: '字号', en: 'Font size', initial: 16, min: 8, max: 160, step: 1, unit: 'px'},
  spacing: {zh: '间距', en: 'Spacing', initial: 16, min: 0, max: 128, step: 1, unit: 'px'},
  'stroke-width': {zh: '线宽', en: 'Stroke width', initial: 2, min: 0.5, max: 40, step: 0.5, unit: 'px'},
  size: {zh: '尺寸', en: 'Size', initial: 320, initialHeight: 180, initialLocked: true, min: 1, max: 4096, step: 1, unit: 'px'},
} as const;

export type ParameterKind = keyof typeof parameterPresets;
