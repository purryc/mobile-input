import {useEffect, useState} from 'react';
import {Check, FolderOpen, ImageOff, Plus, Sparkles, X} from 'lucide-react';
import {DocumentIcon} from './document-icon';
import {useWidgetEnvironment} from './environment';

export interface ProjectSource {
  name?: string;
  sample?: boolean;
  /** Hold the document rows while the host ranks passages. Gallery stays available. */
  readingDocuments?: boolean;
  onChooseFolder?: () => void;
  onClearFolder?: () => void;
}

export interface DocumentSuggestion {
  id: string;
  label: string;
  /** Optional project-relative location, useful for files with the same name. */
  detail?: string;
  /** A short host-provided description or passage from the document. */
  summary?: string;
  /** Bytes and Unix milliseconds from the original file, when known. */
  size?: number;
  lastModified?: number;
  selected?: boolean;
  disabled?: boolean;
}
export interface GallerySuggestion extends DocumentSuggestion {
  thumbnail: string | Blob;
}

function Thumbnail({source}: {source: string | Blob}) {
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState<string | Blob>();
  useEffect(() => {
    if (typeof source === 'string') return;
    const next = URL.createObjectURL(source);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [source]);
  if (failed === source) return <span className="ic-thumbnail-error"><ImageOff aria-hidden size={18}/></span>;
  return <img alt="" src={typeof source === 'string' ? source : url} onError={() => setFailed(source)}/>;
}

function documentMetadata(item: DocumentSuggestion, en: boolean) {
  const parts = [];
  const {size, lastModified} = item;
  if (size != null && Number.isFinite(size) && size >= 0) {
    const unit = size >= 1024 ** 3 ? 3 : size >= 1024 ** 2 ? 2 : size >= 1024 ? 1 : 0;
    parts.push(Number((size / 1024 ** unit).toFixed(1)) + ' ' + ['B','KB','MB','GB'][unit]);
  }
  if (lastModified != null && !isNaN(new Date(lastModified).getTime())) {
    parts.push(new Date(lastModified).toLocaleDateString(en ? 'en-US' : 'zh-CN',
      {year:'numeric', month:'short', day:'numeric'}));
  }
  return parts.join(' · ');
}

type SuggestionProps = {
  project?: ProjectSource;
  busy?: boolean;
  allAdded?: boolean;
  onPick?: (id: string) => void;
} & ({kind: 'photo'; items?: readonly GallerySuggestion[]} |
     {kind: 'document'; items?: readonly DocumentSuggestion[]});

export function ReferenceSuggestions({kind, project, items, busy, allAdded, onPick}: SuggestionProps) {
  const en = useWidgetEnvironment().language.startsWith('en');
  if (!project && !(items?.length && onPick)) return null;
  const title = project ? (en ? 'Project picks' : '项目推荐') : (en ? 'Suggested content' : '内容推荐');
  const choose = project?.name ? (en ? 'Switch project folder' : '切换项目文件夹') : (en ? 'Choose project folder' : '选择项目文件夹');
  const gallery = kind === 'photo';
  return (
    <section className="ic-reference-suggestions" aria-label={title}>
      <div className="ic-reference-heading">
        <strong><Sparkles aria-hidden size={14}/>{title}</strong>
        {project?.sample && <small>{en ? 'Demo' : '示例'}</small>}
        {project?.onChooseFolder ? (
          <button type="button" className="ic-reference-folder" onClick={project.onChooseFolder}
            title={project.name ? choose + ' · ' + project.name : choose} aria-label={choose} disabled={busy}>
            <FolderOpen aria-hidden size={14}/><span>{project.name || (en ? 'Choose folder' : '选择文件夹')}</span>
          </button>
        ) : project?.name && <span className="ic-reference-folder" title={project.name}>{project.name}</span>}
        {project?.onClearFolder && <button type="button" className="ic-reference-clear" onClick={project.onClearFolder}
          aria-label={en ? 'Disconnect project folder' : '断开项目文件夹'} disabled={busy}><X size={14} aria-hidden/></button>}
      </div>
      {!gallery && project?.readingDocuments ? (
        <div role="status" className="ic-reference-empty">{en ? 'Finding project documents…' : '正在查找相关文档…'}</div>
      ) : items?.length && onPick ? (
        <div className={gallery ? 'ic-gallery-suggestions' : 'ic-document-suggestions'}>
          {items.map(item => {
            const name = item.detail ? item.detail + '/' + item.label : item.label;
            const label = gallery ? name : (en ? 'Add ' : '添加 ') + name;
            const meta = gallery ? '' : documentMetadata(item, en);
            const description = gallery ? undefined : [item.summary, item.detail, meta].filter(Boolean).join(' · ') || undefined;
            return (
              <button type="button" key={item.id} title={item.summary && !gallery ? name + '\n' + item.summary : name}
                aria-label={label} aria-description={description}
                aria-pressed={gallery ? !!item.selected : undefined}
                disabled={busy || item.disabled}
                onClick={() => onPick(item.id)}>
                {'thumbnail' in item ? <>
                  <Thumbnail source={item.thumbnail}/>
                  <span>{item.label}{item.detail && <small>{item.detail}</small>}</span>
                  {item.selected && <i aria-hidden><Check size={13} strokeWidth={2.6}/></i>}
                </> : <>
                  <DocumentIcon name={item.label}/>
                  <span className="ic-document-copy">
                    <strong>{item.label}</strong>
                    {item.summary && <span className="ic-document-summary">{item.summary}</span>}
                    {(item.detail || meta) && <small className="ic-document-meta">
                      {item.detail && <span>{item.detail}</span>}
                      {item.detail && meta ? ' · ' : ''}{meta}
                    </small>}
                  </span>
                  <i aria-hidden><Plus size={16}/></i>
                </>}
              </button>
            );
          })}
        </div>
      ) : allAdded ? null : <div role="status" className="ic-reference-empty">{gallery
          ? (en ? 'No matching images in this folder' : '此文件夹暂无可推荐的图片')
          : (en ? 'No matching files in this folder' : '此文件夹暂无可推荐的文件')}</div>}
    </section>
  );
}
