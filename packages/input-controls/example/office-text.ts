import {unzipSync} from 'fflate';

// Read body text only. Never extract images, macros, links, notes or document properties.
const slides = /^ppt\/slides\/slide(?:[1-9]|1[0-6])\.xml$/;
const openDocument = /^content\.xml$/;
const parts: Record<string, RegExp> = {
  docx: /^word\/document\.xml$/,
  pptx: slides, ppsx: slides,
  xlsx: /^xl\/(?:(?:sharedStrings|workbook|worksheets\/sheet[1-4])\.xml|_rels\/workbook\.xml\.rels)$/,
  odt: openDocument, ods: openDocument, odp: openDocument,
};

function xml(bytes: Uint8Array) {
  const source = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error('Unexpected XML declaration');
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Invalid Office XML');
  return doc;
}

// Office splits a word across multiple text runs when its formatting changes.
function runs(node: Element) {
  return Array.from(node.getElementsByTagNameNS('*', 't'), run => run.textContent).join('');
}

function visibleSheets(entries: Record<string, Uint8Array>) {
  const workbook = entries['xl/workbook.xml'];
  const relations = entries['xl/_rels/workbook.xml.rels'];
  if (!workbook) return;
  const visible = new Set<string>();
  if (!relations) return visible;
  const targets = new Map(Array.from(xml(relations).getElementsByTagNameNS('*', 'Relationship'),
    node => [node.getAttribute('Id'), node.getAttribute('Target')]));
  for (const sheet of xml(workbook).getElementsByTagNameNS('*', 'sheet')) {
    if ((sheet.getAttribute('state') || 'visible') !== 'visible') continue;
    const id = Array.from(sheet.attributes).find(attr => attr.localName === 'id')?.value;
    const path = id && targets.get(id);
    if (path) visible.add(path.startsWith('/') ? path.slice(1) : 'xl/' + path);
  }
  return visible;
}

function openDocumentText(doc: Document) {
  for (const node of doc.querySelectorAll('notes, annotation, tracked-changes')) node.remove();
  return Array.from(doc.querySelectorAll('h, p'), node => node.textContent);
}

function* sheetText(doc: Document, shared: string[]) {
  for (const cell of doc.getElementsByTagNameNS('*', 'c')) {
    if (cell.parentElement?.getAttribute('hidden') === '1') continue;
    const type = cell.getAttribute('t');
    const value = cell.getElementsByTagNameNS('*', 'v')[0]?.textContent;
    if (type === 'inlineStr') yield runs(cell);
    else if (type === 's' && value) yield shared[Number(value)];
    else if (!type || type === 'str' || type === 'n') yield value;
  }
}

/** A short, local excerpt for the example host. Unreadable documents keep their metadata. */
export async function readOfficeText(file: File, signal: AbortSignal): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!Object.hasOwn(parts, ext) || file.size > 8 * 1024 * 1024) return '';
  signal.throwIfAborted();
  try {
    const zip = new Uint8Array(await file.arrayBuffer());
    signal.throwIfAborted();
    let remaining = 2 * 1024 * 1024;
    const entries = unzipSync(zip, {filter: ({name, originalSize, size}) => {
      if (!parts[ext].test(name)) return false;
      const bytes = Math.max(size, originalSize);
      if (bytes > remaining) return false;
      remaining -= bytes;
      return true;
    }});
    const visible = visibleSheets(entries);
    const strings = entries['xl/sharedStrings.xml'];
    const shared = strings ? Array.from(xml(strings).getElementsByTagNameNS('*', 'si'), runs) : [];
    let text = '';
    for (const path of Object.keys(entries).sort((a, b) => a.localeCompare(b, 'en', {numeric:true}))) {
      if (ext === 'xlsx' && (!path.startsWith('xl/worksheets/') || (visible && !visible.has(path)))) continue;
      const doc = xml(entries[path]);
      const lines = ext === 'xlsx' ? sheetText(doc, shared)
        : parts[ext] === openDocument ? openDocumentText(doc)
        : Array.from(doc.getElementsByTagNameNS('*', 'p'), runs);
      for (const line of lines) {
        if (!line?.trim()) continue;
        text += line.trim() + '\n';
        if (text.length >= 8000) return text.slice(0, 8000).trimEnd();
      }
    }
    return text.trimEnd();
  } catch {
    signal.throwIfAborted();
    return '';
  }
}
