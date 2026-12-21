export type ProjectReference = {
  id: string;
  file: File;
  path: string;
  /** Optional plain-text passage from an authorized project index. */
  summary?: string;
};

export const projectDocumentAccept = '.pdf,.txt,.md,.markdown,.rtf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.pps,.ppsx,.csv,.tsv,.odt,.ods,.odp,.wps,.et,.dps';
const formats = {
  document: new Set(projectDocumentAccept.split(',')),
  photo: new Set('.jpg,.jpeg,.jfif,.png,.gif,.webp,.bmp,.avif,.svg,.heic,.heif,.tif,.tiff'.split(',')),
};
const excludedFolder = /^(?:node_modules|bower_components|vendor|__macosx|__pycache__|__generated__|build|dist|out|target|generated|coverage|cache|artifacts|deriveddata)$/i;
const sensitive = /(?:^|[^a-z])(?:passwords?|passwd|secrets?|private|credentials?|tokens?|api[-_ ]?keys?|id[-_]rsa|confidential)(?:[^a-z]|$)|密码|口令|私钥|密钥|秘钥|令牌|凭据|身份证|护照|银行卡|隐私|机密|保密/i;

function normalize(text: string) {
  return text.normalize('NFKC').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
}

// Overlapping pairs match 产品 in 做一份产品介绍 without requiring word spaces.
function terms(text: string) {
  const result = new Set<string>();
  const words = text.match(/\p{Script=Han}+|[a-z0-9]+/gu) ?? [];
  for (const word of words) {
    if (/^\p{Script=Han}/u.test(word)) {
      const chars = Array.from(word);
      for (let i = 1; i < chars.length; i++) result.add(chars[i - 1] + chars[i]);
    } else if (word.length > 1) result.add(word);
  }
  return result;
}

function scoreFor(query: string) {
  const keywords = terms(normalize(query));
  return (text: string) => {
    let score = 0;
    for (const term of terms(normalize(text))) if (keywords.has(term)) score++;
    return score;
  };
}

/** Pick an actual passage, favoring task terms near the start of the visible lines. */
export function projectDocumentExcerpt(text: string, query: string): string {
  const score = scoreFor(query);
  let best = '', highest = -1;
  for (const line of text.split(/[\r\n]+|(?<=[。！？])|(?<=[.!?])\s+/)) {
    const clean = line.replace(/^\s*#{1,6}\s+/, '').replace(/\s+/g, ' ').trim();
    if (sensitive.test(normalize(clean))) continue;
    const chars = Array.from(clean);
    for (let i = 0; i < chars.length; i += 20) {
      const chunk = chars.slice(i, i + 80).join('');
      const value = score(chunk) + score(chars.slice(i, i + 26).join(''));
      if (value > highest) {
        best = (i ? '…' : '') + chunk + (i + 80 < chars.length ? '…' : '');
        highest = value;
      }
      if (i + 26 >= chars.length) break;
    }
  }
  return best;
}

/** Rank only supplied project information. Never open files or persist content. */
export function recommendProjectFiles(
  items: readonly ProjectReference[], kind: 'document' | 'photo', query: string, limit = 3,
): ProjectReference[] {
  const count = Math.floor(limit);
  if (!(count > 0)) return [];
  const matches = scoreFor(query);
  const candidates: {item: ProjectReference; score: number}[] = [];
  for (const item of items) {
    const name = normalize(item.file.name);
    const path = normalize(item.path).replace(/\\/g, '/');
    if (!formats[kind].has(name.slice(name.lastIndexOf('.'))) || /^(?:\/|[a-z]:)/.test(path)) continue;
    const parts = path.split('/');
    if (parts.at(-1) === name) parts.pop();
    if (parts.some(part => excludedFolder.test(part)) ||
        [...parts, name].some(part => /^[.~]/.test(part) || sensitive.test(part))) continue;
    const stem = name.slice(0, name.lastIndexOf('.'));
    const body = kind === 'document' && item.summary ? matches(item.summary) : 0;
    const score = 3 * matches(stem) + 2 * body + matches(parts.join(' '));
    candidates.push({item, score});
  }
  candidates.sort((a, b) => b.score - a.score || b.item.file.lastModified - a.item.file.lastModified);
  const best = new Map<string, ProjectReference>();
  for (const {item} of candidates) {
    if (!best.has(item.id)) best.set(item.id, item);
    if (best.size === count) break;
  }
  return [...best.values()];
}
