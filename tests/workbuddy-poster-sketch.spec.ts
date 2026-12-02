import { test, expect, type Page } from "@playwright/test";

async function poster(page: Page) {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "小艺Work 任务输入", exact: true })
    .fill("帮我做一张华为折叠PC的宣传海报");
  await page.getByRole("button", { name: "发送请求" }).click();
  return async (text: string) => {
    const field = page.getByRole("textbox", { name: "海报修改要求" });
    await field.fill(text);
    await field.press("Enter");
  };
}
async function draw(page: Page) {
  const board = page.locator(".pe-sketchpad .ic-agent-sketch-surface");
  await expect(board).toBeVisible();
  const b = (await board.boundingBox())!;
  const paths = [
    Array.from({ length: 25 }, (_, i) => [
      0.56 + 0.065 * Math.cos((i * Math.PI) / 12),
      0.21 + 0.1 * Math.sin((i * Math.PI) / 12),
    ]),
    [
      [0.56, 0.31],
      [0.51, 0.5],
      [0.53, 0.62],
      [0.38, 0.67],
      [0.36, 0.87],
      [0.3, 0.88],
    ],
    [
      [0.53, 0.34],
      [0.47, 0.47],
      [0.34, 0.44],
    ],
    [
      [0.54, 0.63],
      [0.47, 0.73],
      [0.49, 0.86],
      [0.42, 0.88],
    ],
  ];
  for (const path of paths) {
    await page.mouse.move(
      b.x + b.width * path[0][0],
      b.y + b.height * path[0][1],
    );
    await page.mouse.down();
    for (const [x, y] of path.slice(1))
      await page.mouse.move(b.x + b.width * x, b.y + b.height * y, {
        steps: 2,
      });
    await page.mouse.up();
  }
  await page.getByRole("button", { name: "放到海报" }).click();
}
const live = process.env.XIAOYI_LIVE_COMPOSITION === "1";
test("place, rotate, redraw and generate an independent foreground, delete and restore", async ({
  page,
}) => {
  test.setTimeout(live ? 180000 : 35000);
  let requests = 0;
  if (!live) {
    await page.route("**/poster-compose", async (r) => {
      requests++;
      const data = r.request().postDataJSON();
      expect(data.marked).not.toBe(data.reference);
      const bytes = await page.request.get(
        "/assets/xiaoyi-work/poster/original-objects.png",
      );
      await r.fulfill({
        json: {
          image: {
            mime: "image/png",
            data: (await bytes.body()).toString("base64"),
          },
        },
      });
    });
    await page.route("**/poster-subjects", async (r) => {
      const a = await page.request.get(
        "/assets/xiaoyi-work/poster/original-objects.png",
      );
      await r.fulfill({
        json: [
          {
            png: "data:image/png;base64," + (await a.body()).toString("base64"),
            width: 720,
            height: 960,
            outline: "M0 0 L720 0 L720 960 L0 960 Z",
          },
        ],
      });
    });
  }
  const command = await poster(page);
  const paper = (await page.locator(".pe-paper").boundingBox())!;
  await page.mouse.click(
    paper.x + paper.width * 0.2,
    paper.y + paper.height * 0.38,
  );
  await command("这里增加一个坐着使用电脑的人，我来画一下");
  await draw(page);
  const layer = page.locator(".pe-placement");
  const corner = layer.locator('[aria-label="等比缩放"]').last(),
    hit = (await corner.boundingBox())!;
  const rect = layer.locator("rect[stroke-dasharray]"),
    initial = await rect.getAttribute("width");
  await page.mouse.move(hit.x + hit.width / 2, hit.y + hit.height / 2);
  await page.mouse.down();
  await page.mouse.move(hit.x + 12, hit.y + 14, { steps: 4 });
  await page.mouse.up();
  expect(await rect.getAttribute("width")).not.toBe(initial);
  const area = (await rect.boundingBox())!,
    oldX = await rect.getAttribute("x");
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    area.x + area.width / 2 + 16,
    area.y + area.height / 2 + 10,
    { steps: 4 },
  );
  await page.mouse.up();
  expect(await rect.getAttribute("x")).not.toBe(oldX);
  const handle = layer.locator('[aria-label="旋转草图"]');
  const h = (await handle.boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + 15, h.y + 6, { steps: 5 });
  await page.mouse.up();
  const placement = () =>
    layer.locator("[data-sketch-ink] > g").getAttribute("transform");
  const rotation = await placement();
  expect(rotation).not.toMatch(/^rotate\(0 /);
  await page.getByRole("button", { name: "重画", exact: true }).click();
  await page.getByRole("button", { name: "放到海报" }).click();
  expect(await placement()).toBe(rotation);
  await page.locator(".pe-placement").screenshot({
    path: "artifacts/workbuddy-demo/poster/sketch-placement.png",
  });
  await page.getByRole("button", { name: "确认生成" }).click();
  const shape = page.locator(".pe-paint path[data-scene-id]");
  await expect(shape).toHaveCount(1, { timeout: live ? 150000 : 12000 });
  if (!live) expect(requests).toBe(1);
  if (live)
    await page.locator(".pe-stage").screenshot({
      path: "artifacts/workbuddy-demo/poster/live-sketch-person.jpg",
    });
  const id = await shape.getAttribute("data-scene-id");
  await shape.click({force:true});
  await page.getByRole("button", { name: "删除对象", exact: true }).click();
  await expect(shape).toHaveCount(0);
  await page.getByRole("button", { name: "撤销删除对象" }).click();
  await expect(shape).toHaveCount(1);
  await page.reload();
  await expect(shape).toHaveAttribute("data-scene-id", id!);
});
test("layout from sketch keeps targets editable and preserves the draft across failure and retry", async ({
  page,
}) => {
  test.setTimeout(live ? 180000 : 30000);
  let attempts = 0;
  if (!live)
    await page.route("**/poster-compose", (r) =>
      ++attempts === 1
        ? r.fulfill({ status: 503, json: { error: "合成服务暂不可用" } })
        : r.fulfill({
            json: {
              boxes: { title: { x: 85, y: 140, width: 400, height: 171 } },
            },
          }),
    );
  const command = await poster(page);
  await command("重新做一下布局，把标题排在海报下方，产品放在上方，我来画一下");
  await draw(page);
  await page.getByRole("button", { name: "确认生成" }).click();
  if (!live) {
    await expect(page.locator(".pe-fixed-status")).toContainText("暂不可用");
    await expect(page.locator(".pe-steps li")).toHaveCount(0);
    await page.getByRole("button", { name: "确认生成" }).click();
  }
  await expect(page.locator(".pe-steps li")).toContainText("海报布局", {
    timeout: live ? 150000 : 10000,
  });
  if (live)
    await page.locator(".pe-stage").screenshot({
      path: "artifacts/workbuddy-demo/poster/live-sketch-layout.jpg",
    });
  await command("把标题改成『自由办公』");
  await expect(page.locator(".pe-title-art")).toHaveAttribute(
    "data-title",
    "自由办公",
  );
  await page.getByRole("button", { name: "撤销海报布局" }).click();
  await expect(page.locator(".pe-title-art")).toHaveAttribute(
    "data-title",
    "自由办公",
  );
});
test("resolved picker stays open across hover, then collapses and can reopen; delete is reversible", async ({
  page,
}) => {
  const command = await poster(page);
  for (const target of ["brand", "icon1"]) {
    await page.locator(`[data-target="${target}"]`).hover();
    const actions = page.locator(`.pe-widget-pair[data-owner="${target}"]`);
    await expect(actions.getByRole("button", {name:"删除对象"})).toBeVisible();
    await expect(actions).toHaveText("");
  }
  await command("标题改成红色");
  const picker = page.getByRole("dialog", { name: "标题 · 颜色" });
  await expect(picker).toBeVisible();
  const product = page.locator('[data-target="product"]'),
    title = page.locator('[data-target="title"]');
  await product.hover();
  await expect(picker).toBeVisible();
  await product.click();
  await expect(picker).toHaveCount(0);
  await page.keyboard.press("Escape");
  await title.focus();
  const titleChip = page.locator(
    '.pe-widget-pair[data-owner="title"] .ic-sentence-token',
  );
  await expect(titleChip).toHaveAttribute("aria-expanded", "false");
  await titleChip.click();
  await expect(page.locator(".pe-widget-body input").first()).toBeVisible();
  await page.getByRole("button", { name: "删除对象", exact: true }).click();
  await expect(title).toHaveCount(0);
  await page.getByRole("button", { name: "撤销删除对象" }).click();
  await expect(title).toHaveCount(1);
});
test("voice error stays at the foot of a narrow canvas while the cursor moves", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 768 });
  await page.addInitScript(() => {
    (window as any).SpeechRecognition = class {
      onstart = () => {};
      onend = () => {};
      start() {
        this.onstart();
      }
      stop() {
        this.onend();
      }
      abort() {
        this.onend();
      }
    };
  });
  await poster(page);
  await page.getByRole("button", { name: "点击说" }).click();
  await page.getByRole("button", { name: "停止", exact: true }).click();
  const notice = page.locator(".pe-stage > .pe-fixed-status");
  await expect(notice).toContainText("未识别到文字");
  await page.locator('[data-target="icon1"]').hover();
  const before = await notice.boundingBox();
  await page.locator('[data-target="caption3"]').hover();
  expect(await notice.boundingBox()).toEqual(before);
  expect(before!.width).toBeGreaterThan(180);
});
