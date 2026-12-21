import {WidgetFooter, type WidgetResetProps} from "./widget-footer";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { ChoiceWidget } from "./choice-widget";
import { useWidgetEnvironment, useWidgetText } from "./environment";
import {ReferenceSuggestions, type ProjectSource, type DocumentSuggestion} from './reference-suggestions';
import type { DocumentFile } from "./document-file-list";

export type DocumentWidgetProps = WidgetResetProps & {
  choices?: Omit<ComponentProps<typeof ChoiceWidget>, "onRemoveMaterial">;
  /** Receives the adopted option or local material ID in the host-owned draft. */
  onRemoveMaterial?: (id: string) => void;
  project?: ProjectSource;
  suggestions?: readonly DocumentSuggestion[];
  onAddSuggestion?: (id: string) => void;
  materials?: DocumentFile[];
  onPreviewMaterial?: (id: string) => void;
  children?: ReactNode;
  onChoose: () => void;
  onDone?: () => void;
};
export function DocumentWidget({project, suggestions, onAddSuggestion, ...props}: DocumentWidgetProps) {
  const available = suggestions?.filter(item =>
    !item.selected && !props.materials?.some(material => material.id === item.id)).slice(0, 3);
  return (
    <>
      <ReferenceSuggestions kind="document" project={project} items={available}
        onPick={onAddSuggestion} allAdded={!!suggestions?.length && !available?.length}/>
      <DocumentPicker {...props}/>
    </>
  );
}

function DocumentPicker({
  choices, onReset, canReset,
  materials,
  onPreviewMaterial,
  children,
  onChoose,
  onRemoveMaterial,
  onDone,
}: DocumentWidgetProps) {
  const t = useWidgetText();
  const {language} = useWidgetEnvironment();
  const doneLabel = language.startsWith("en")
    ? "Done"
    : "完成选择";
  const owner = useId();
  if (!choices && (materials || children == null)) {
    return <ChoiceWidget
      onReset={onReset} canReset={canReset} definition={{kind: "document", zh: "文件选择", en: "File picker", options: []}}
      binding={{id: owner, kind: "document", origin: "manual", value: []}}
      owner={owner} language={language}
      materials={materials} onChooseFile={onChoose} showDone={Boolean(onDone)}
      onPreviewMaterial={onPreviewMaterial} onRemoveMaterial={onRemoveMaterial}
      onEvent={event => { if (event.type === "close") onDone?.(); }}
    />;
  }
  return choices ? (
    <ChoiceWidget
      {...choices} onReset={onReset ?? choices.onReset} canReset={canReset ?? choices.canReset}
      binding={{ ...choices.binding, kind: "document" }}
      onChooseFile={onChoose}
      onRemoveMaterial={onRemoveMaterial}
    />
  ) : (
    <>
      <div className="ic-demo-documents">
        {children}
        <button type="button" onClick={onChoose}>
          <Plus size={18} />
          {t("添加参考资料")}
        </button>
      </div>
      <WidgetFooter onReset={onReset} canReset={canReset} onConfirm={onDone} confirmLabel={doneLabel}/>
    </>
  );
}
