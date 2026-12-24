import {newDemoDraft, type DemoState} from '../../../../packages/core/workbuddy-demo-state';
import {generatePoster} from './template';

export const savedPosterTaskTitle = '生成推广海报';

/** Add a ready local template task without changing the active draft or existing edits. */
export async function ensureSavedPosterTask(state: DemoState): Promise<DemoState> {
  const existing = state.drafts.find(d => d.sample === "poster" ||
    (d.title === savedPosterTaskTitle && d.requests[0]?.artifacts?.some(a => a.poster)));
  if (existing) {
    if (existing.sample === "poster") return state;
    return { ...state, drafts: state.drafts.map(d => d === existing ? { ...d, sample: "poster" } : d) };
  }
  const prompt='帮我做一张华为折叠 PC 的宣传海报';
  const artifact=await generatePoster(prompt,new AbortController().signal);
  const draft={...newDemoDraft(),sample:"poster" as const,title:savedPosterTaskTitle};
  draft.requests=[{id:crypto.randomUUID(),at:Date.now(),text:prompt,parameters:[],materials:[],status:'complete',artifacts:[artifact]}];
  return {...state,drafts:[draft,...state.drafts]};
}
