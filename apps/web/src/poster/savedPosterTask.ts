import {newDemoDraft, type DemoState} from '../../../../packages/core/workbuddy-demo-state';
import {generatePoster} from './template';

export const savedPosterTaskTitle = '生成推广海报';

/** Add a ready local template task without changing the active draft or existing edits. */
export async function ensureSavedPosterTask(state: DemoState): Promise<DemoState> {
  const posters=state.drafts.filter(d=>d.requests[0]?.artifacts?.some(a=>a.poster));
  const existing=posters.find(d=>d.title===savedPosterTaskTitle) ?? posters[0];
  if(existing) {
    if(existing.title===savedPosterTaskTitle)return state;
    return {...state,drafts:state.drafts.map(d=>d.id===existing.id?{...d,title:savedPosterTaskTitle}:d)};
  }
  const prompt='帮我做一张华为折叠 PC 的宣传海报';
  const artifact=await generatePoster(prompt,new AbortController().signal);
  const draft={...newDemoDraft(),title:savedPosterTaskTitle};
  draft.requests=[{id:crypto.randomUUID(),at:Date.now(),text:prompt,parameters:[],materials:[],status:'complete',artifacts:[artifact]}];
  return {...state,drafts:[draft,...state.drafts]};
}
