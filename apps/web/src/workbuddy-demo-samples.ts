import {
  editDemoText,
  newDemoDraft,
  type DemoState,
} from "../../../packages/core/workbuddy-demo-state";
import { createPrototypeDeck } from "../../../packages/core/prototype-canvas";
import type { Prototype } from "../../../packages/core/workbuddy-prototype";
import { ensureSavedPresentationTask } from "./presentation/seed";

export const orderingSampleTitle = "编辑海底捞订餐小程序";

function orderingSample() {
  const text = "帮我生成一个海底捞的订餐APP";
  const prototype: Prototype = {
    platform: "mini",
    brand: "海底捞 · 到店自取",
    accent: "#C32124",
    art: {
      theme: "linen", medium: "vector", motif: "orbit", scene: "",
      mark: "M2 15H30Q29 26 20 27H12Q3 26 2 15ZM9 29H23V31H9ZM8 12C1 8 12 6 7 2C17 6 6 9 11 12ZM16 12C9 8 20 5 15 0C25 5 14 9 19 12ZM24 12C17 8 28 6 23 2C33 6 22 9 27 12Z",
    },
    screens: [
      {
        title: "今天吃哪一锅？", subtitle: "选一份火锅套餐，约好时间到店取餐。",
        layout: "cards", action: "去选取餐时间", destination: 2,
        items: [
          { binding: "meal", label: "番茄牛肉单人餐 · ¥48", detail: "浓香番茄锅底、肥牛卷、时蔬和米饭", icon: "heart" },
          { binding: "meal", label: "麻辣双人餐 · ¥98", detail: "牛油麻辣锅底、手打虾滑、毛肚和鲜切牛肉", icon: "star" },
          { binding: "meal", label: "鸳鸯分享餐 · ¥168", detail: "番茄麻辣双拼锅底、牛羊肉拼盘和菌菇", icon: "bag" },
        ],
      },
      {
        title: "填写取餐信息", subtitle: "海底捞 · 湖滨店，取餐时请出示订单。",
        layout: "form", action: "核对订单", destination: 3,
        items: [
          { binding: "name", label: "取餐人", detail: "怎么称呼你？", icon: "user" },
          { binding: "time", label: "预计到店时间", detail: "例如今天 18:30", icon: "clock" },
        ],
      },
      {
        title: "确认订单", subtitle: "海底捞 · 湖滨店自取",
        layout: "list", action: "确认订餐", destination: 3,
        items: [
          { binding: "meal", label: "火锅套餐", detail: "未选择套餐", icon: "bag" },
          { binding: "name", label: "取餐人", detail: "未填写称呼", icon: "user" },
          { binding: "time", label: "预计到店时间", detail: "未填写时间", icon: "clock" },
        ],
      },
    ],
  };
  const liveDeck = createPrototypeDeck(prototype, text);
  const hero = liveDeck.pages[0].objects.find(o => o.id === "product")!;
  hero.entries[0].value.src = "./assets/xiaoyi-work/hotpot.svg";
  const draft = newDemoDraft();
  draft.sample = "haidilao";
  draft.title = orderingSampleTitle;
  draft.requests = [{
    id: crypto.randomUUID(), at: Date.now(), text, status: "complete",
    parameters: [], materials: [],
    artifacts: [{
      id: crypto.randomUUID(), kind: "prototype", model: "local-template",
      title: "海底捞订餐小程序", prototype, liveDeck,
    }],
  }];
  return draft;
}

export function ensureDemoSamples(state: DemoState): DemoState {
  const saved = ensurePromptSamples(ensureSavedPresentationTask(state));
  if (saved.drafts.some(d => d.sample === "haidilao")) return saved;
  return { ...saved, drafts: [...saved.drafts, orderingSample()] };
}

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
