import { test, expect, type Page } from "@playwright/test";

async function openPoster(page: Page) {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "小艺Work 任务输入", exact: true })
    .fill("帮我做一张华为折叠PC的宣传海报");
  await page.getByRole("button", { name: "发送请求" }).click();
  return page.getByRole("textbox", { name: "海报修改要求" });
}
test("steps keep their adopted swatches, edit the current value and survive reload", async ({
  page,
}) => {
  const field = await openPoster(page);
  const rows = page.locator(".pe-steps li");
  for (const [i, prompt] of [
    "标题改为红色。",
    "第二行卖点改为『折叠随行』。",
    "标题改为蓝色。",
  ].entries()) {
    await field.fill(prompt);
    await field.press("Enter");
    await expect(rows).toHaveCount(i + 1);
  }
  const first = rows.first().locator(".ic-sentence-token");
  await first.focus();
  await expect(page.locator('[data-target="title"]')).toHaveClass(/hot/);
  await first.press("Enter");
  const hex = page.getByRole("textbox", { name: /HEX/ });
  const blue = await hex.inputValue();
  await expect(first).toContainText("红色");
  await hex.fill("#123456");
  await page.locator(".input-controls-popover .ic-footer-confirm").click();
  await expect(rows).toHaveCount(4);
  await first.click();
  await expect(hex).toHaveValue("#123456");
  await page.locator(".input-controls-popover .ic-footer-confirm").click();
  await expect(rows).toHaveCount(4);
  await rows.last().getByRole("button", { name: /撤销/ }).click();
  await first.click();
  await expect(hex).toHaveValue(blue);
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(rows).toHaveCount(4);
  await expect(rows.last()).toHaveAttribute("data-applied", "false");
  await rows.last().getByRole("button", { name: /重做/ }).click();
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute(
    "data-value",
    "折叠随行",
  );
  await page.locator('[data-target="title"]').hover();
  await expect(page.locator(".pe-history")).toHaveCount(0);
});
test("edit steps fit on one line with long values and an undo or redo action", async ({ page }) => {
  const field = await openPoster(page);
  const value = "展开即进入随行工作台，让每一处灵感都能立刻开始创作";
  await field.fill("第二行卖点改为『" + value + "』");
  await field.press("Enter");

  const list = page.getByRole("complementary", { name: "修改步骤" });
  const row = list.locator("li");
  const chip = row.getByRole("button", { name: new RegExp(value) });
  const undo = row.getByRole("button", { name: "撤销第二行卖点" });
  const redo = row.getByRole("button", { name: "重做第二行卖点" });
  for (const width of [1440, 1024, 800]) {
    await page.setViewportSize({ width, height: 900 });
    const fits = () => row.evaluate(entry => {
      const bounds = entry.getBoundingClientRect();
      const children = [...entry.children].map(item => item.getBoundingClientRect());
      const middle = bounds.top + bounds.height / 2;
      return bounds.height <= 40 &&
        children.every(({ top, height, left, right }) =>
          Math.abs(top + height / 2 - middle) <= 1 &&
          left >= bounds.left && right <= bounds.right + 1);
    });
    await expect(chip).toBeVisible();
    await expect(undo).toBeVisible();
    await expect.poll(fits).toBe(true);
    await undo.click();
    await expect(row.locator(".pe-step-status")).toHaveText("已撤销");
    await expect(redo).toBeVisible();
    await expect.poll(fits).toBe(true);
    await redo.click();
    await expect(chip).toBeVisible();
  }
  await chip.press("Enter");
  await expect(page.getByRole("dialog").getByRole("textbox")).toHaveValue(value);
});

test("left Command taps, hold, chords, IME and blur share one dictation session", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.starts = 0;
    w.stops = 0;
    w.SpeechRecognition = class {
      onstart = () => {};
      onend = () => {};
      start() {
        w.starts++;
        this.onstart();
      }
      stop() {
        w.stops++;
        this.onend();
      }
      abort() {
        this.onend();
      }
    };
  });
  const field = await openPoster(page);
  await field.focus();
  const counts = () =>
    page.evaluate(() => [(window as any).starts, (window as any).stops]);
  const tap = () => page.keyboard.press("MetaLeft");
  await tap();
  await tap();
  await expect.poll(counts).toEqual([1, 0]);
  await tap();
  await tap();
  await expect.poll(counts).toEqual([1, 1]);
  await page.keyboard.down("MetaLeft");
  await expect.poll(counts).toEqual([2, 1]);
  await page.keyboard.up("MetaLeft");
  await expect.poll(counts).toEqual([2, 2]);
  await page.keyboard.press("MetaLeft+a");
  await field.dispatchEvent("compositionstart");
  await tap();
  await tap();
  await field.dispatchEvent("compositionend");
  await expect.poll(counts).toEqual([2, 2]);
  await page.keyboard.down("MetaLeft");
  await expect.poll(counts).toEqual([3, 2]);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.keyboard.up("MetaLeft");
  await expect.poll(counts).toEqual([3, 3]);
});
