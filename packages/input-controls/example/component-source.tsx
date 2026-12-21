import {useState} from 'react';
import type {WidgetKind} from '../src/types';

const sourceFiles = {
  'opacity': ['opacity-widget', 'OpacityWidget'],
  'corner-radius': ['corner-radius-widget', 'CornerRadiusWidget'],
  'angle': ['angle-widget', 'AngleWidget'],
  'font-size': ['font-size-widget', 'FontSizeWidget'],
  'spacing': ['spacing-widget', 'SpacingWidget'],
  'stroke-width': ['stroke-width-widget', 'StrokeWidthWidget'],
  'size': ['size-widget', 'SizeWidget'],

  duration: ['duration-widget', 'DurationWidget'],
  color: ['color-widget', 'ColorWidget'],
  font: ['font-widget', 'FontWidget'],
  palette: ['palette-widget', 'PaletteWidget'],
  document: ['document-widget', 'DocumentWidget'],
  photo: ['image-widget', 'ImageWidget'],
  scanner: ['scanner-widget', 'ScannerWidget'],
  sketch: ['sketch-widget', 'SketchWidget'],
  'web-search': ['web-search-widget', 'WebSearchWidget'],
  expert: ['expert-widget', 'ExpertWidget'],
  skills: ['skills-widget', 'SkillsWidget'],
  connectors: ['connectors-widget', 'ConnectorsWidget'],
  formats: ['formats-widget', 'FormatsWidget'],
  capture: ['capture-widget', 'ScreenCaptureWidget'],
} as const satisfies Record<WidgetKind, readonly [string, string]>;

const examples = import.meta.glob<string>('./integration/*.tsx', {query: '?raw', import: 'default', eager: true});
const source = import.meta.glob<string>('../src/*-widget.tsx', {query: '?raw', import: 'default'});

export function ComponentSource({kind, en}: {kind: WidgetKind; en: boolean}) {
  const t = (zh: string, english: string) => en ? english : zh;
  const [file, component] = sourceFiles[kind];
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'copied' | 'copy-error' | 'source-error' | ''>('');
  const example = examples['./integration/' + kind + '.tsx'];
  const filename = file + '.tsx';
  const loadSource = () => source['../src/' + filename]();

  async function downloadSource() {
    try {
      const blob = new Blob([code || await loadSource()], {type: 'text/plain;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('');
    } catch {
      setStatus('source-error');
    }
  }

  return (
    <details className="lite-source">
      <summary className="ic-glass-action">{t('源码与用法', 'Source & usage')}</summary>
      <div className="lite-source-content">
        <dl>
          <div><dt>{t('源码', 'Source')}</dt><dd><code>src/{filename}</code></dd></div>
          <div><dt>Props</dt><dd><code>{component}Props</code></dd></div>
          <div><dt>{t('样式', 'Styles')}</dt><dd><code>@mobile-input/controls/desktop.css</code></dd></div>
          <div><dt>{t('素材', 'Assets')}</dt><dd><code>public/assets/</code> · <code>public/reference-assets/</code></dd></div>
        </dl>
        <p>{t('向示例传入 environment。assetBase 指向素材目录，language 和 translate 用于本地化。', 'Pass your environment to the example. Set assetBase to the public assets folder and provide language and translate for localization.')}</p>
        {(kind === 'document' || kind === 'photo') && <p>{t('将当前项目的授权文件和任务文本传给 recommendProjectFiles。通过 project 传入文件夹名称与切换回调。', 'Use recommendProjectFiles with project files and the task text. Pass the folder name and picker callbacks through project.')}</p>}
        {kind === 'web-search' && <p>{t('宿主传入搜索主题和 adapter。控件完成搜索后调用 onReference 回填摘录和来源。切换任务时卸载控件以取消搜索。','Pass a task topic and adapter. onReference returns a sourced excerpt automatically. Unmount on task change to cancel.')}</p>}
        {kind === 'document' && <p>{t('summary 可传入正文摘录，参与文档排序。suggestions 中的 size、lastModified 分别为字节数和修改时间戳（毫秒）。onAddSuggestion 和 onRemoveMaterial 按 ID 增删引用。', 'Pass a summary excerpt for ranking, size in bytes and lastModified in milliseconds. Resolve suggestion IDs in onAddSuggestion and onRemoveMaterial.')}</p>}
        {kind === 'photo' && <p>{t('suggestions 由宿主提供，onToggleSuggestion 更新待选图片。onChoose 选择本地图片，onDone 确认材料。', 'Pass suggestions from your host and update pending picks with onToggleSuggestion. onChoose picks local images. onDone confirms the selection.')}</p>}
        {kind === 'capture' && <p>{t('点击芯片时打开控件，传入 screenIntent="screenshot" 直接框选，传入 "recording" 直接准备录屏；留空时显示模式选择。', 'Open the widget on chip activation. Pass screenIntent="screenshot" for region selection or "recording" for the recording toolbar. Omit it to offer both modes.')}</p>}
        {kind === 'scanner' && <p>{t('打开即取景，默认扫描文档。initialCameraMode 可设为 scan、photo 或 video。', 'The viewfinder opens in document scan mode. Set initialCameraMode to scan, photo or video.')}</p>}
        {(kind === 'scanner' || kind === 'capture') && <p>{t('adapter 可替换采集实现，items 和确认回调由宿主管理。', 'Supply an adapter to replace browser acquisition. The host owns items and confirmation.')}</p>}
        <p>{t('下载的是这个组件的 TSX 入口。接入时还需要控件库的共享代码、样式和素材。', 'The download is the component TSX entry. Integration also uses the library’s shared code, styles, and assets.')}</p>
        <div className="lite-source-actions">
          <button className="ic-glass-action" type="button" onClick={() => void downloadSource()}>{t('下载 ' + filename, 'Download ' + filename)}</button>
          <button className="ic-glass-action" type="button" onClick={async () => {
            try {
              await navigator.clipboard.writeText(example);
              setStatus('copied');
            } catch {
              setStatus('copy-error');
            }
          }}>{t('复制示例', 'Copy example')}</button>
          <button className="ic-glass-action" type="button" aria-expanded={Boolean(code)} onClick={async () => {
            if (code) {setCode(''); return;}
            try {
              setCode(await loadSource());
              setStatus('');
            } catch {
              setStatus('source-error');
            }
          }}>{code ? t('收起组件源码', 'Hide component source') : t('查看组件源码', 'View component source')}</button>
        </div>
        {status && <p role="status">{status === 'copied' ? t('已复制', 'Copied')
          : status === 'copy-error' ? t('请选中下方代码复制。', 'Select and copy the code below.')
          : t('源码加载失败，请重试。', 'Source could not load. Try again.')}</p>}
        <pre aria-label={t('React 接入示例', 'React integration example')}><code>{example}</code></pre>
        {code && <pre aria-label={t('组件源码', 'Component source')}><code>{code}</code></pre>}
      </div>
    </details>
  );
}
