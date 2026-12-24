import { gptDecision, gptDeep } from "./workbuddy-openai.js";
import { operations, type SemanticPlan } from "../packages/core/workbuddy-semantic.js";

const schema = {
  type:"OBJECT", properties:{
    route:{type:"STRING",enum:["edit","clarify","generate"]},
    correction:{type:"BOOLEAN"}, clarification:{type:"STRING"}, incomplete:{type:"BOOLEAN"},
    actions:{type:"ARRAY", maxItems:10, items:{type:"OBJECT",properties:{
      target:{type:"INTEGER"}, others:{type:"ARRAY",items:{type:"INTEGER"}},
      kind:{type:"STRING",enum:operations}, value:{type:"STRING"}
    }}}
  }
};

// The fast model can return a complete plan or delegate the entire turn.
// Never execute a partial plan. The deep model sees the original context only.
const fastSchema = {
  ...schema, properties: {
    ...schema.properties,
    route: {type:"STRING",enum:[...schema.properties.route.enum,"deep"]},
  },
};
const routing = `你负责快速决策。能直接执行的操作直接给完整计划，包括指定原文替换、样式修改、指向和控件推荐。
优先检查请求范围。pages 是全篇目录，targets 仅是当前页快捷操作清单。凡提到其他页、全部页或翻页，一律 route=deep，actions=[]。其他页的对象有意省略，深度模型可访问所有页，绝不能因此 clarify 或要求用户先翻页。例如当前为第1页，“第五页加上我的手写流程”返回 deep。凡需创作、润色、改写语气、翻译、总结、推理或复杂的多目标组合，请返回 route=deep，actions=[]，交由深度模型处理。不要把文风要求写进画布。信息不足或指令未说完用 clarify。`;

export async function decideEdit(prompt:string, deepPrompt:string, currentIds:Set<number>, signal:AbortSignal):Promise<SemanticPlan> {
  if (process.env.WORKBUDDY_OFFLINE === "1") throw Error("编辑模型未连接");
  const result = await gptDecision([{text:prompt+"\n"+routing}],fastSchema,signal);
  if (result?.route !== "deep") {
    const plan:SemanticPlan = result;
    if (plan?.actions?.some(a=>![a.target,...(a.others??[])].every(id=>currentIds.has(id))))
      throw Error("无法确认修改对象，请重新指定");
    return plan;
  }
  if (!Array.isArray(result.actions) || result.actions.length) throw Error("编辑计划无效，请重试");
  signal.throwIfAborted();
  return gptDeep([{text:deepPrompt}],schema,signal);
}
