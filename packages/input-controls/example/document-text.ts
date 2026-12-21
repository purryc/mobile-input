import {projectDocumentExcerpt, type ProjectReference} from '../src/project-references';

async function pdfText(file: File, signal: AbortSignal) {
  // Serve both modules locally, relative to this site's base, only for PDF projects.
  const [{default: url}, {default: worker}] = await Promise.all([
    import('pdfjs-dist/build/pdf.min.mjs?url'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  const pdf: typeof import('pdfjs-dist') = await import(/* @vite-ignore */ new URL(url, document.baseURI).href);
  pdf.GlobalWorkerOptions.workerSrc = new URL(worker, document.baseURI).href;
  signal.throwIfAborted();
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  const task = pdf.getDocument({data, disableFontFace: true, useWorkerFetch: false, isOffscreenCanvasSupported: false});
  const stop = () => { void task.destroy().catch(() => {}); };
  signal.addEventListener('abort', stop, {once: true});
  try {
    const doc = await task.promise;
    let text = '';
    for (let i = 1; i <= Math.min(3, doc.numPages) && text.length < 8000; i++) {
      signal.throwIfAborted();
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      for (const item of content.items) {
        if ('str' in item) text += item.str + (item.hasEOL ? '\n' : '');
        if (text.length >= 8000) break;
      }
      text += '\n';
    }
    return text.slice(0, 8000);
  } finally {
    signal.removeEventListener('abort', stop);
    if (!signal.aborted) await task.destroy();
  }
}

async function readText(file: File, signal: AbortSignal) {
  if (/\.(txt|md|markdown|csv|tsv)$/i.test(file.name)) {
    const prefix = await file.slice(0, 32 * 1024).arrayBuffer();
    const text = new TextDecoder('utf-8', {fatal: true}).decode(prefix, {stream: file.size > prefix.byteLength});
    return text.includes('\u0000') ? '' : text.slice(0, 8000);
  }
  if (file.size > 8 * 1024 * 1024) return '';
  if (/\.pdf$/i.test(file.name)) return pdfText(file, signal);
  if (/\.(docx|pptx|ppsx|xlsx|odt|ods|odp)$/i.test(file.name)) {
    const {readOfficeText} = await import('./office-text');
    return readOfficeText(file, signal);
  }
  return '';
}

// Called only for eligible candidates from an explicitly selected project.
// Keep reading sequential and bounded; one damaged file shouldn't hide other results.
export async function withExcerpts(items: readonly ProjectReference[], task: string, signal: AbortSignal) {
  const result: ProjectReference[] = [];
  for (const item of items) {
    if (signal.aborted) break;
    try {
      const text = await readText(item.file, signal);
      if (signal.aborted) break;
      const summary = projectDocumentExcerpt(text, task);
      result.push(summary ? {...item, summary} : item);
    } catch {
      result.push(item);
    }
  }
  return result;
}
