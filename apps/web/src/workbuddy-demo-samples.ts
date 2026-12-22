import {
  editDemoText,
  newDemoDraft,
  type DemoState,
} from "../../../packages/core/workbuddy-demo-state";

export const presentationPrompt = "我想做一个简短的演讲报告，介绍今年要发布的产品。背景用灰色，字体用黑色，主题色用红色。我有一些本地文档作为大纲参考，还有老板写的一些重点，我扫描给你。另外要添加一些产品图片。布局我画一下，左边是今年的产品总览，右边是分产品的介绍。整体视觉风格参考我这个截屏。";

export function ensurePromptSamples(state: DemoState): DemoState {
  const existing = state.drafts.find(d => d.sample === "prompt");
  const prompt = existing ?? editDemoText({ ...newDemoDraft(), sample: "prompt" }, presentationPrompt);
  // Keep legacy comparison drafts intact, but never reopen a hidden sample.
  const retired = state.drafts.some(d => d.id === state.active && d.sample === "styles");
  if (existing && !retired) return state;
  return {
    ...state,
    active: retired ? prompt.id : state.active,
    drafts: existing ? state.drafts : [...state.drafts, prompt],
  };
}
