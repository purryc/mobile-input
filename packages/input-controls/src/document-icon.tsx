import {FileText} from 'lucide-react';

// File type remains readable without the color cue, including for small thumbnails.
const formats = [
  {pattern: /\.pdf$/i, mark: 'PDF', color: '#ed6044'},
  {pattern: /\.(docx?|odt|wps|rtf)$/i, mark: 'W', color: '#3677d9'},
  {pattern: /\.(xlsx?|ods|et)$/i, mark: 'X', color: '#209266'},
  {pattern: /\.(pptx?|ppsx?|odp|dps|key)$/i, mark: 'P', color: '#e67431'},
  {pattern: /\.(md|markdown)$/i, mark: 'MD', color: '#7764c8'},
  {pattern: /\.txt$/i, mark: 'TXT', color: '#4380b5'},
  {pattern: /\.(csv|tsv)$/i, mark: 'CSV', color: '#168b89'},
];

export function DocumentIcon({name, size = 34}: {name: string; size?: number}) {
  const format = formats.find(({pattern}) => pattern.test(name));
  if (!format) return <FileText size={size} aria-hidden/>;
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 32 40" aria-hidden="true"
      className="ic-document-icon" data-format={format.mark}>
      <path fill={format.color} d="M4 0h16l12 12v24a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4Z"/>
      <path fill="#fff" opacity=".12" d="M4 0h16v12L0 27V4a4 4 0 0 1 4-4Z"/>
      <path fill="#000" opacity=".09" d="M21 11l11 1v7Z"/>
      <path fill="#fff" opacity=".5" d="M20 0l12 12h-8a4 4 0 0 1-4-4Z"/>
      <text x="16" y="29" textAnchor="middle" fill="white" fontWeight="750"
        fontSize={format.mark.length === 1 ? 18 : format.mark.length === 2 ? 12 : 10}
        fontFamily="system-ui, sans-serif">{format.mark}</text>
    </svg>
  );
}
