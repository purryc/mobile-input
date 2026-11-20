import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const prompt = "帮我做一张华为折叠 PC 的宣传海报";
const first = "把标题改成『展开，是大屏工作台』。";
const second = "中间这台电脑也换掉，我来截一张。";
const type = async (page: Page, text: string) => {
  const field = page.getByRole("textbox", { name: "海报修改要求" });
  await field.fill(text);
  await field.press("Enter");
};
// Step through semantic arrival and the 1.5 s local edit independently of window animation or OS sleep.
async function holdEditClock(page: Page) {
  await page.clock.install({time:new Date("2026-01-01T12:00:00Z")});
  await page.clock.pauseAt(new Date("2026-01-01T12:01:00Z"));
}
async function generate(page: Page, initial = prompt) {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "小艺Work 任务输入", exact: true })
    .fill(initial);
  await page.getByRole("button", { name: "发送请求", exact: true }).click();
  await expect(page.getByRole("region", { name: "海报编辑" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "对话", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
}
const title = (p: Page) => p.locator(".pe-title-art");
const product = (p: Page) => p.locator('[data-target="product"]');
const capture = (p: Page) =>
  p.getByRole("button", { name: "截取产品图", exact: true });
async function recognition(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.SpeechRecognition = class {
      start() {
        w.posterVoice = this;
        this.onstart();
      }
      stop() {
        this.onend();
      }
      abort() {}
      onstart = () => {};
      onend = () => {};
    };
    w.say = (words: string[], final: boolean[]) =>
      w.posterVoice.onresult({
        results: words.map((text, i) => ({
          0: { transcript: text },
          isFinal: final[i],
        })),
      });
  });
}
test("continuous dictation commits only final clauses, keeps listening and assigns prompts", async ({
  page,
}) => {
  await recognition(page);
  await generate(page);
  await holdEditClock(page);
  await page.getByRole("button", { name: "点击说" }).click();
  await page.evaluate(() => (window as any).say(["把标题改成"], [false]));
  await expect(page.locator(".pe-frost")).toHaveCount(0);
  await page.evaluate(
    (text) => (window as any).say([text, "中间这台"], [true, false]),
    first,
  );
  await page.clock.runFor(450);
  await expect(page.locator(".pe-frost")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "停止", exact: true }),
  ).toBeVisible();
  await page.evaluate(
    ([a, b]) => {
      (window as any).say([a, b], [true, true]);
      (window as any).say([a, b], [true, true]);
    },
    [first, second],
  );
  await expect(capture(page)).toBeVisible();
  await page.getByRole("button", { name: "停止", exact: true }).click();
  await page.clock.runFor(1550);
  await expect(title(page)).toHaveAttribute("data-title", "展开，是大屏工作台");
  await page.locator('[data-target="title"]').hover();
  await expect(page.locator("div.pe-bubble.pe-title")).toContainText(first);
  await page.getByRole("button", { name: "对话", exact: true }).click();
  await expect(
    page.locator(".pe-chat p").filter({ hasText: first }),
  ).toHaveCount(1);
});
test("pointing resolves this product and cancelled selection preserves poster", async ({
  page,
}) => {
  await recognition(page);
  await generate(page);
  await page.getByRole("button", { name: "点击说" }).click();
  await product(page).hover();
  await page.evaluate(() => (window as any).say(["这里改一下"], [false]));
  await expect(page.locator(".pe-point")).toContainText("这里");
  await expect(capture(page)).toHaveCount(0);
  await page.evaluate(() => (window as any).say(["换掉这个"], [true]));
  await capture(page).hover();
  await page.route("**/system-capture", (r) =>
    r.fulfill({ json: { cancelled: true } }),
  );
  await capture(page).click();
  await page.getByRole("button", { name: "系统截图" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(product(page)).toHaveJSProperty("tagName", "polygon");
  await expect(page.getByRole("button", { name: "撤销产品图" })).toHaveCount(0);
});
test("real Vision matte, independent object histories and task restore", async ({
  page,
  context,
}) => {
  test.skip(process.platform !== "darwin", "Local Vision requires macOS");
  await generate(page);
  await type(page, first + second);
  const source = await context.newPage();
  const jpg = readFileSync("tests/fixtures/poster/product.jpg").toString(
    "base64",
  );
  await source.setContent(
    '<body style="margin:0"><img width="520" src="data:image/jpeg;base64,' +
      jpg +
      '"></body>',
  );
  const png = await source.locator("img").screenshot();
  await source.close();
  await page.route("**/system-capture", (r) =>
    r.fulfill({ json: { ok: true, data: png.toString("base64") } }),
  );
  await capture(page).click();
  await page.getByRole("button", { name: "系统截图" }).click();
  await page.getByRole("button", { name: "采用主体" }).click();
  await expect(product(page)).toHaveJSProperty("tagName", "path");
  const history = async (target: "title" | "product", label: string) => {
    await page.locator('[data-target="' + target + '"]').focus();
    await page.getByRole("button", { name: label, exact: true }).click();
  };
  await history("title", "撤销标题");
  await expect(product(page)).toHaveJSProperty("tagName", "path");
  await history("title", "重做标题");
  await expect(title(page)).toHaveAttribute("data-title", "展开，是大屏工作台");
  await history("product", "撤销产品图");
  await expect(product(page)).toHaveJSProperty("tagName", "polygon");
  await expect(title(page)).toHaveAttribute("data-title", "展开，是大屏工作台");
  await history("product", "重做产品图");
  await page.getByRole("button", { name: "新建演示", exact: true }).click();
  await page
    .getByRole("button", { name: "华为折叠PC海报宣传", exact: true })
    .click();
  await page.reload();
  await expect(product(page)).toHaveJSProperty("tagName", "path");
  await expect(title(page)).toHaveAttribute("data-title", "展开，是大屏工作台");
  await expect(
    page.getByRole("button", { name: "对话", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
});
test("IME, superseding title and resizing the canvas during processing", async ({
  page,
}) => {
  await generate(page, prompt + "，标题用『灵感随行』。");
  await expect(title(page)).toHaveAttribute("data-title", "灵感随行");
  await holdEditClock(page);
  const field = page.getByRole("textbox", { name: "海报修改要求" });
  await field.fill(first);
  await field.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(page.locator(".pe-frost")).toHaveCount(0);
  await field.press("Enter");
  await page.clock.runFor(450);
  await expect(page.locator(".pe-frost")).toBeVisible();
  await type(page, "把标题改成『让想法，在此展开』。");
  await page.clock.runFor(450);
  const toggle = page.getByRole("button", { name: "对话", exact: true });
  for (const width of [1180, 960, 1440]) {
    await toggle.click();
    await page.setViewportSize({ width, height: 900 });
    const inside = await page
      .locator(".pe-frost rect")
      .first()
      .evaluate((el) => {
        const mask = el.getBoundingClientRect(),
          paper = el.closest("svg")!.getBoundingClientRect();
        return Math.abs((mask.x - paper.x) / paper.width - 43 / 720) < 0.003;
      });
    expect(inside).toBeTruthy();
  }
  await page.clock.runFor(1550);
  await expect(title(page)).toHaveAttribute("data-title", "让想法，在此展开");
  await page.locator('[data-target="title"]').focus();
  await page.getByRole("button", { name: "撤销标题" }).click();
  await expect(title(page)).toHaveAttribute("data-title", "灵感随行");
});
test("failed generation retries original request and missing speech service retains keyboard editing", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechRecognition", { value: undefined });
    Object.defineProperty(window, "webkitSpeechRecognition", {
      value: undefined,
    });
  });
  await page.route("**/poster/original.png", (r) =>
    r.fulfill({ status: 503, body: "temporary" }),
  );
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "小艺Work 任务输入", exact: true })
    .fill(prompt);
  await page.getByRole("button", { name: "发送请求", exact: true }).click();
  await expect(page.getByText("海报素材未能加载，请重试。")).toBeVisible();
  await page.unroute("**/poster/original.png");
  await page
    .getByRole("button", { name: /重试|重新生成/ })
    .first()
    .click();
  await expect(page.getByRole("region", { name: "海报编辑" })).toBeVisible();
  await page.getByRole("button", { name: "点击说" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "直接键入" }),
  ).toBeVisible();
  await type(page, first);
  await expect(title(page)).toHaveAttribute("data-title", "展开，是大屏工作台");
});
