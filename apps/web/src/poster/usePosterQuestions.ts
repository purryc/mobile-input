import { useEffect, useRef } from "react";
import type {
  Poster,
  PosterTurn,
} from "../../../../packages/core/workbuddy-poster";
import { questionContext, writeTurn } from "./poster-conversation";

export function usePosterQuestions(
  poster: Poster,
  change: (fn: (p: Poster) => Poster) => void,
) {
  const jobs = useRef(new Map<string, AbortController>());
  useEffect(
    () => () => {
      for (const controller of jobs.current.values()) controller.abort();
      jobs.current.clear();
    },
    [],
  );
  async function ask(id: string, prompt: string) {
    if (jobs.current.has(id)) return;
    const controller = new AbortController();
    jobs.current.set(id, controller);
    const save = (reply: string, status: PosterTurn["status"]) =>
      change((p) =>
        writeTurn(p, { id, prompt, reply, status, kind: "question" }),
      );
    const prior = poster.conversation?.turns ?? [];
    const index = prior.findIndex((t) => t.id === id);
    const history = prior
      .slice(0, index < 0 ? prior.length : index)
      .filter((t) => t.status === "ready")
      .slice(-5)
      .map((t) => t.prompt.slice(0, 400) + "\n" + t.reply.slice(0, 800))
      .join("\n");
    save("正在回答…", "pending");
    try {
      const result = await fetch("/api/workbuddy-demo/poster-question", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: prompt,
          objects: questionContext(poster),
          history,
        }),
      });
      const data = await result.json();
      if (!result.ok || !data.answer)
        throw Error(data.error || "暂时无法获取回答。");
      if (!controller.signal.aborted) save(data.answer, "ready");
    } catch (error) {
      if (!controller.signal.aborted)
        save(
          error instanceof Error ? error.message : "请检查连接后重试。",
          "failed",
        );
    } finally {
      jobs.current.delete(id);
    }
  }
  return { ask, pending: new Set(jobs.current.keys()) };
}
