import {X} from 'lucide-react';
import {DocumentIcon} from './document-icon';
import {useWidgetEnvironment} from './environment';

export interface DocumentFile {
  id: string;
  name: string;
  detail?: string;
}

export function DocumentFileList({files, onPreview, onRemove}: {
  files: readonly DocumentFile[];
  onPreview?: (id: string) => void;
  onRemove?: (id: string) => void;
}) {
  const en = useWidgetEnvironment().language.startsWith('en');
  if (!files.length) return null;
  return (
    <ul className="ic-document-file-list" aria-label={en ? 'Selected files' : '已选文件'}>
      {files.map(({id, name, detail}, index) => {
        const label = <><DocumentIcon name={name} size={18}/><span>{name}{detail && <small>{detail}</small>}</span></>;
        return (
          <li key={id}>
            {onPreview
              ? <button type="button" className="ic-document-preview" title={detail ? detail + '/' + name : name}
                  aria-label={(en ? 'Preview ' : '查看 ') + name} onClick={() => onPreview(id)}>{label}</button>
              : <span className="ic-document-preview" title={detail ? detail + '/' + name : name}>{label}</span>}
            {onRemove && <button type="button" className="ic-document-remove"
              aria-label={(en ? 'Remove ' : '移除 ') + name}
              aria-description={(detail ? detail + ' · ' : '') + (en ? `Item ${index + 1} of ${files.length}` : `第 ${index + 1} 项，共 ${files.length} 项`)}
              onClick={() => onRemove(id)}><X size={16} aria-hidden="true"/></button>}
          </li>
        );
      })}
    </ul>
  );
}
