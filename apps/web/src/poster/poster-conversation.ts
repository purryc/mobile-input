import {
  featureRows,
  featureTrack,
  targetLabel,
  type Poster,
  type PosterTurn,
} from "../../../../packages/core/workbuddy-poster";
import {
  originalSubtitle,
  styleOf,
} from "../../../../packages/core/poster-adjustments";
import {
  printedIds,
  printedObjects,
} from "../../../../packages/core/poster-print";

export function isPosterQuestion(raw: string) {
  const words = raw.replace(/「[^」]*」|『[^』]*』|“[^”]*”|"[^"]*"/gu, "");
  return /[？?]|(?:怎么|如何|为什么|为何|哪种|哪些|有什么|有什么建议|你觉得|建议一下|给.{0,8}建议|解释一下|评价一下|有没有|能否|是否|请问|能不能|合适不合适|好不好|给.{0,8}思路|帮我想|推荐.{0,10}(?:文案|写法|方案)|提.{0,4}建议)|(?:吗|呢)[。！\s]*$|^(?:what|why|which|how|could|should|suggest|explain)\b/i.test(
    words,
  );
}

export function writeTurn(p: Poster, turn: PosterTurn): Poster {
  const conversation = p.conversation ?? {
    legacyCount: p.log.length,
    turns: [],
  };
  const turns = conversation.turns.some((t) => t.id === turn.id)
    ? conversation.turns.map((t) => (t.id === turn.id ? turn : t))
    : [...conversation.turns, turn];
  return { ...p, conversation: { ...conversation, turns } };
}

// Only short textual descriptions cross the model boundary. Uploaded pixels stay local.
export function questionContext(p: Poster) {
  const objects: Record<string, string> = {
    主标题: p.title.entries[p.title.index].value,
    副标题: styleOf(p, "subtitle").text ?? originalSubtitle,
    产品图: p.product.entries[p.product.index].value
      ? "用户已替换产品图"
      : "模板折叠PC",
    背景: styleOf(p, "background").color ?? "奶白浅粉",
  };
  for (const row of featureRows) {
    const caption = featureTrack(p, row.caption);
    objects[targetLabel(row.caption)] = caption.entries[caption.index].value;
    const icon = featureTrack(p, row.icon);
    objects[targetLabel(row.icon)] =
      icon.entries[icon.index].value || "模板图标";
  }
  for (const id of printedIds)
    objects[targetLabel(id)] = styleOf(p, id).text ?? printedObjects[id].text;
  return Object.entries(objects)
    .map(([k, v]) => k + "：" + v.slice(0, 300))
    .join("\n");
}
