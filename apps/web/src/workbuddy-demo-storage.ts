import {
  recommendControls,
  dismissalKey,
} from "../../../packages/core/workbuddy-demo-controls";
import {
  newDemoState,
  editDemoText,
  type DemoState,
} from "../../../packages/core/workbuddy-demo-state";
const database = new URLSearchParams(location.search).has("controls")
  ? "workbuddy-standalone-controls-v1"
  : "workbuddy-standalone-demo-v1";
let opened: Promise<IDBDatabase> | undefined;
let ready: IDBDatabase | undefined;
function open() {
  return (opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("state");
    request.onsuccess = () => {
      ready = request.result;
      resolve(request.result);
    };
    request.onerror = () => {
      opened = undefined;
      reject(request.error);
    };
    request.onblocked = () => {
      opened = undefined;
      reject(Error("请关闭其他演示页面后刷新"));
    };
  }));
}
export async function loadDemo(): Promise<DemoState> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db
      .transaction("state", "readonly")
      .objectStore("state")
      .get("current");
    request.onsuccess = () => {
      const value: DemoState | undefined = request.result;
      if (value && value.version !== 1) {
        reject(Error("演示存储版本不兼容"));
        return;
      }
      if (!value) {
        resolve(newDemoState());
        return;
      }
      // Archive the untouched record (including Blobs) before normalizing
      // editable drafts. A mixed task may still contain a usable deck.
      const archivedPosters = [...(value.archivedPosters ?? [])];
      const drafts: DemoState["drafts"] = [];
      for (const original of value.drafts) {
        let draft = original;
        if (draft.sample === "poster" || draft.requests.some(r => r.artifacts?.some(a => a.poster))) {
          archivedPosters.push(original);
          const requests = draft.requests.flatMap(request => {
            if (!request.artifacts?.some(a => a.poster)) return [request];
            const artifacts = request.artifacts.filter(a => !a.poster);
            return artifacts.length ? [{ ...request, artifacts }] : [];
          });
          if (!requests.some(r => r.artifacts?.length)) continue;
          draft = { ...original, sample: original.sample === "poster" ? undefined : original.sample, requests };
        }
        const restored = editDemoText(
          draft.controls === undefined ? {
            ...draft,
            controls: [],
            dismissedControls: recommendControls(draft.text)
              .filter(c => c.origin === "recommended")
              .map(dismissalKey),
          } : draft,
          draft.text, true,
        );
        drafts.push({
          ...restored,
          controls: restored.controls?.map(c => ({ ...c, seen: true })),
          requests: draft.requests.map(request =>
            request.status === "running" ? {
              ...request,
              status: "stopped" as const,
              error: "页面已重新打开，上次生成已中断。可以重试。",
            } : request),
        });
      }
      resolve({ ...value, archivedPosters, drafts });
    };
    request.onerror = () => reject(request.error);
  });
}
function write(db: IDBDatabase, state: DemoState): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("state", "readwrite");
    tx.objectStore("state").put(state, "current");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || Error("保存已中断"));
  });
}
export function saveDemo(state: DemoState): Promise<void> {
  // Start transactions synchronously once loaded. IndexedDB orders transactions on
  // this store; no JavaScript save queue can be stranded behind a page reload.
  return ready ? write(ready, state) : open().then((db) => write(db, state));
}
