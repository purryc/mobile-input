import assert from "node:assert/strict";
import test from "node:test";
import { flowNodes } from "./slide-flow";

// Heading and body must remain one node even if Vision returns its lines out of order.
test("scan keeps every heading and the complete note within its column", () => {
  const line = (text: string, x: number, y: number) => ({text, x, y, height: .03, confidence: .98});
  const left = [line("期望的目标", .15, .4), line("平衡目标", .151, .46), line("与资源", .15, .51)];
  const right = [line("确定时间框架", .71, .398), line("按季度推进", .70, .459)];
  assert.deepEqual(flowNodes([...left, ...right].reverse()), ["期望的目标\n平衡目标与资源","确定时间框架\n按季度推进"]);
  assert.deepEqual(flowNodes([...left, right[0]]), []);
  assert.deepEqual(flowNodes([...left, ...right, line("额外分支", .15, .85)]), []);
  assert.deepEqual(flowNodes([...left, ...right, line("字".repeat(37), .7, .51)]), []);
});
