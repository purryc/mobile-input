import {useEffect, useLayoutEffect, useState} from 'react';
import {ChevronDown, Link2, RotateCcw} from 'lucide-react';
import {useSinglePanel, type ChipSemanticState, type WidgetKind} from '../src';
import {WebSearchDemo} from './web-search-demo';
import {WidgetSpecimen} from './widget-preview';
import {catalog} from './compact-catalog';
import {materialKinds} from './material-samples';
import {ComponentSource} from './component-source';
import {PackageDownload, PackageIntegration} from './package-integration';
import '../src/desktop.css';
import {ProjectFolderProvider} from './project-folder';
import './compact-library.css';

export const sections = [
  {id: 'parameters', zh: '参数调节', en: 'Parameters',
    kinds: ['opacity', 'corner-radius', 'angle', 'font-size', 'spacing', 'stroke-width', 'size', 'color', 'font']},
  {id: 'tools', zh: '即时工具', en: 'Instant tools', kinds: ['capture', 'scanner', 'sketch', 'web-search']},
  {id: 'references', zh: '参考引用', en: 'References', kinds: ['document', 'photo']},
  {id: 'archive', zh: 'Archive', en: 'Archive', kinds: ['palette', 'duration', 'formats', 'expert', 'connectors', 'skills']},
] as const satisfies readonly {id: string; zh: string; en: string; kinds: readonly WidgetKind[]}[];

const archiveLinks = new Set(sections.filter(section => section.id === 'archive')
  .flatMap(section => [section.id, ...section.kinds].map(id => '/' + id)));

export function CompactLibrary({assetBase = ''}: {assetBase?: string}) {
  const [language, setLanguage] = useState('zh-CN');
  const panels = useSinglePanel();
  const en = language === 'en';
  const name = en ? 'Xiaoyi Work Input Controls' : '小艺 Work 输入控件';

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = name;
  }, [language, name]);

  const [archive, setArchive] = useState<'unopened' | 'open' | 'closed'>('unopened');
  const expanded = archive === 'open';
  const [target, setTarget] = useState('');
  useEffect(() => {
    function navigate() {
      const id = location.hash.slice(1);
      if (archiveLinks.has(id)) setArchive('open');
      setTarget(id);
    }
    navigate();
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  useLayoutEffect(() => {
    if (target.startsWith('/')) document.getElementById(target)?.scrollIntoView();
  }, [target]);

  function toggleArchive() {
    panels.close();
    if (expanded && archiveLinks.has(location.hash.slice(1))) {
      // A collapsed archive should not reopen on reload or keep a hidden card targeted.
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    setTarget(expanded ? '' : '/archive');
    setArchive(expanded ? 'closed' : 'open');
  }

  return (
    <ProjectFolderProvider>
    <main className="lite-library ic-glass-tokens">
      <header className="lite-header">
        <h1>{name}</h1>
        <div className="lite-header-actions">
          <PackageDownload en={en}/>
          <button className="ic-glass-action" type="button" onClick={() => {
            panels.close();
            setLanguage(en ? 'zh-CN' : 'en');
          }}>{en ? '中文' : 'EN'}</button>
        </div>
      </header>
      <PackageIntegration en={en}/>
      <nav className="lite-jumps" aria-label={en ? 'Widget groups' : '控件分组'}>
        {sections.map(section => <a key={section.id} href={'#/' + section.id}>{en ? section.en : section.zh}</a>)}
      </nav>
      {sections.map(section => {
        const archived = section.id === 'archive';
        const label = en ? section.en : section.zh;
        const cards = (
          <div className="lite-grid">
            {section.kinds.map((kind: WidgetKind) => {
              const title = catalog[kind].title[en ? 1 : 0];
              const isMaterial = materialKinds.includes(kind);
              const states: ChipSemanticState[] = ['needs-input', isMaterial ? 'object-bound' : 'default-selected', 'ambiguous-recommendation'];
              return (
                <section id={'/' + kind} key={kind} className="lite-card" aria-labelledby={'title-' + kind} data-widget={kind}>
                  <header className="lite-card-heading">
                    <h2 id={'title-' + kind}>{title}</h2>
                    <a className="ic-glass-action" href={'#/' + kind} aria-label={en ? 'Link to ' + title : title + '链接'}><Link2 size={16}/></a>
                  </header>
                  <p className="lite-widget-description">{catalog[kind].description[en ? 1 : 0]}</p>
                  {kind==='web-search'?<WebSearchDemo language={language} assetBase={assetBase}/>:<div className="lite-composer-preview">
                    <div className="lite-specimens">
                      {kind === 'capture' && (['screenshot', 'recording'] as const).map(screenIntent => (
                        <WidgetSpecimen key={screenIntent} {...{kind, screenIntent, language, assetBase, panels}} initial="default-selected"/>
                      ))}
                      {states.map(initial => (
                        <WidgetSpecimen key={initial} {...{kind, initial, language, assetBase, panels}}/>
                      ))}
                    </div>
                    <WidgetSpecimen {...{kind, language, assetBase, panels}} initial={isMaterial ? 'needs-input' : 'default-selected'} presentation="inline"/>
                  </div>}
                  <ComponentSource kind={kind} en={en}/>
                </section>
              );
            })}
          </div>
        );
        return (
          <section key={section.id} id={'/' + section.id} className="lite-group" aria-labelledby={'group-' + section.id}>
            <h2 className="lite-divider" id={'group-' + section.id}>
              {archived ? (
                <button type="button" className="lite-archive-toggle" aria-expanded={expanded}
                  aria-controls="archive-content" onClick={toggleArchive}>
                  {label}
                  <span>{expanded ? (en ? 'Collapse' : '收起') : (en ? 'Expand' : '展开')}
                    <ChevronDown size={16} aria-hidden/>
                  </span>
                </button>
              ) : label}
            </h2>
            {archived ? (
              <div id="archive-content" hidden={!expanded}>
                {archive !== 'unopened' && <>
                  <MixedExample {...{language, assetBase, panels}}/>
                  {cards}
                </>}
              </div>
            ) : cards}
          </section>
        );
      })}
    </main>
    </ProjectFolderProvider>
  );
}

function MixedExample({language, assetBase, panels}: {
  language: string;
  assetBase: string;
  panels: ReturnType<typeof useSinglePanel>;
}) {
  const en = language === 'en';
  const [generation, setGeneration] = useState(0);
  const [generating, setGenerating] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setGenerating(false), 1650);
    return () => window.clearTimeout(timer);
  }, [generation]);
  const sceneChip = (kind: WidgetKind, initial: ChipSemanticState, sceneLabel?: string, initialColor?: string) =>
    <WidgetSpecimen {...{kind,initial,sceneLabel,initialColor,generating,panels,language,assetBase}} presentation="sentence"/>;
  const capabilityTitle = en ? 'Agent capability recommendations' : 'Agent 能力推荐';
  const selected = 'default-selected', missing = 'needs-input', suggested = 'ambiguous-recommendation';
  return (
    <section className="lite-sentence-example" aria-labelledby="sentence-heading">
      <header><h2 id="sentence-heading">{en ? 'Product introduction · Mixed inputs' : '产品介绍 · 句内混排'}</h2>
        <button className="ic-glass-action" type="button" disabled={generating} onClick={() => {setGenerating(true);setGeneration(n=>n+1);}}>
          <RotateCcw aria-hidden size={14}/>{generating ? (en ? 'Generating…' : '生成中…') : (en ? 'Replay generation' : '重播生成')}</button></header>
      <div className="lite-sample-composer input-controls-theme">
        <p aria-busy={generating}>
          {en?'Prepare a product presentation lasting ':'做一份产品介绍 PPT，讲'}{sceneChip('duration',selected)}
          {en?'. Refer to ':'。参考'}{sceneChip('document','object-bound')}
          {en?', include ':'，放入'}{sceneChip('photo',missing,en?'Photos':'实拍照片')}
          {en?' and add ':'，补充'}{sceneChip('scanner',missing,en?'Scan a document':'扫描文档')}
          {en?'. Use ':'。背景用'}{sceneChip('color',selected,en?'Gray':'灰色','#CBD5E1')}
          {en?' for the background, ':'，主色用'}{sceneChip('color',selected,en?'Red':'红色','#DC3538')}
          {en?' as the accent and ':'，文字用'}{sceneChip('color',selected,en?'Black':'黑色','#1E293B')}
          {en?' for text. Choose ':'。整体'}{sceneChip('palette',suggested,en?'Warm and natural':'温暖自然')}
          {en?' and set the ':'，使用'}{sceneChip('font',missing,en?'Font':'字体')}
          {en?' at ':'，字号'}{sceneChip('font-size',selected)}
          {en?'. Set the image size to ':'，配图尺寸'}{sceneChip('size',selected)}
          {en?'. Explain the product page layout with ':'。产品展示页的布局用'}{sceneChip('sketch',missing)}{en?'':'说明'}
          {en?'. Deliver as ':'。输出'}{sceneChip('formats',selected)}{en?'.':'。'}
        </p>
        <div className="lite-capabilities" role="group" aria-label={capabilityTitle} aria-busy={generating}>
          <span className="lite-capabilities-title">{capabilityTitle}</span>
          {sceneChip('expert',suggested,en?'Expert':'专家')}
          {sceneChip('skills',suggested,en?'Skill':'技能')}
          {sceneChip('connectors',selected)}
        </div>
      </div>
    </section>
  );
}
