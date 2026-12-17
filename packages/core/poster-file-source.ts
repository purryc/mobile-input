import {featureRows, posterTargets, type Poster, type PosterTarget} from './workbuddy-poster';

export type CaptionTarget = (typeof featureRows)[number]['caption'];
export type SourcedCaption = {target: CaptionTarget; text: string; evidence: string; description?: string};

export function sellingPointFileTargets(raw: string, poster: Poster, selected?: PosterTarget): CaptionTarget[] {
  if (!/文件|文档|资料|\b(?:file|document)\b/i.test(raw) ||
      !/根据|参考|依据|读取|提取|更新|替换|改|\b(?:from|using|based on|update|replace)\b/i.test(raw) ||
      /(?:不要|不用|无需).{0,6}(?:文件|文档|资料)|(?:don't|do not)\s+use/i.test(raw)) return [];
  const named = posterTargets(raw, poster);
  const captions = named.filter((target): target is CaptionTarget => /^caption[123]$/.test(target));
  if (captions.length) return captions;
  if (!named.length && selected && /^caption[123]$/.test(selected)) return [selected as CaptionTarget];
  return [];
}
