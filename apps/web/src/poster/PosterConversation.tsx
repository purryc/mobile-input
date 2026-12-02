import { ChevronRight, Image as ImageIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Poster } from "../../../../packages/core/workbuddy-poster";

function Reply({ text }: { text: string }) {
  return (
    <div className="wb-message assistant">
      <strong>
        <img src="./assets/xiaoyi-work/logo.png" alt="" />
        小艺Work
      </strong>
      <div className="pe-reply">{text}</div>
    </div>
  );
}
export function PosterConversation({
  poster,
  name,
  onLocate,
  onRetry,
  pending,
  activeEdit,
}: {
  poster: Poster;
  name: string;
  onLocate: () => void;
  onRetry: (id: string, prompt: string) => void;
  pending: ReadonlySet<string>;
  activeEdit?: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  const turns = poster.conversation?.turns ?? [];
  const legacyLog = poster.log.slice(0, poster.conversation?.legacyCount ?? poster.log.length);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [poster.conversation, poster.log]);
  const user = (text: string) => (
    <div className="wb-message user">
      <p className="wb-message-text">{text}</p>
    </div>
  );
  return (
    <aside className="pe-chat" id="poster-conversation" aria-label="任务对话">
      <header className="pe-heading">
        <strong>{name}</strong>
      </header>
      <div
        className="wb-messages pe-turns"
        ref={list}
        role="log"
        aria-label="对话记录"
      >
        {user(poster.prompt)}
        <Reply text={poster.conversation?.generationReply || "已恢复这张海报，可以接着编辑。"} />
        <button
          className="wb-file-card pe-artifact-card"
          onClick={onLocate}
          aria-label={"查看" + name}
        >
          <ImageIcon size={20} />
          <span>
            {name}
            <small>海报</small>
          </span>
          <ChevronRight size={16} />
        </button>
        {legacyLog.length > 0 && (
          <details className="pe-legacy-log">
            <summary>早期编辑记录（{legacyLog.length}）</summary>
            <ol>{legacyLog.map((line, i) => <li key={i}>{line}</li>)}</ol>
          </details>
        )}
        {turns.map((t) => {
          const interrupted =
            t.status === "pending" &&
            (t.kind === "question" ? !pending.has(t.id) : activeEdit !== t.id);
          return (
            <article key={t.id}>
              {user(t.prompt)}
              <Reply
                text={
                  interrupted
                    ? t.kind === "question"
                      ? "上次回答中断，可以重试。"
                      : "上次生成已中断，当前海报保留原背景。"
                    : t.reply
                }
              />
              {t.kind === "question" &&
                (t.status === "failed" || interrupted) && (
                  <button
                    className="pe-retry"
                    onClick={() => onRetry(t.id, t.prompt)}
                  >
                    重新回答
                  </button>
                )}
            </article>
          );
        })}
      </div>
    </aside>
  );
}
