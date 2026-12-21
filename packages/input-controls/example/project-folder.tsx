import {createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {recommendProjectFiles, type ProjectReference, type ProjectSource} from '../src';
import {boundSample, gallerySamples} from './material-samples';
import {withExcerpts} from './document-text';

type Picks = {document: ProjectReference[]; photo: ProjectReference[]};
type Source = {project: ProjectSource; picks?: Picks};
const ProjectFolder = createContext<Source>({project: {sample: true}});

// This sample's task is the product presentation in the composer. Real hosts supply their own task.
const task = '产品介绍 PPT 产品展示 演示 实拍照片 product introduction presentation slides photos';

export function ProjectFolderProvider({children}: {children: ReactNode}) {
  const input = useRef<HTMLInputElement>(null);
  const revision = useRef(0);
  const [folder, setFolder] = useState<{name: string; picks: Picks; reading?: boolean}>();
  const reader = useRef<AbortController | null>(null);
  useEffect(() => () => reader.current?.abort(), []);
  function disconnect() {
    reader.current?.abort();
    setFolder(undefined);
  }
  const source = useMemo<Source>(() => ({
    project: {
      sample: !folder,
      name: folder?.name,
      readingDocuments: folder?.reading,
      onChooseFolder: typeof HTMLInputElement !== 'undefined' && 'webkitdirectory' in HTMLInputElement.prototype
        ? () => input.current?.click() : undefined,
      onClearFolder: folder ? disconnect : undefined,
    },
    picks: folder?.picks,
  }), [folder]);
  return (
    <ProjectFolder.Provider value={source}>
      <input type="file" ref={node => {
        input.current = node;
        if (node) node.webkitdirectory = true;
      }} hidden multiple onChange={event => {
        const picker = event.currentTarget;
        if (!picker.files?.length) return;
        const name = picker.files[0].webkitRelativePath.split('/')[0];
        const key = ++revision.current;
        const candidates = Array.from(picker.files, (file, index) => ({
          id: 'project-' + key + '-' + index, file, path: file.webkitRelativePath.slice(name.length + 1),
        }));
        picker.value = '';
        reader.current?.abort();
        const {signal} = reader.current = new AbortController();
        const documents = recommendProjectFiles(candidates, 'document', task, 24);
        const photo = recommendProjectFiles(candidates, 'photo', task);
        setFolder({name, reading: !!documents.length, picks: {document: [], photo}});
        void withExcerpts(documents, task, signal).then(indexed => {
          if (signal.aborted) return;
          const ranked = recommendProjectFiles(indexed, 'document', task, indexed.length);
          setFolder({name, picks: {document: ranked, photo}});
        });
      }}/>
      {children}
    </ProjectFolder.Provider>
  );
}

// Stable dates for the demo project, independent of when the preview opens.
const sampleDate = (day: number) => new Date(2026, 11, day, 12).getTime();

export function sampleDocuments(en: boolean) {
  const brief = boundSample('document').files![0];
  return [
    new File([brief], en ? 'Product brief.pdf' : brief.name, {type:brief.type, lastModified:sampleDate(18)}),
    new File([en ? 'Introduce the product, walk through a demo and finish with Q&A.' : '先介绍产品价值，再演示操作，最后答疑。'],
      en ? 'Talk outline.txt' : '演讲提纲.txt', {type:'text/plain', lastModified:sampleDate(17)}),
    new File([en ? 'Create a workspace, invite teammates and share files.' : '创建工作空间、邀请成员和共享文件。'],
      en ? 'Features.md' : '功能说明.md', {type:'text/markdown', lastModified:sampleDate(15)}),
  ];
}

export function useProjectPicks(kind: string, en: boolean) {
  const {project, picks} = useContext(ProjectFolder);
  const items = useMemo(() => {
    if (kind !== 'document' && kind !== 'photo') return [];
    if (picks) return picks[kind].map(({file, id, path, summary}) => {
      const sameName = picks[kind].some(other => other.id !== id && other.file.name === file.name);
      const detail = sameName ? (path.slice(0, path.lastIndexOf('/') + 1).replace(/\/$/, '') || project.name) : undefined;
      return {id, label:file.name, file, detail, summary, size:file.size, lastModified:file.lastModified};
    });
    if (kind === 'document') {
      const files = [
        ...sampleDocuments(en),
        new File([en ? 'Customers value shared workspaces.' : '客户反馈：团队共享工作空间让新人更容易找到培训资料。'],
          en ? 'Trial feedback.txt' : '试用反馈.txt', {type:'text/plain', lastModified:sampleDate(14)}),
        new File([en ? '# Demo\nCreate a workspace and invite colleagues.' : '# 现场演示\n创建工作空间，邀请同事，一起整理资料。'],
          en ? 'Demo script.md' : '演示脚本.md', {type:'text/markdown', lastModified:sampleDate(12)}),
      ];
      const descriptions = en ? [
        'Shared workspaces for new team members.',
        'Product value, a live demo and Q&A.',
        'Create a workspace, invite teammates and share files.',
        'How shared spaces help new colleagues find training materials.',
        'Set up a team workspace and organize shared files.',
      ] : [
        '共享工作空间的新成员上手指南',
        '产品介绍、操作演示与现场答疑',
        '工作空间、成员邀请与文件共享',
        '新成员查找培训资料的体验反馈',
        '从创建工作空间到协作整理资料',
      ];
      return files.map((file, i) => ({
        id: 'sample-' + i, file, label: file.name, detail: undefined,
        summary: descriptions[i], size: file.size, lastModified: file.lastModified,
      }));
    }
    return gallerySamples.map(item => {
      const label = en ? item.en : item.zh;
      return {id: item.id, label, file: item.file(label), detail: undefined};
    });
  }, [kind, en, picks, project.name]);
  return {project, items};
}
