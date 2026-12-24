import { test, expect, type Page, type Locator } from "@playwright/test";
import { mockEditModel } from "./fixtures/edit-model";
test.beforeEach(mockEditModel);
import { readFileSync } from "node:fs";
test.use({ viewport: { width: 1440, height: 1024 } });
async function installVoice(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.voiceStarts = 0;
    w.SpeechRecognition = class {
      onstart = () => {};
      onend = () => {};
      onresult = (e: any) => {};
      start() {
        w.engine = this;
        w.voiceStarts++;
        this.onstart();
      }
      stop() {
        this.onend();
      }
      abort() {}
    };
    w.say = (texts: string[], finals: boolean[] = texts.map(() => true)) =>
      w.engine.onresult({
        results: texts.map((t, i) => ({
          0: { transcript: t },
          isFinal: finals[i],
        })),
      });
  });
}
async function open(page: Page) {
  await installVoice(page);
  await page.goto("/");
  await page
    .getByRole("button", { name: "编辑产品演示 PPT", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "PPT Live 编辑" }),
  ).toBeVisible();
}
const field = (p: Page) => p.getByRole("textbox", { name: "PPT 修改要求" });
const item = (p: Page, id: string) =>
  p.locator(`.ld-paper-host [data-slide-object="${id}"]`);
const go = (p: Page, n: number) =>
  p.getByRole("button", { name: new RegExp(`^第 ${n} 页 `) }).click();
async function type(p: Page, t: string) {
  await field(p).fill(t);
  await field(p).press("Enter");
}
async function openCanvasChip(page: Page) {
  const pair = page.locator(".pe-widget-pair");
  await expect(pair).toHaveAttribute("data-open","false");
  await expect(pair.locator(".pe-widget-body")).toHaveCount(0);
  await pair.locator(".pe-object-chip-anchor button").click();
  await expect(pair.locator(".pe-widget-body")).toBeVisible();
}
const say = (p: Page, texts: string[], finals?: boolean[]) =>
  p.evaluate(({ texts, finals }) => (window as any).say(texts, finals), {
    texts,
    finals,
  });

test("slide fills the stage while five history rows scroll independently", async ({page}) => {
  await open(page);
  const slide = page.locator(".ld-paper-host");
  const heading = page.locator(".ld-steps-heading");
  const history = page.getByRole("list", { name: "修改记录" });
  const rows = history.locator("li");
  const owners = ["主标题", "副标题", "产品定位", "展开尺寸", "半折尺寸", "产品重量", "资料注释"];
  for (const [i, owner] of owners.entries()) {
    await type(page, owner + "改成红色");
    await expect(rows.filter({has: page.locator('[aria-label="已完成"]')})).toHaveCount(i + 1);
  }
  await expect(heading).toContainText("7/7");
  await expect(rows.last()).toBeInViewport({ratio: 1});
  await expect(rows.first()).not.toBeInViewport();
  expect(await history.evaluate(el => el.clientHeight)).toBe(5 * (await rows.first().boundingBox())!.height);
  const pinned = await heading.boundingBox();
  await history.hover();
  await page.mouse.wheel(0, -400);
  await expect(rows.first()).toBeInViewport({ratio: 1});
  expect(await heading.boundingBox()).toEqual(pinned);
  await rows.first().locator(".ld-step-value").click();
  await expect(page.locator(".pe-widget-body")).toBeVisible();
  await heading.hover();
  await history.evaluate(el => el.scrollTop = el.scrollHeight);
  await expect(page.locator(".pe-widget-body")).toHaveCount(0);

  for (const [width, height] of [[1440, 1024], [1280, 720], [800, 900]]) {
    await page.setViewportSize({width, height});
    for (const action of ["展开对话", "收起对话"]) {
      await page.getByRole("button", {name: action, exact: true}).click();
      const available = await page.locator(".ld-stage").evaluate(el => {
        const css = getComputedStyle(el);
        const w = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
        const h = el.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
        return Math.min(w, h * 16 / 9);
      });
      const box = (await slide.boundingBox())!;
      expect(Math.abs(box.width - available)).toBeLessThan(1);
      expect(Math.abs(box.height - box.width * 9 / 16)).toBeLessThan(1);
      await heading.click();
      await expect(history).toHaveCount(0);
      expect(await slide.boundingBox()).toEqual(box);
      await heading.click();
      await expect(rows.last()).toBeInViewport({ratio: 1});
      expect(await slide.boundingBox()).toEqual(box);
    }
  }
});

test("compact history shows only the latest step and spins only during processing", async ({page}) => {
  await open(page);
  await type(page, "主标题改成红色");
  const card = page.locator(".ld-steps");
  const row = card.locator("li");
  await expect(row).toHaveAttribute("data-state", "done");
  const collapse = card.getByRole("button", {name: "收起修改步骤"});
  const up = collapse.locator(".lucide-chevron-up");
  await expect(up).toBeVisible();
  const arrowBox = await up.boundingBox();
  await up.click();
  const down = card.getByRole("button", {name: "展开修改步骤"}).locator(".lucide-chevron-down");
  await expect(down).toBeVisible();
  expect(await down.boundingBox()).toEqual(arrowBox);
  await expect(card).not.toContainText("修改步骤");
  const compact = await card.boundingBox();
  await type(page, "主标题改成蓝色");
  const spinner = row.getByLabel("处理中");
  await expect(spinner).toHaveCSS("animation-name", "ld-step-spin");
  await expect(row).toHaveCount(1);
  await expect(row.getByLabel("已完成")).toBeVisible();
  await expect(spinner).toHaveCount(0);
  await expect(row).toContainText("蓝色");
  await expect(card).not.toContainText("红色");
  expect(await card.boundingBox()).toEqual(compact);
  await row.locator(".ld-step-value").click();
  await expect(page.locator(".pe-widget-body")).toBeVisible();
  await page.keyboard.press("Escape");
  await type(page, "调整产品图角度");
  await expect(row).toContainText("等待调整角度");
  await expect(spinner).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(row).toContainText("蓝色");
  await row.locator(".ld-step-reverse").click();
  await expect(row).toContainText("已撤销");
  await card.getByRole("button", {name: "展开修改步骤"}).click();
  await expect(row).toHaveCount(1);
  await expect(card.locator("small").first()).toHaveText("0/1");
});

test("history widgets follow the clicked blue value, with page count only below the slide", async ({page}) => {
  await open(page);
  await expect(page.locator(".ld-header .ld-heading")).toHaveText("华为折叠 PC · 产品演示");
  await expect(page.locator(".ld-header")).not.toContainText(/1\s*\/\s*5/);
  await expect(page.locator(".ld-header").getByRole("button", { name: "播放与导出" })).toBeVisible();
  await expect(page.locator(".ld-page-nav")).toContainText("第 1 页 / 共 5 页");
  await type(page, "标题改为红色");
  const values = page.locator(".ld-step-value");
  await expect(values).toHaveCount(1);
  await type(page, "标题改为#B52626");
  await expect(values).toHaveText(["#B52626"]);
  await expect(page.locator(".ld-steps-heading small")).toHaveText("1/1");
  const body = page.locator(".pe-widget-body");
  await expect(body).toHaveCount(0);
  await type(page, "副标题改为#B52626");
  await expect(values).toHaveText(["#B52626","#B52626"]);
  for (const index of [1, 0]) {
    const value = values.nth(index);
    await value.click();
    await expect(body).toBeVisible();
    await expect(page.locator(".pe-object-chip-row")).toHaveCount(0);
    await expect(body.locator("input").last()).toHaveValue("#B52626");
    for (const width of [1440, 800]) {
      await page.setViewportSize({width, height: 900});
      await expect.poll(async () => {
        const link = (await value.boundingBox())!;
        const panel = (await body.boundingBox())!;
        const center = link.x + link.width / 2;
        return Math.abs(panel.y - link.y - link.height - 8) < 1 &&
          panel.x <= center && center <= panel.x + panel.width && panel.x + panel.width <= width;
      }).toBe(true);
    }
    await value.click();
    await expect(body).toHaveCount(0);
  }
  await values.first().click();
  await page.locator(".ld-steps-heading").click();
  await expect(body).toHaveCount(0);
  await expect(item(page, "title")).toHaveAttribute("data-color", "#B52626");
});

test("canvas controls stay left of a right-hand product and clear of the target after resizing", async ({page}) => {
  await open(page);
  await type(page, "产品图调整角度");
  await openCanvasChip(page);
  const pair = page.locator(".pe-widget-pair");
  await expect(pair.locator('[data-parameter="angle"]')).toBeVisible();
  for (const width of [1440, 1280, 1024, 800]) {
    await page.setViewportSize({width, height: 900});
    await expect.poll(async () => {
      const object = (await item(page, "product").boundingBox())!;
      const panel = (await pair.boundingBox())!;
      if (Math.abs(object.x - panel.x - panel.width - 6) < 0.5) return true;
      return width < 1280 && (panel.y + panel.height <= object.y || panel.y >= object.y + object.height);
    }).toBe(true);
  }
});

test("typed and Live 删除注释 only remove the visible footer, with undo and persistence", async ({page}) => {
  await open(page);
  await go(page, 3);
  const footer = item(page, "source-note");
  const image = item(page, "product");
  const number = item(page, "page-number");
  const undo = page.getByRole("button", {name:"撤销第3页资料注释", exact:true});
  await footer.hover();
  await expect(page.locator(".ld-paper-host .artifact-hover-label")).toHaveText("注释");
  await type(page, "删除注释");
  await expect(footer).toHaveCount(0);
  await expect(number).toHaveText("03 / 05");
  await expect(image).toBeVisible();
  await undo.click();
  await expect(footer).toContainText("资料基线");
  await page.getByRole("switch", {name:"开启 Live"}).click();
  await image.hover();
  await say(page, ["删除注释。"]);
  await expect(footer).toHaveCount(0);
  await expect(image).toBeVisible();
  await expect(number).toHaveText("03 / 05");
  await page.getByRole("switch", {name:"关闭 Live"}).click();
  await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
  await page.reload();
  await expect(number).toHaveText("03 / 05");
  await expect(footer).toHaveCount(0);
  await type(page, "删除注释");
  await expect(page.getByText("这一页没有可删除的注释", {exact:true})).toBeVisible();
  await undo.click();
  await expect(footer).toBeVisible();
  await page.getByRole("button", {name:"重做第3页资料注释", exact:true}).click();
  await expect(footer).toHaveCount(0);
  await go(page, 2);
  await expect(footer).toBeVisible();
});

test("five pages persist edits across task switches; separate conversation and canvas inputs", async ({
  page,
}) => {
  await open(page);
  const previews = page.getByRole("navigation", { name: "幻灯片页面" }).getByRole("button");
  await expect(previews).toHaveCount(5);
  await expect(previews.locator(":scope > small")).toHaveText(["1", "2", "3", "4", "5"]);
  await expect(previews.locator(":scope > span")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "生成推广海报", exact: true }),
  ).toHaveCount(0);
  await type(page, "主标题改为折叠屏敞开用");
  await expect(item(page, "title")).toHaveAttribute(
    "data-value",
    "折叠屏敞开用",
  );
  await go(page, 2);
  await expect(previews.nth(1)).toHaveAttribute("aria-current", "page");
  await expect(previews.nth(1).locator("small")).toHaveCSS("color", "rgb(0, 105, 194)");
  await item(page, "icon2").hover();
  await expect(page.locator(".ld-paper-host .artifact-hover-label")).toHaveText("图标 2");
  await expect(item(page, "icon2")).toHaveAccessibleName("第2枚图标");
  await type(page, "第二行卖点改成折叠随行");
  await expect(item(page, "caption2")).toHaveAttribute(
    "data-value",
    "折叠随行",
  );
  await page.reload();
  await expect(item(page, "caption2")).toHaveAttribute(
    "data-value",
    "折叠随行",
  );
  await go(page, 1);
  await expect(item(page, "title")).toHaveAttribute(
    "data-value",
    "折叠屏敞开用",
  );
  for (const width of [1440, 1280, 1024, 800]) {
    await page.setViewportSize({ width, height: 1024 });
    const number = (await previews.first().locator("small").boundingBox())!;
    const preview = (await previews.first().locator(".ld-paper").boundingBox())!;
    expect(number.x + number.width).toBeLessThan(preview.x);
    expect(Math.abs(number.y - preview.y)).toBeLessThan(1);
    expect(Math.abs(preview.height - preview.width * 9 / 16)).toBeLessThan(1);
    for (const chat of [true, false]) {
      await page
        .getByRole("button", {
          name: chat ? "展开对话" : "收起对话",
          exact: true,
        })
        .click();
      const b = await field(page).boundingBox();
      if (chat) {
        const pane = (await page.locator(".ld-chat > h3").boundingBox())!;
        const header = (await page.locator(".ld-header").boundingBox())!;
        const workspace = (await page.locator(".ld-workspace").boundingBox())!;
        expect(pane.y).toBe(header.y);
        expect(pane.height).toBe(header.height);
        expect(Math.abs(pane.x + pane.width - header.x)).toBeLessThanOrEqual(1);
        expect(workspace.x).toBe(header.x);
        expect(b!.x).toBeGreaterThanOrEqual(header.x);
        const conversation = (await page.getByRole("textbox", {name:"对话消息"}).boundingBox())!;
        expect(conversation.x + conversation.width).toBeLessThan(header.x);
        await expect(page.locator(".ld-chat .ld-live")).toHaveCount(0);
        await expect(page.locator(".ld-bottom .ld-live")).toBeInViewport({ratio:1});
        await expect(page.getByRole("log").locator(".wb-message").last()).toBeInViewport();
      } else {
        await expect(page.locator(".ld-chat")).toHaveCount(0);
      }
      expect(b!.y + b!.height).toBeLessThan(1024);
      const paper = await page.locator(".ld-paper-host").boundingBox();
      expect(paper!.x).toBeGreaterThanOrEqual(0);
      expect(paper!.x + paper!.width).toBeLessThanOrEqual(width);
      expect(paper!.height).toBeGreaterThan(50);
      const title = item(page, "title");
      await title.hover();
      const badge = page.locator(".ld-paper-host .artifact-hover-label");
      await expect(badge).toHaveText("主标题");
      const tag = (await badge.boundingBox())!;
      const object = (await title.boundingBox())!;
      expect(Math.abs(tag.x - object.x)).toBeLessThan(1);
      expect(Math.abs(tag.y + tag.height + 3 - object.y)).toBeLessThan(1);
      await expect(field(page)).toHaveCount(1);
    }
  }
  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.screenshot({
    path: "artifacts/workbuddy-demo/poster/live-deck-cover.png",
  });
  await page.getByRole("button", { name: "新任务 · Prompt 转 Chip", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "小艺Work 任务输入", exact:true })).toBeVisible();
  await page
    .getByRole("button", { name: "编辑产品演示 PPT", exact: true })
    .click();
  await expect(item(page, "title")).toHaveAttribute(
    "data-value",
    "折叠屏敞开用",
  );
});

test("Live semantic edits collapse color, manual adjustment and next page keep one voice session", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("switch", { name: "开启 Live" }).click();
  await say(page, ["把主标题改为折叠屏敞开用。"]);
  await expect(item(page, "title")).toHaveAttribute(
    "data-value",
    "折叠屏敞开用",
  );
  await say(page, ["把主标题改为折叠屏敞开用。", "改为红色。"]);
  await expect(item(page, "title")).toHaveAttribute("data-color", "#C92A2A");
  await expect(page.locator(".pe-widget-pair")).toHaveAttribute(
    "data-open",
    "false",
  );
  await page.locator(".pe-widget-pair").getByRole("button").click();
  await expect(page.locator(".pe-widget-body")).toBeVisible();
  const hex = page.locator(".pe-widget-body input").last();
  await hex.fill("#972020");
  await hex.press("Tab");
  await page
    .locator(".pe-widget-body")
    .getByRole("button", { name: "确认", exact: true })
    .click();
  await expect(item(page, "title")).toHaveAttribute("data-color", "#972020");
  await expect(page.locator(".pe-widget-body")).toHaveCount(0);
  await expect(page.locator(".ld-steps li")).toHaveCount(2);
  await expect(page.locator(".ld-steps li").last()).toContainText("#972020");
  await say(page, [
    "把主标题改为折叠屏敞开用。",
    "改为红色。",
    "把第二页第二行卖点改成折叠随行。",
  ]);
  await expect(item(page, "caption2")).toHaveAttribute(
    "data-value",
    "折叠随行",
  );
  await expect(page.locator(".pe-widget-pair")).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).voiceStarts)).toBe(1);
  await page.getByRole("switch", { name: "关闭 Live" }).click();
});

test("drafts and in-flight voice remain bound across page changes; IME and blur do not submit", async ({
  page,
}) => {
  await open(page);
  await item(page, "title").click();
  await field(page).fill("改为未发送标题");
  await go(page, 2);
  await expect(field(page)).toHaveValue("");
  await go(page, 1);
  await item(page, "title").click();
  await expect(field(page)).toHaveValue("改为未发送标题");
  await field(page).dispatchEvent("compositionstart");
  await field(page).press("Enter");
  await field(page).dispatchEvent("compositionend");
  await expect(item(page, "title")).not.toHaveAttribute(
    "data-value",
    "未发送标题",
  );
  await field(page).fill("");
  await page.getByRole("switch", { name: "开启 Live" }).click();
  await item(page, "title").hover();
  await say(page, ["把这个改为"], [false]);
  await go(page, 2);
  await say(page, ["把这个改为第一页新标题"], [true]);
  await expect(page.locator(".ld-steps")).toContainText("第一页新标题");
  await expect(page.locator(".ld-paper-host .ld-paper")).toHaveAttribute(
    "data-page",
    "features",
  );
  await go(page, 1);
  await expect(item(page, "title")).toHaveAttribute(
    "data-value",
    "第一页新标题",
  );
  await say(page, ["把这个改为第一页新标题", "把标题改为"], [true, true]);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.getByRole("switch", { name: "开启 Live" })).toBeVisible();
  await expect(field(page)).toHaveValue("把标题改为");
});

test("confirmed local file updates only captions and rejects stale results after navigating", async ({
  page,
}) => {
  await open(page);
  await go(page, 2);
  let calls = 0;
  await page.route("**/poster-selling-points", async (r) => {
    calls++;
    const body = r.request().postDataJSON();
    expect(body.file.name).toBe("product.txt");
    await r.fulfill({
      json: {
        captions: [
          {
            target: "caption1",
            text: "展开大屏",
            evidence: "产品资料描述展开大屏",
          },
          { target: "caption2", text: "折叠随行", evidence: "折叠便携" },
          { target: "caption3", text: "轻装出发", evidence: "便携出行" },
        ],
      },
    });
  });
  await type(page, "左边这三个卖点参考本地文件重新整理");
  await openCanvasChip(page);
  await page
    .locator(".pe-widget-body input[type=file]")
    .setInputFiles({
      name: "product.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("产品介绍：展开大屏、折叠便携、便携出行。"),
    });
  expect(calls).toBe(0);
  await page
    .locator(".pe-widget-body")
    .getByRole("button", { name: "确认", exact: true })
    .click();
  await expect(item(page, "caption1")).toHaveAttribute(
    "data-value",
    "展开大屏",
  );
  await expect(item(page, "icon1")).toHaveAttribute("data-value", "显示器");
  await expect(item(page, "caption2")).toHaveAttribute(
    "data-value",
    "折叠随行",
  );
  await page
    .getByRole("button", { name: "撤销第2页卖点", exact: true })
    .click();
  await expect(item(page, "caption2")).toHaveAttribute(
    "data-value",
    "多方式表达",
  );
  await page
    .getByRole("button", { name: "重做第2页卖点", exact: true })
    .click();
  await expect(item(page, "caption2")).toHaveAttribute(
    "data-value",
    "折叠随行",
  );
  await page.screenshot({
    path: "artifacts/workbuddy-demo/poster/live-deck-features.png",
  });
  await page.locator(".ld-steps-heading").click();
  await page.locator(".ld-steps .ld-step-value").click();
  const pending = page.getByRole("list", {name: "最近修改"});
  await expect(pending).toContainText("等待文件");
  const line = (await pending.locator(".ld-step-line").boundingBox())!;
  const filePanel = (await page.locator(".pe-widget-body").boundingBox())!;
  expect(Math.abs(filePanel.y - line.y - line.height - 8)).toBeLessThan(1);
  await page.keyboard.press("Escape");
  await expect(pending).toContainText("product.txt");
  await page.locator(".ld-steps-heading").click();
  await page.route("**/poster-selling-points", async (r) => {
    await new Promise((r) => setTimeout(r, 800));
    await r.fulfill({
      json: {
        captions: [
          { target: "caption1", text: "迟到文本", evidence: "fixture" },
        ],
      },
    });
  });
  await type(page, "第一行卖点参考文件更新");
  await openCanvasChip(page);
  await page
    .locator(".pe-widget-body input[type=file]")
    .setInputFiles({
      name: "product.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("fixture"),
    });
  await page
    .locator(".pe-widget-body")
    .getByRole("button", { name: "确认", exact: true })
    .click();
  await go(page, 3);
  await page.waitForTimeout(1000);
  await go(page, 2);
  await expect(item(page, "caption1")).toHaveAttribute(
    "data-value",
    "展开大屏",
  );
});

async function mockCapture(page:Page) {
  await page.route("**/system-capture", (r) =>
    r.fulfill({
      json: {
        ok: true,
        data: readFileSync(
          "apps/web/public/assets/xiaoyi-work/poster/feature-glyphs.png",
        ).toString("base64"),
      },
    }),
  );
  await page.route("**/poster-subjects", (r) =>
    r.fulfill({
      json: [
        {
          png:
            "data:image/png;base64," +
            readFileSync(
              "apps/web/public/assets/xiaoyi-work/poster/feature-glyphs.png",
            ).toString("base64"),
          width: 720,
          height: 960,
          outline: "M0 0H720V960H0Z",
        },
      ],
    }),
  );
}

test("pointed screenshot cancel and adopted subject preserve other pages, with independent history", async ({
  page,
}) => {
  await open(page);
  await type(page, "主标题改红色");
  await expect(item(page, "title")).toHaveAttribute("data-color", "#C92A2A");
  await go(page, 3);
  await page.getByRole("switch", { name: "开启 Live" }).click();
  await item(page, "product").hover();
  await say(page, ["这个图错了，我截图给你。"]);
  await openCanvasChip(page);
  await expect(page.getByRole("dialog", { name: "截取产品图" })).toBeVisible();
  await page.getByRole("button", { name: "取消截图", exact: true }).click();
  await expect(item(page, "product").locator("img")).toHaveAttribute("src", /live-deck-work-scene/);
  await page.getByRole("switch", { name: "关闭 Live" }).click();
  await type(page, "这个图错了，我截图给你");
  await openCanvasChip(page);
  await mockCapture(page);
  await page.getByRole("button", { name: "系统截图", exact: true }).click();
  await page.getByRole("button", { name: "采用主体", exact: true }).click();
  await expect(item(page, "product").locator("img")).toHaveAttribute("src", /^data:image/);
  await go(page, 1);
  await expect(item(page, "title")).toHaveAttribute("data-color", "#C92A2A");
  await page
    .getByRole("button", { name: "撤销第1页主标题", exact: true })
    .click();
  await go(page, 3);
  await expect(item(page, "product").locator("img")).toHaveAttribute("src", /^data:image/);
  await page
    .getByRole("button", { name: "撤销第3页场景大图", exact: true })
    .click();
  await expect(item(page, "product").locator("img")).toHaveAttribute("src", /live-deck-work-scene/);
  await page
    .getByRole("button", { name: "重做第3页场景大图", exact: true })
    .click();
  await expect(item(page, "product").locator("img")).toHaveAttribute("src", /^data:image/);
});

test("Space locks hovered owner, pauses do not submit, repeated keys and task switches are safe", async ({
  page,
}) => {
  await open(page);
  await go(page, 3);
  await item(page, "product").hover();
  await page.keyboard.down("Space");
  await expect(item(page, "product")).toHaveClass(/selected/);
  await say(page, ["这个图错了，我截图给你"]);
  await expect(field(page)).toHaveValue("这个图错了，我截图给你");
  await expect(page.locator(".ld-composer > :not(.ld-input-row)")).toHaveCount(0);
  await page.waitForTimeout(1000);
  await expect(page.getByRole("dialog", { name: "截取产品图" })).toHaveCount(0);
  await page.keyboard.down("Space");
  expect(await page.evaluate(() => (window as any).voiceStarts)).toBe(1);
  await item(page, "title").hover();
  await page.keyboard.up("Space");
  await openCanvasChip(page);
  await expect(page.getByRole("dialog", { name: "截取产品图" })).toBeVisible();
  await page.getByRole("button", { name: "取消截图", exact: true }).click();
  await field(page).click();
  await field(page).press("Space");
  await expect(field(page)).toHaveValue(" ");
  expect(await page.evaluate(() => (window as any).voiceStarts)).toBe(1);
  await page.getByRole("switch", { name: "开启 Live" }).click();
  await item(page, "title").hover();
  await say(page, ["改为"], [false]);
  await page.evaluate(() => {
    (window as any).lateResult = (window as any).engine.onresult;
  });
  await page.getByRole("button", { name: "新任务 · Prompt 转 Chip", exact: true }).click();
  await page.evaluate(() =>
    (window as any).lateResult({
      results: [{ 0: { transcript: "改为不应写入" }, isFinal: true }],
    }),
  );
  await page.waitForTimeout(1000);
  await page
    .getByRole("button", { name: "编辑产品演示 PPT", exact: true })
    .click();
  await expect(item(page, "title")).toHaveAttribute(
    "data-value",
    "从资料到提案，在同一工作台继续",
  );
  await item(page, "title").click();
  await expect(field(page)).toHaveValue("改为");
});

test("last page and history navigation, clear restores PPT without a poster entry", async ({
  page,
}) => {
  await open(page);
  await type(page, "第四页标题改为感谢聆听");
  await expect(item(page, "title")).toHaveAttribute("data-value", "感谢聆听");
  await type(page, "正文改成期待与你一起展开未来");
  await expect(item(page, "body")).toHaveAttribute(
    "data-value",
    "期待与你一起展开未来",
  );
  await go(page, 1);
  await page
    .locator(".ld-steps")
    .getByRole("button", { name: "感谢聆听", exact: true })
    .click();
  await expect(page.locator(".ld-paper-host .ld-paper")).toHaveAttribute(
    "data-page",
    "closing",
  );
  await page
    .getByRole("button", { name: "撤销第4页主标题", exact: true })
    .click();
  await expect(item(page, "body")).toHaveAttribute(
    "data-value",
    "期待与你一起展开未来",
  );
  await page.getByRole("button", { name: "清理演示", exact: true }).click();
  await page.getByRole("button", { name: "清理演示数据", exact: true }).click();
  await page
    .getByRole("button", { name: "编辑产品演示 PPT", exact: true })
    .click();
  await expect(page.locator(".ld-steps")).toHaveCount(0);
  await expect(page.locator(".ld-paper-host .ld-paper")).toHaveAttribute(
    "data-page",
    "cover",
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "编辑产品演示 PPT", exact: true }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "生成推广海报", exact: true }),
  ).toHaveCount(0);
});

test("sketch layout requires adoption, respects page versions and has recoverable failures", async ({
  page,
}) => {
  await open(page);
  await type(page, "重新做一下布局，我来画一下");
  const canvas = page.getByRole("img", { name: "手绘批注" });
  await expect(canvas).toBeVisible();
  let box = await canvas.boundingBox();
  await page.mouse.move(box!.x + 30, box!.y + 30);
  await page.mouse.down();
  await page.mouse.move(box!.x + 140, box!.y + 140, { steps: 12 });
  await page.mouse.up();
  await page.route("**/slide-layout", (r) =>
    r.fulfill({ status: 500, json: { error: "测试服务失败，请重试" } }),
  );
  await page
    .locator(".ld-ink-layer")
    .getByRole("button", { name: "确认", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "测试服务失败" }),
  ).toBeVisible();
  await expect(page.locator(".ld-steps li[data-state=waiting]")).toHaveCount(1);
  await page.route("**/slide-layout", (r) =>
    r.fulfill({
      json: { boxes: { title: { x: 70, y: 100, width: 700, height: 190 } } },
    }),
  );
  await page
    .locator(".ld-ink-layer")
    .getByRole("button", { name: "确认", exact: true })
    .click();
  await expect(page.locator(".ld-ink-layer")).toHaveCount(0);
  await expect(page.locator(".ld-steps")).toContainText("新布局");
  await expect(item(page, "title")).toHaveCSS("left", /.+px/);
  await page
    .getByRole("button", { name: "撤销第1页页面布局", exact: true })
    .click();
  await expect(item(page, "title")).toHaveAttribute("style", /left: 5%/);
});

test("color popup stays attached to its chip and clears visible title text on resize and chat toggle", async ({
  page,
}) => {
  await open(page);
  await type(page, "标题改为红色");
  await expect(page.locator(".pe-widget-pair")).toHaveAttribute(
    "data-open",
    "false",
  );
  await page.locator(".pe-widget-pair").getByRole("button").click();
  for (const width of [1440, 1280, 1024, 800]) {
    await page.setViewportSize({ width, height: 1024 });
    for (const chat of [true, false]) {
      await page
        .getByRole("button", {
          name: chat ? "展开对话" : "收起对话",
          exact: true,
        })
        .click();
      await expect
        .poll(async () => {
          const chip = await page.locator(".pe-object-chip-row").boundingBox();
          const body = await page.locator(".pe-widget-body").boundingBox();
          return Math.min(Math.abs(body!.y - chip!.y - chip!.height - 8),
            Math.abs(chip!.y - body!.y - body!.height - 8));
        })
        .toBeLessThanOrEqual(1);
      const popup = await page.locator(".pe-widget-body").boundingBox();
      const title = await item(page, "title").evaluate(node => {
        const range = document.createRange();
        range.selectNodeContents(document.createTreeWalker(node,NodeFilter.SHOW_TEXT).nextNode()!);
        return range.getBoundingClientRect().toJSON();
      });
      expect(popup!.x >= title.x + title.width || popup!.x + popup!.width <= title.x ||
        popup!.y >= title.y + title.height || popup!.y + popup!.height <= title.y).toBe(true);
      expect(popup!.x).toBeGreaterThanOrEqual(0);
      expect(popup!.x + popup!.width).toBeLessThanOrEqual(width);
      expect(popup!.y + popup!.height).toBeLessThanOrEqual(1024);
      const confirm = page.locator(".pe-widget-body").getByRole("button", { name: "确认", exact: true });
      if (width === 800 && chat) await confirm.scrollIntoViewIfNeeded();
      await expect(confirm).toBeInViewport();
    }
  }
  await page.screenshot({
    path: "artifacts/workbuddy-demo/poster/live-deck-color-800.png",
  });
});

test("real product PDF is adopted through the local GPT service", async ({
  page,
}) => {
  test.skip(
    process.env.LIVE_DECK_REAL_FILE !== "1",
    "Explicit opt-in for a real local GPT request",
  );
  test.setTimeout(120000);
  await open(page);
  await go(page, 2);
  await type(page, "三个卖点参考本地文件更新，每条8个字以内");
  await openCanvasChip(page);
  await page
    .locator(".pe-widget-body input[type=file]")
    .setInputFiles(
      "/Users/hmi/Documents/mobile input agent/sample/华为MateBook-Fold非凡大师-产品介绍-2026-11-02.pdf",
    );
  await page
    .locator(".pe-widget-body")
    .getByRole("button", { name: "确认", exact: true })
    .click();
  await expect(page.locator(".ld-steps li[data-state=done]")).toHaveCount(1, {
    timeout: 100000,
  });
  for (const id of ["caption1", "caption2", "caption3"])
    expect(
      Array.from(
        (await item(page, id).getAttribute("data-value"))!.replace(/\s/g, ""),
      ).length,
    ).toBeLessThanOrEqual(8);
  await expect(item(page, "icon1")).toHaveAttribute("data-value", "显示器");
  await page.screenshot({
    path: "artifacts/workbuddy-demo/poster/live-deck-real-pdf-ui.png",
  });
  await page.reload();
  await expect(page.locator(".ld-steps li[data-state=done]")).toHaveCount(1);
});

test('dark deck full-size visual evidence and semantic regions', async ({page})=>{
 await open(page);
 await page.setViewportSize({width:1920,height:1200});
 await page.addStyleTag({content:'.ld-paper-host {width:1280px!important;max-width:1280px!important;height:720px!important;max-height:none!important;flex-shrink:0!important;}'});
 for(let n=1;n<=5;n++){
   // Capture the actual canvas at its design size, without changing slide data.
   const btn=page.getByRole('button',{name:new RegExp(`^第 ${n} 页 `)});
   await btn.click();
   const paper=page.locator('.ld-paper-host .ld-paper');
   await expect(paper).toHaveAttribute('data-theme','dark-product');
   await page.evaluate(()=>document.fonts.ready);
   await expect.poll(()=>paper.locator('.ld-image img').evaluateAll(imgs=>imgs.every(i=>(i as HTMLImageElement).complete&&(i as HTMLImageElement).naturalWidth>0))).toBe(true);
   const overflow=await paper.locator('.ld-text').evaluateAll(els=>els.filter(e=>e.scrollHeight>e.clientHeight+3||e.scrollWidth>e.clientWidth+3).map(e=>e.getAttribute('data-target')));
   expect(overflow,`page ${n} default text fits`).toEqual([]);
   await page.mouse.move(1900,1180);
   await page.waitForTimeout(250);
   await paper.screenshot({path:`artifacts/workbuddy-demo/poster/live-deck-dark-page-${n}.png`});
 }
});

test('semantic detail edits and file descriptions stay independent',async({page})=>{
 await open(page);
 await type(page,'第二页中间的卖点改成自由表达');
 await expect(item(page,'caption2')).toHaveAttribute('data-value','自由表达');
 const detail=await item(page,'description2').getAttribute('data-value');
 await type(page,'第二条卖点说明改成用适配的手写笔记录想法');
 await expect(item(page,'description2')).toHaveAttribute('data-value','用适配的手写笔记录想法');
 await expect(item(page,'caption2')).toHaveAttribute('data-value','自由表达');
 await page.route('**/poster-selling-points',r=>{
  expect(r.request().postDataJSON().includeDescriptions).toBe(true);
  return r.fulfill({json:{captions:[1,2,3].map(i=>({target:`caption${i}`,text:['大屏对照','便捷表达','材料衔接'][i-1],description:'根据资料更新的说明。',evidence:'fixture source'}))}});
 });
 await type(page,'三个卖点参考本地文件，说明也一起更新');
 await openCanvasChip(page);
 await page.locator('.pe-widget-body input[type=file]').setInputFiles({name:'product.txt',mimeType:'text/plain',buffer:Buffer.from('fixture source')});
 await page.locator('.pe-widget-body').getByRole('button',{name:'确认',exact:true}).click();
 await expect(item(page,'description2')).toHaveAttribute('data-value','根据资料更新的说明。');
 await expect(item(page,'caption2')).toHaveAttribute('data-value','便捷表达');
 await expect(item(page,'icon2')).toHaveAttribute('data-value','羽毛');
 await type(page,'第四页最后一步改成完成交付');
 await expect(item(page,'step-title3')).toHaveAttribute('data-value','完成交付');
 await type(page,'结束语改成感谢聆听');
 await expect(item(page,'subtitle')).toHaveAttribute('data-value','感谢聆听');
 await page.reload();
 await expect(item(page,'step-title3')).toHaveAttribute('data-value','完成交付');
});

test('existing persisted tasks upgrade once without losing edits or poster data',async({page})=>{
 await open(page);await type(page,'标题改成我的产品标题');
 await expect(item(page,'title')).toHaveAttribute('data-value','我的产品标题');
 await expect.poll(()=>page.evaluate(async()=>{
   const db=await new Promise<IDBDatabase>(res=>{const r=indexedDB.open('workbuddy-standalone-demo-v1',1);r.onsuccess=()=>res(r.result);});
   const s:any=await new Promise(res=>{const r=db.transaction('state').objectStore('state').get('current');r.onsuccess=()=>res(r.result);});db.close();
   const a=s.drafts.flatMap((d:any)=>d.requests.flatMap((r:any)=>r.artifacts??[])).find((a:any)=>a.liveDeck);
   const o=a.liveDeck.pages[0].objects.find((o:any)=>o.id==='title');return o.entries[o.index].value.text;
 })).toBe('我的产品标题');
 const originalPoster=await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((res,rej)=>{const r=indexedDB.open('workbuddy-standalone-demo-v1',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
  const state:any=await new Promise(res=>{const r=db.transaction('state','readonly').objectStore('state').get('current');r.onsuccess=()=>res(r.result);});
  const original = { layers:["旧图"], edits:["标题改为蓝色"] };
  state.drafts.push({ id:"old-poster", title:"旧图", requests:[{artifacts:[{poster:original}]}], materials:[{blob:new Blob(["original"])}] });
  const personal = structuredClone(state.drafts.find((d:any) => d.sample==="slides"));
  personal.sample=undefined;
  personal.id="personal-deck"; personal.title="生成推广海报";
  personal.requests[0].artifacts[0].liveDeck.source="generated";
  personal.requests[0].artifacts.unshift({id:"legacy-layer",poster:original});
  state.drafts.push(personal);
  state.active="old-poster";
  let poster='';
  for(const draft of state.drafts)for(const req of draft.requests)for(const a of req.artifacts??[]){
   if(a.poster)poster=JSON.stringify(a.poster);
   if(a.liveDeck){delete a.liveDeck.templateVersion;delete a.liveDeck.templateBackup;const p=a.liveDeck.pages[0];p.theme=undefined;p.regions=undefined;p.objects=p.objects.filter((o:any)=>['background','title','subtitle','product'].includes(o.id));p.objects.find((o:any)=>o.id==='background').entries[0].value.color='#F5E8E8';}
  }
  await new Promise<void>((res,rej)=>{const t=db.transaction('state','readwrite');t.objectStore('state').put(state,'current');t.oncomplete=()=>res();t.onerror=()=>rej(t.error);});db.close();return poster;
 });
 await page.reload();
 await expect(item(page,'title')).toHaveAttribute('data-value','我的产品标题');
 await expect(item(page,'stat3')).toHaveAttribute('data-value','约 1.16 kg');
 await expect(page.locator('.ld-paper-host .ld-paper')).toHaveAttribute('data-theme','dark-product');
 const migrated=await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>(res=>{const r=indexedDB.open('workbuddy-standalone-demo-v1',1);r.onsuccess=()=>res(r.result);});
  const s:any=await new Promise(res=>{const r=db.transaction('state').objectStore('state').get('current');r.onsuccess=()=>res(r.result);});db.close();
  const all=s.drafts.flatMap((d:any)=>d.requests.flatMap((r:any)=>r.artifacts??[]));return {deck:all.find((a:any)=>a.liveDeck).liveDeck,poster:JSON.stringify(s.archivedPosters[0].requests[0].artifacts[0].poster)};
 });
 expect(migrated.deck.templateVersion).toBe(2);expect(migrated.deck.templateBackup.pages[0].objects).toHaveLength(4);
 expect(migrated.poster).toBe(originalPoster);
 await page.getByRole('button',{name:'撤销第1页主标题',exact:true}).click();
 await expect(item(page,'title')).not.toHaveAttribute('data-value','我的产品标题');
 await page.getByRole('button',{name:'重做第1页主标题',exact:true}).click();
 await expect(item(page,'title')).toHaveAttribute('data-value','我的产品标题');
 const personal=page.getByRole("navigation",{name:"演示草稿"});
 await expect(personal.getByText("旧图")).toHaveCount(0);
 await personal.getByText("生成推广海报").click();
 await expect(item(page,"title")).toHaveAttribute("data-value","我的产品标题");
 await page.reload();
 await expect(personal.locator('[aria-current="page"]')).toHaveText(/生成推广海报/);
 await page.getByRole("button",{name:"搜索任务",exact:true}).click();
 await page.getByLabel("搜索演示草稿").fill("旧图");
 await expect(personal.getByRole("button")).toHaveCount(0);
 await page.getByRole("button",{name:"清理演示",exact:true}).click();
 await page.getByRole("button",{name:"清理演示数据",exact:true}).click();
 await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
 await page.reload();
 await expect(page.getByRole("navigation",{name:"示例任务"}).getByRole("button")).toHaveCount(3);
 const archived = await page.evaluate(async()=>{
   const db=await new Promise<IDBDatabase>(resolve=>{const r=indexedDB.open("workbuddy-standalone-demo-v1",1);r.onsuccess=()=>resolve(r.result)});
   const state:any=await new Promise(resolve=>{const r=db.transaction("state").objectStore("state").get("current");r.onsuccess=()=>resolve(r.result)});
   db.close();
   return {count:state.archivedPosters.length, original:JSON.stringify(state.archivedPosters[0].requests[0].artifacts[0].poster),media:await state.archivedPosters[0].materials[0].blob.text()};
 });
 expect(archived).toEqual({count:2, original:originalPoster,media:"original"});
});

test("batch Live title styling, shared FontWidget and grouped undo preserve all other content", async ({page}) => {
 await open(page);
 const snapshot=()=>page.locator('.ld-thumbnails [data-slide-object]').evaluateAll(nodes=>nodes.map(n=>({
   id:n.getAttribute('data-slide-object'),role:n.getAttribute('data-role'),value:n.getAttribute('data-value'),
   color:n.getAttribute('data-color'),font:n.getAttribute('data-font-family'),
 })));
 const original=await snapshot();
 await page.getByRole('switch',{name:'开启 Live'}).click();
 await say(page,['所有页的主标题都改成红色、微软雅黑。']);
 await expect(item(page,'title')).toHaveAttribute('data-font-family','Microsoft YaHei');
 await expect(page.locator('.ld-steps li')).toHaveCount(1);
 await expect(page.locator('.pe-widget-pair')).toHaveAttribute('data-open','false');
 const changed=await snapshot();
 expect(changed.filter(n=>n.role!=='title')).toEqual(original.filter(n=>n.role!=='title'));
 expect(changed.filter(n=>n.role==='title')).toHaveLength(5);
 expect(changed.filter(n=>n.role==='title').every(n=>n.color==='#C92A2A' && n.font==='Microsoft YaHei')).toBeTruthy();
 await page.getByRole('switch',{name:'关闭 Live'}).click();
 await page.getByRole('button',{name:'撤销所有页主标题修改',exact:true}).click();
 expect(await snapshot()).toEqual(original);
 await page.getByRole('button',{name:'重做所有页主标题修改',exact:true}).click();
 expect(await snapshot()).toEqual(changed);
 // Open the historical font chip at the object's current value; cancel leaves all pages unchanged.
 await page.locator('.ld-steps li').getByRole('button',{name:/微软雅黑/}).click();
 await expect(page.locator('.pe-widget-body [data-kind="font"]')).toBeVisible();
 await expect(page.locator('.pe-widget-body').getByRole('button',{name:'微软雅黑',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.locator('.pe-widget-body').getByRole('button',{name:'宋体',exact:true}).click();
 await page.locator('.pe-widget-body').getByRole('button',{name:/关闭/}).click();
 expect(await snapshot()).toEqual(changed);
 await page.locator('.ld-steps li').getByRole('button',{name:/微软雅黑/}).click();
 await page.locator('.pe-widget-body').getByRole('button',{name:'宋体',exact:true}).click();
 await page.locator('.pe-widget-body').getByRole('button',{name:'确认',exact:true}).click();
 await expect(item(page,'title')).toHaveAttribute('data-font-family','SimSun');
 await expect(page.locator('.ld-steps li')).toHaveCount(1);
 await expect(page.locator('.pe-widget-body')).toHaveCount(0);
 expect((await snapshot()).filter(n=>n.role==='title').every(n=>n.font==='SimSun' && n.color==='#C92A2A')).toBeTruthy();
 // The same history sentence now displays the corrected family.
 await page.locator('.ld-steps li').first().getByRole('button',{name:/宋体/}).click();
 await expect(page.locator('.pe-widget-body').getByRole('button',{name:'宋体',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.locator('.pe-widget-body').getByRole('button',{name:'确认',exact:true}).click();
 await expect(page.locator('.ld-steps li')).toHaveCount(1);
 await page.reload();
 await expect(item(page,'title')).toHaveAttribute('data-font-family','SimSun');
 await page.getByRole('button',{name:'撤销所有页主标题修改',exact:true}).click();
 expect(await snapshot()).toEqual(original);
 await page.getByRole('button',{name:'重做所有页主标题修改',exact:true}).click();
 expect((await snapshot()).filter(n=>n.role==='title').every(n=>n.font==='SimSun' && n.color==='#C92A2A')).toBeTruthy();
});

test("batch color widget retains scope and fits below chip across widths", async ({page}) => {
 await open(page);
 await type(page,'所有页的主标题都改成红色、微软雅黑');
 await expect(item(page,'title')).toHaveAttribute('data-color','#C92A2A');
 await page.locator('.ld-steps li').getByRole('button',{name:/红色/}).click();
 const hex=page.locator('.pe-widget-body input').last();
 await hex.fill('#972020');await hex.press('Tab');
 await page.locator('.pe-widget-body').getByRole('button',{name:'确认',exact:true}).click();
 await expect(item(page,'title')).toHaveAttribute('data-color','#972020');
 expect(await page.locator('.ld-thumbnails [data-role="title"]').evaluateAll(ns=>ns.every(n=>n.getAttribute('data-color')==='#972020'))).toBeTruthy();
 await page.locator('.ld-steps li').first().getByRole('button',{name:/微软雅黑/}).click();
 for(const width of [1440,1280,1024,800]){
  await page.setViewportSize({width,height:1024});
  const body=page.locator('.pe-widget-body');
  await expect(body).toBeVisible();
  await expect.poll(async()=>{const b=await body.boundingBox();return !!b && b.x>=0 && b.y>=0 && b.x+b.width<=width+1 && b.y+b.height<=1025;}).toBeTruthy();
  await expect(body.getByRole('button',{name:'确认',exact:true})).toBeInViewport();
 }
 await page.setViewportSize({width:1440,height:1024});
 await expect(page.getByRole('textbox',{name:'PPT 修改要求'})).toBeInViewport();
 await page.waitForTimeout(350);
 await page.screenshot({path:'artifacts/workbuddy-demo/poster/live-deck-batch-font.png'});
});

test("batch async edits keep page focus and a newer local instruction supersedes the entire pending batch", async ({page}) => {
 await open(page);
 await type(page,'所有页的主标题都改成红色、微软雅黑');
 await go(page,3);
 await expect(item(page,'title')).toHaveAttribute('data-font-family','Microsoft YaHei');
 await expect(page.locator('.pe-widget-pair')).toHaveCount(0);
 await expect(page.locator(".ld-page-nav")).toContainText("第 3 页 / 共 5 页");
 await page.getByRole('button',{name:'撤销所有页主标题修改',exact:true}).click();
 await type(page,'所有页的主标题都改成红色、微软雅黑');
 await type(page,'主标题改成新的场景标题');
 await expect(item(page,'title')).toHaveAttribute('data-value','新的场景标题');
 expect(await page.locator('.ld-thumbnails [data-role="title"]').evaluateAll(ns=>ns.every(n=>n.getAttribute('data-font-family')===''))).toBeTruthy();
 await expect(page.locator('.pe-widget-pair')).toHaveCount(0);
});

test("Live Edit scans a handwritten flow on the existing fifth slide and restores the confirmed diagram", async ({ page }) => {
  const nodes = ["收集资料", "整理提案", "团队评审"];
  await page.route("**/slide-flow", route => route.fulfill({ json: { nodes } }));
  await page.addInitScript(() => {
    const tracks: MediaStreamTrack[] = [];
    (window as any).activeCameras = () => tracks.filter(t => t.readyState === "live").length;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 960;
      canvas.height = 540;
      const ctx = canvas.getContext("2d")!;
      const stream = canvas.captureStream(12);
      const track = stream.getVideoTracks()[0];
      tracks.push(track);
      const ink = tracks.length === 1 ? "#344052" : "#193D9D";
      const timer = setInterval(() => {
        if (track.readyState === "ended") return clearInterval(timer);
        ctx.fillStyle = "#fffdf6";
        ctx.fillRect(0, 0, 960, 540);
        ctx.fillStyle = ctx.strokeStyle = ink;
        ctx.lineWidth = 4;
        ctx.font = "38px sans-serif";
        ctx.fillText("提案流程", 80, 118);
        ["收集资料", "整理提案", "团队评审"].forEach((name, i) => {
          const x = 80 + 300 * i;
          ctx.strokeRect(x, 215, 205, 100);
          ctx.fillText(name, x + 26, 278);
          if (i < 2) ctx.fillText("⟶", x + 229, 278);
        });
      }, 70);
      return stream;
    }});
  });
  await open(page);
  const cameras = () => page.evaluate(() => (window as any).activeCameras());
  const scanner = page.locator('[data-mode="scanner"][data-camera-mode="scan"]');
  const button = (name: string) => page.getByRole("button", {name, exact:true});
  await page.getByRole("switch", { name: "开启 Live" }).click();
  await expect(button("第 5 页 业务流程图")).toBeVisible();
  await expect(page.locator(".ld-thumbnails > button")).toHaveCount(5);
  await expect(page.locator(".ld-thumbnails [data-page=workflow] [data-role=flow]")).toHaveCount(0);
  const headerButtons = page.locator(".ld-header").getByRole("button");
  await expect(headerButtons).toHaveCount(2);
  await expect(headerButtons.first()).toHaveAccessibleName("播放与导出");
  await expect(headerButtons.last()).toHaveAccessibleName("展开对话");
  const command = "第五页加上我的手写流程。";
  await say(page, [command], [false]);
  await expect(page.locator(".ld-page-nav")).toContainText("第 1 页 / 共 5 页");
  await expect(scanner).toHaveCount(0);
  await say(page, [command]);
  await openCanvasChip(page);
  await expect(scanner).toHaveAttribute("data-phase","preview");
  await expect(page.locator(".ld-page-nav")).toContainText("第 5 页 / 共 5 页");
  await expect(headerButtons).toHaveCount(2);
  await expect(item(page,"title")).toHaveText("业务流程图");
  await expect(item(page,"flow")).toHaveCount(0);
  await expect(button("文档扫描")).toHaveAttribute("aria-pressed","true");
  await expect(button("确认材料")).toBeInViewport({ratio:1});
  await expect.poll(async () => {
    const title = (await item(page, "title").boundingBox())!;
    return (await page.locator(".pe-widget-pair").boundingBox())!.y - (title.y + title.height);
  }).toBeGreaterThan(0);
  await page.screenshot({path:"artifacts/workbuddy-demo/poster/live-deck-flow-preview.png"});
  await button("拍摄").click();
  await expect(scanner).toHaveAttribute("data-phase","frozen");
  await expect(item(page,"flow")).toHaveCount(0);
  await button("重新拍摄").click();
  await expect(scanner).toHaveAttribute("data-phase","preview");
  await button("拍摄").click();
  await expect(scanner).toHaveAttribute("data-phase","frozen");
  await expect(page.locator(".ld-steps li[data-state=waiting]")).toContainText("等待扫描");
  await button("确认材料").click();
  await expect(scanner).toHaveCount(0);
  await expect(page.locator(".ld-steps li[data-state=done]")).toContainText("流程图");
  const diagram = item(page,"flow").locator("[data-flow-diagram]");
  await expect(diagram.locator("[data-flow-label]")).toHaveText(nodes);
  await expect(item(page,"flow").locator("img")).toHaveCount(0);
  await expect(item(page,"title")).toHaveText("业务流程图");
  const titleBox = (await item(page,"title").boundingBox())!;
  expect((await diagram.boundingBox())!.y).toBeGreaterThan(titleBox.y + titleBox.height);
  await expect(button("第 5 页 业务流程图")).toBeVisible();
  await expect(headerButtons).toHaveCount(2);
  await expect(page.locator(".ld-thumbnails > button")).toHaveCount(5);
  await expect(item(page,"page-number")).toHaveText("05 / 05");
  await expect.poll(cameras).toBe(0);
  await expect(page.locator("[data-step-key]")).toHaveCount(1);
  await page.screenshot({path:"artifacts/workbuddy-demo/poster/live-deck-flow-result.png"});
  await button("撤销第5页手绘流程").click();
  await expect(diagram).toHaveCount(0);
  await expect(item(page,"title")).toHaveText("业务流程图");
  await button("重做第5页手绘流程").click();
  await say(page, [command, "第五页重新扫描。"]);
  await openCanvasChip(page);
  await expect(scanner).toHaveAttribute("data-phase","preview");
  await page.keyboard.press("Escape");
  await expect(page.locator(".ld-steps li[data-state=waiting]")).toHaveCount(0);
  await expect.poll(cameras).toBe(0);
  await expect(diagram).toHaveAccessibleName(nodes.join(" → "));
  await page.reload();
  await expect(diagram).toHaveAccessibleName(nodes.join(" → "));
  await type(page,"流程图改成需求、原型、验证");
  await expect(diagram).toHaveAccessibleName("需求 → 原型 → 验证");
  await type(page,"流程图改为蓝色、楷体");
  const flowLabel = diagram.locator("[data-flow-label]").first();
  await expect(flowLabel).toHaveAttribute("fill","#2878D4");
  await expect(flowLabel).toHaveCSS("font-family",/KaiTi/);
  await button("撤销第5页手绘流程").click();
  await button("撤销第5页手绘流程").click();
  await expect(diagram).toHaveAccessibleName(nodes.join(" → "));
  await type(page, "新增一个空白页");
  await expect(page.locator(".ld-page-nav")).toContainText("第 6 页 / 共 6 页");
  await type(page, "我这边加一个手绘流程");
  await openCanvasChip(page);
  await expect(scanner).toHaveAttribute("data-phase","preview");
  await go(page,1);
  await expect.poll(cameras).toBe(0);
  await expect(item(page,"page-number")).toHaveText("01 / 06");
  await type(page,"切到第五页");
  await expect(diagram).toHaveAccessibleName(nodes.join(" → "));
  await go(page,6);
  await expect(diagram).toHaveCount(0);
});

test("Live Edit can import and crop a flow when camera permission is denied", async ({ page }) => {
  await page.route("**/slide-flow", route => route.fulfill({ json: { nodes: [] } }));
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => {
      throw new DOMException("Denied", "NotAllowedError");
    }});
  });
  await open(page);
  await page.setViewportSize({width: 800, height: 900});
  const scan = page.locator('.pe-widget-body');
  await type(page, "第五页加上我的手写流程");
  await openCanvasChip(page);
  await expect(page.locator(".ld-thumbnails > button")).toHaveCount(5);
  await expect(scan.getByRole("button",{name:"导入扫描图片"})).toBeInViewport();
  const png = await page.locator(".ld-paper-host").screenshot();
  await scan.locator('input[type=file]').setInputFiles({name:"流程.png", mimeType:"image/png", buffer:png});
  const photo = scan.locator(".ic-scanner-image-area img");
  await expect(photo).toBeVisible();
  const original = await photo.evaluate((el:HTMLImageElement) => el.naturalWidth);
  const box = (await photo.boundingBox())!;
  await page.mouse.move(box.x + box.width * .2, box.y + box.height * .2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .8, box.y + box.height * .8, {steps:6});
  await page.mouse.up();
  await expect(scan.getByRole("button", {name:"完整画面"})).toBeVisible();
  await scan.getByRole("button",{name:"确认材料"}).click();
  const image = item(page,"flow").locator("img");
  await expect(image).toBeVisible();
  const width = await image.evaluate((el:HTMLImageElement) => el.naturalWidth);
  expect(width).toBeGreaterThan(original * .55);
  expect(width).toBeLessThan(original * .65);
});

async function twoActions(page: Page, live: boolean) {
  await mockCapture(page);
  const steps = page.locator(".ld-steps li");
  const count = await steps.count();
  const title = item(page,"title");
  const image = item(page,"product").locator("img");
  const oldImage = await image.getAttribute("src");
  const oldColor = await title.getAttribute("data-color");
  const prompt = "标题改成蓝色，产品图换成我的截图";
  if (live) {
    await page.getByRole("switch", { name: "开启 Live" }).click();
    await say(page,[prompt],[false]);
    await page.waitForTimeout(950);
    await expect(steps).toHaveCount(count);
    await say(page,[prompt]);
  } else await type(page,prompt);
  // Voice applies the title immediately. The screenshot still needs confirmation.
  const first = steps.nth(count), second = steps.nth(count+1);
  await page.waitForFunction(({n,state}) => document.querySelectorAll(".ld-steps li")[n]?.getAttribute("data-state")===state,
    {n:count,state:live?"done":"waiting"},{timeout:3000});
  await expect(steps).toHaveCount(count+2);
  const before = await first.elementHandle();
  await openCanvasChip(page);
  await expect(second).toContainText("等待截图");
  await expect(first).toHaveAttribute("data-state","done");
  expect(await before!.evaluate(node => node.isConnected)).toBe(true);
  if(live) await page.getByRole("switch",{name:"关闭 Live"}).click();
  await expect(first.locator(".ld-step-value")).toHaveCSS("color","rgb(18, 100, 206)");
  await expect(page.locator(".ld-steps .ic-sentence-token")).toHaveCount(0);
  await expect(title).toHaveAttribute("data-color","#2878D4");
  await expect(second).toHaveAttribute("data-state","waiting");
  if (!count) await expect(page.locator(".ld-steps-heading small")).toHaveText("1/2");
  await page.getByRole("button",{name:"取消截图",exact:true}).click();
  await expect(steps).toHaveCount(count+1);
  await expect(image).toHaveAttribute("src",oldImage!);
  await type(page,"产品图换成我的截图");
  await openCanvasChip(page);
  const waiting = await second.elementHandle();
  await page.getByRole("button",{name:"系统截图",exact:true}).click();
  await expect(second).toHaveAttribute("data-state","waiting");
  await page.getByRole("button",{name:"采用主体",exact:true}).click();
  await expect(second).toHaveAttribute("data-state","done");
  expect(await waiting!.evaluate(node => node.isConnected)).toBe(true);
  if (!count) await expect(page.locator(".ld-steps-heading small")).toHaveText("2/2");
  await expect(image).not.toHaveAttribute("src",oldImage!);
  const adopted = await image.getAttribute("src");
  const undo = first.locator(".ld-step-reverse");
  await field(page).click();
  await expect(undo).toHaveCSS("opacity","0");
  const initial = await first.locator(".ld-step-value").boundingBox();
  await first.hover();
  await expect(undo).toHaveCSS("opacity","1");
  await expect(title).toHaveClass(/highlighted/);
  expect(await first.locator(".ld-step-value").boundingBox()).toEqual(initial);
  await undo.click();
  await expect(title).toHaveAttribute("data-color",oldColor!);
  await expect(image).toHaveAttribute("src",adopted!);
  await undo.click();
  await expect(title).toHaveAttribute("data-color","#2878D4");
  await second.locator(".ld-step-value").focus();
  await expect(item(page,"product")).toHaveClass(/highlighted/);
  await second.locator(".ld-step-reverse").click();
  await expect(image).toHaveAttribute("src",oldImage!);
  await expect(title).toHaveAttribute("data-color","#2878D4");
  await second.locator(".ld-step-reverse").click();
  await expect(image).toHaveAttribute("src",adopted!);
}

test("one Live sentence creates two stable rows, independently reversible after capture",async({page})=>{
  await open(page);
  await go(page,3);
  await twoActions(page,true);
  await page.reload();
  await expect(page.locator(".ld-steps li[data-state=done]")).toHaveCount(2);
});

test("Home prompt generates semantic HTML and opens Live with cross-page voice, pointer, undo, refresh and export", async({page})=>{
  await installVoice(page);
  const assetId = "99999999-0000-4000-8000-000000000000";
  let calls=0;
  await page.route("**/api/workbuddy-demo/generate",route=>{
    calls++;
    const body=route.request().postDataJSON();
    const deck={schemaVersion:1,id:"fixture",title:"城市骑行",model:"fixture",layoutNotes:"",
      input:{text:body.text,parameters:body.parameters},assets:body.sources.map((s:any)=>s.asset),
      pages:["骑行指南","出行准备","骑行路线"].map((title,i)=>({
        id:"p"+i,label:"章节"+i,title,subtitle:"自由骑行",notes:"讲稿"+i,
        body:i===1?"- 胎压\n- 照明\n- 头盔":"<script>window.injected=1</script>",
        background:"#132A48",primary:"#53B4FF",textColor:"#FFFFFF",
        layout:i===0?"cover":i===1?"cards":"image-right",imageFit:"contain",photoIds:i===2?[body.sources[0].asset.id]:[]
      }))};
    const artifact={id:assetId,title:deck.title,kind:"slides",deck,model:"fixture"};
    return route.fulfill({contentType:"application/x-ndjson",body:JSON.stringify({artifact})+'\n{"done":true}\n'});
  });
  await page.goto("/");
  await page.getByRole("textbox",{name:"小艺Work 任务输入",exact:true}).fill("做三页城市骑行 PPT。深蓝色背景，白色文字。加入产品图片。");
  await page.locator(".ic-sentence-token[data-kind=photo]").click();
  const chooser=page.waitForEvent("filechooser");
  await page.getByRole("button",{name:"选择图片",exact:true}).click();
  await (await chooser).setFiles({name:"route.png",mimeType:"image/png",
    buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=","base64")});
  await page.getByRole("button",{name:"确认图片选择"}).click();
  await expect(page.locator(".demo-attachments")).toContainText("route.png");
  await page.getByRole("button",{name:"发送请求",exact:true}).click();
  const canvas=page.locator(".ld-paper-host section");
  await expect(canvas.locator("h1")).toHaveText("骑行指南");
  await expect(canvas.locator("h2")).toHaveText("自由骑行");
  const hoverLabel = page.locator(".ld-paper-host .artifact-hover-label");
  const bounds = (await canvas.boundingBox())!;
  async function checkComponent(id: string, name: string) {
    const part = item(page, id);
    await part.hover();
    await expect(hoverLabel).toBeVisible();
    await expect(hoverLabel).toHaveText(name);
    const component = (await part.boundingBox())!;
    const label = (await hoverLabel.boundingBox())!;
    expect(Math.abs(label.x - component.x)).toBeLessThan(1);
    expect(Math.abs(label.y + label.height + 3 - component.y)).toBeLessThan(1);
  }
  await checkComponent("title", "主标题");
  await checkComponent("subtitle", "副标题");
  await checkComponent("body", "正文");
  await expect(page.locator(".ld-bound-target")).toHaveCount(0);
  expect(await canvas.boundingBox()).toEqual(bounds);
  await page.locator(".ld-header").hover();
  await expect(hoverLabel).toBeHidden();
  await expect(canvas.locator("p").last()).toContainText("<script>");
  await expect(page.locator(".ld-thumbnails button")).toHaveCount(3);
  await page.getByRole("switch",{name:"开启 Live"}).click();
  await say(page,["第二页第二条改成检查车灯。"]);
  await expect(canvas.locator("li").nth(1)).toHaveText("检查车灯");
  await checkComponent("body-3", "列表项 3");
  await say(page,["第二页第二条改成检查车灯。","把这个改为佩戴头盔。"]);
  await expect(canvas.locator("li").nth(2)).toHaveText("佩戴头盔");
  await page.getByRole("switch",{name:"关闭 Live"}).click();
  await page.getByRole("button",{name:"撤销第2页第3段正文",exact:true}).click();
  await expect(canvas.locator("li")).toHaveText(["胎压","检查车灯","头盔"]);
  await item(page,"subtitle").click();
  await type(page,"改成安全第一");
  await expect(canvas.locator("h2")).toHaveText("安全第一");
  await type(page,"所有页主标题改成红色、微软雅黑");
  await expect(item(page,"title")).toHaveAttribute("data-color","#C92A2A");
  await go(page,3);
  await expect(canvas.locator("img")).toBeVisible();
  await checkComponent("product", "图片");
  expect(await canvas.locator("img").evaluate(async(img:HTMLImageElement)=>{await img.decode();return img.naturalWidth})).toBe(1);
  await expect(item(page,"title")).toHaveAttribute("data-font-family","Microsoft YaHei");
  await twoActions(page,false);
  await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
  await page.reload();
  await expect(canvas.locator("h1")).toHaveText("骑行路线");
  await expect(page.locator(".ld-thumbnails button")).toHaveCount(3);
  await go(page,2);
  await expect(canvas.locator("li").nth(1)).toHaveText("检查车灯");
  await expect(canvas.locator("h2")).toHaveText("安全第一");
  await type(page,"第二页讲稿改成骑行前请检查装备");
  await expect(page.getByRole("button",{name:"本页讲稿"})).toContainText("骑行前请检查装备");
  await page.getByRole("button",{name:"收起对话"}).click();
  await type(page,"第二页第三个列表项字号改成30");
  await expect(item(page,"body-3")).toHaveAttribute("style",/--font: 2.34375cqw/);
  await page.locator(".ld-step-value").filter({hasText:"30px"}).click();
  await expect(page.locator('[data-parameter="font-size"] input[type="number"]')).toHaveValue("30");
  await page.keyboard.press("Escape");
  const downloaded=page.waitForEvent("download");
  await page.getByRole("button",{name:"下载 HTML"}).click();
  const html=readFileSync(await (await downloaded).path(),"utf8");
  const output=await page.context().newPage();
  await output.setContent(html);
  await expect(output.locator("section h1")).toHaveCount(3);
  await expect(output.locator("section li").nth(1)).toHaveText("检查车灯");
  await expect(output.locator("#slide-2-body-3")).toHaveAttribute("style",/--font: 2.34375cqw/);
  await expect(output.locator("#slide-2-notes")).toHaveText("骑行前请检查装备");
  await expect(output.locator("script")).toHaveCount(0);
  expect(await output.evaluate(()=>!!(window as any).injected)).toBe(false);
  await output.close();
  await page.getByRole("button",{name:"返回任务成果"}).click();
  await page.getByRole("button",{name:"Live Edit",exact:true}).click();
  await expect(canvas.locator("h2")).toHaveText("安全第一");
  expect(calls).toBe(1);
});

test("numbered hover components route typed and Live edits without touching the previous selection",async({page})=>{
  await open(page);
  const label=page.locator(".ld-paper-host .artifact-hover-label");
  await item(page,"title").click();
  await item(page,"stat2").hover();
  await expect(label).toHaveText("数据 2");
  await type(page,(await label.innerText())+"改成 16 英寸");
  await expect(item(page,"stat2")).toHaveText("16 英寸");
  await type(page,"第二页小标题 2 改成折叠随行");
  await expect(item(page,"caption2")).toHaveText("折叠随行");
  await item(page,"title").hover();
  await page.getByRole("switch",{name:"开启 Live"}).click();
  await item(page,"icon3").hover();
  await say(page,["把小标题二改为红色、微软雅黑。"]);
  await expect(item(page,"caption2")).toHaveAttribute("data-font-family","Microsoft YaHei");
  await expect(item(page,"caption2")).toHaveCSS("color","rgb(201, 42, 42)");
  await expect(item(page,"title")).not.toHaveAttribute("data-font-family","Microsoft YaHei");
  await page.getByRole("switch",{name:"关闭 Live"}).click();
  await type(page,"图标 3 改为蓝色");
  await expect(item(page,"icon3").locator("svg")).toHaveCSS("color","rgb(40, 120, 212)");
  await type(page,"删除小标题 1");
  await expect(item(page,"caption1")).toHaveCount(0);
  await item(page,"caption2").hover();
  await expect(label).toHaveText("小标题 1");
  await type(page,"第三页图片改成红色");
  await expect(item(page,"product").locator("img")).not.toHaveCSS("filter","none");
  await type(page,"图片改成黑体");
  await expect(page.getByText("图片没有可调整字体的文字",{exact:true})).toBeVisible();
  await type(page,"删除背景");
  await expect(item(page,"background")).toHaveCount(0);
  await expect(page.locator(".ld-paper-host .ld-paper")).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
});

test("spoken order survives waiting for a picture before an independent title change", async ({page}) => {
  await open(page);
  await go(page,3);
  await type(page, "产品图换成我的截图，标题改成红色");
  await openCanvasChip(page);
  const rows = page.locator(".ld-steps li");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("等待截图");
  await expect(rows.last()).toHaveAttribute("data-state","done");
  await expect(page.getByRole("dialog",{name:"截取产品图"})).toBeVisible();
  await page.getByRole("button",{name:"取消截图"}).click();
  await expect(rows).toHaveCount(1);
  const initialTitle = await item(page,"title").getAttribute("data-value");
  await type(page,"标题改成「折叠，大屏工作台」，标题改为蓝色");
  await expect(item(page,"title")).toHaveAttribute("data-color","#2878D4");
  await expect(item(page,"title")).toHaveAttribute("data-value","折叠，大屏工作台");
  await expect(rows).toHaveCount(2);
  await expect(rows.last().locator(".ld-step-value")).toHaveText(["折叠，大屏工作台","蓝色"]);
  await rows.last().locator(".ld-step-reverse").click();
  await expect(item(page,"title")).toHaveAttribute("data-color","#C92A2A");
  await expect(item(page,"title")).toHaveAttribute("data-value",initialTitle!);
});

test("two materials in one instruction keep their own waiting rows",async({page})=>{
  await open(page);
  await type(page,"第三页产品图换成我的截图，第五页加上我的手写流程");
  await openCanvasChip(page);
  const rows=page.locator(".ld-steps li");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("等待截图");
  await expect(rows.last()).toContainText("等待扫描");
  await page.getByRole("button",{name:"取消截图"}).click();
  await rows.getByRole("button",{name:"等待扫描"}).click();
  await expect(page.locator(".ld-page-nav")).toContainText("第 5 页 / 共 5 页");
  await expect(page.getByRole("button",{name:"文档扫描",exact:true})).toBeVisible();
  const link = (await rows.locator(".ld-step-value").boundingBox())!;
  const scanner = (await page.locator(".pe-widget-body").boundingBox())!;
  expect(Math.abs(scanner.y - link.y - link.height - 8)).toBeLessThan(1);
  await page.keyboard.press("Escape");
  await expect(rows).toHaveCount(0);
});

test("canvas size panel closes without an external icon or applying a draft", async ({page}, info) => {
  await page.route("**/close.svg", route => route.abort());
  await open(page);
  await item(page,"product").click();
  await type(page,"调整尺寸");
  await openCanvasChip(page);
  const panel = page.locator(".pe-widget-body .ic-live-wb-aux");
  const close = panel.getByRole("button", { name: "关闭辅助输入" });
  await expect(close.locator("svg")).toBeVisible();
  const box = (await panel.boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(280);
  expect(box.height).toBeLessThanOrEqual(258);
  await expect(panel).toHaveCSS("backdrop-filter", /blur\(7px\)/);
  await page.screenshot({path: info.outputPath("size-canvas.png"), clip:{
    x:box.x-24, y:box.y-54, width:box.width+48, height:box.height+84,
  }});
  await page.setViewportSize({width:1280,height:800});
  await expect(panel).toBeInViewport({ratio:1});
  await expect(close).toBeVisible();
  await page.screenshot({path:info.outputPath("desktop-canvas.png")});
  await panel.getByRole("spinbutton").first().fill("540");
  await close.click();
  await expect(panel).toHaveCount(0);
  await expect(page.locator(".ld-steps li[data-state=done]")).toHaveCount(0);
});

test("seven shared parameters preview, commit, reopen from blue values and restore", async ({page}) => {
  await open(page);
  const steps = page.locator(".ld-steps li[data-state=done]");
  const cases = [
    [1,"title","字号","font-size","48","48px"],
    [1,"title","间距","spacing","4","4px"],
    [2,"icon2","线宽","stroke-width","3","3px"],
    [3,"product","透明度","opacity","60","60%"],
    [3,"product","圆角","corner-radius","32","32px"],
    [3,"product","角度","angle","15","15°"],
    [3,"product","尺寸","size","600","600×280"],
  ] as const;
  for (const [i,[n,id,name,kind,value,label]] of cases.entries()) {
    if (i===0 || cases[i-1][0]!==n) {
      await go(page,n);
      await item(page,id).click();
    }
    const widget = page.locator('.pe-widget-body [data-parameter="'+kind+'"]');
    await type(page, "调整" + name);
    await openCanvasChip(page);
    await expect(widget).toBeVisible();
    const input = widget.getByRole("spinbutton").first();
    if (kind==="angle") {
      const shell = (await page.locator(".pe-widget-body .ic-live-wb-aux").boundingBox())!;
      expect(shell.width).toBeLessThanOrEqual(208);
      expect(shell.height).toBeLessThanOrEqual(248);
      await widget.getByRole("slider").press("PageUp");
    }
    else await input.fill(value);
    await expect(steps).toHaveCount(i);
    if (kind==="opacity") await expect(item(page,id)).toHaveCSS("opacity","0.6");
    await widget.getByRole("button",{name:"确认"}).click();
    await expect(steps).toHaveCount(i+1);
    await expect(widget).toHaveCount(0);
    await steps.nth(i).getByRole("button",{name:label,exact:true}).click();
    await expect(widget).toBeVisible();
    if (kind==="angle") await expect(widget.getByRole("slider")).toHaveAttribute("aria-valuenow",value);
    else await expect(input).toHaveValue(value);
    await widget.getByRole("button",{name:"确认"}).click();
    await expect(steps).toHaveCount(i+1);
  }
  const image = item(page,"product");
  await expect(image).toHaveAttribute("style", /rotate\(15deg\)/);
  await expect(image).toHaveAttribute("style", /border-radius: 2.5cqw/);
  await expect(image).toHaveAttribute("style", /width: 46.875%/);
  await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
  await page.reload();
  await expect(steps).toHaveCount(7);
  await steps.first().locator(".ld-step-value").click();
  await expect(item(page,"title")).toHaveAttribute("style", /letter-spacing: 0.3125cqw/);
  const px = page.locator('.pe-widget-body [data-parameter="font-size"] input[type=number]');
  await px.fill("52");
  await expect(item(page,"title")).toHaveAttribute("style", /--font: 4.0625cqw/);
  await page.keyboard.press("Escape");
  await expect(item(page,"title")).toHaveAttribute("style", /--font: 3.75cqw/);
  await steps.first().locator(".ld-step-value").click();
  await px.fill("56");
  await page.locator(".pe-widget-body .ic-footer-confirm").click();
  await expect(steps).toHaveCount(7);
  await expect(steps.first().locator(".ld-step-value")).toHaveText("56px");
  await steps.first().locator(".ld-step-value").click();
  await expect(px).toHaveValue("56");
  await page.keyboard.press("Escape");
  await steps.nth(1).locator(".ld-step-reverse").click();
  await expect(item(page,"title")).toHaveAttribute("style", /--font: 4.375cqw/);
  await expect(item(page,"title")).not.toHaveAttribute("style", /letter-spacing: 0.3125cqw/);
  await page.locator(".ld-steps li[data-state=undone] .ld-step-reverse").click();
  await expect(item(page,"title")).toHaveAttribute("style", /--font: 4.375cqw/);
  await steps.nth(2).locator(".ld-step-value").click();
  await expect(item(page,"icon2").locator("svg")).toHaveAttribute("stroke-width","3");
});

test("pointed Live parameters lock on speech onset and accept explicit targets", async ({page}) => {
  await open(page);
  await go(page,3);
  await page.getByRole("switch",{name:"开启 Live"}).click();
  await item(page,"product").hover();
  await say(page,["这个透明度"],[false]);
  await expect(field(page)).toHaveValue("这个透明度");
  await expect(page.locator(".ld-composer > :not(.ld-input-row)")).toHaveCount(0);
  await expect(page.locator(".ld-composer button")).toHaveCount(2);
  await item(page,"title").hover();
  await say(page,["这个透明度调到百分之六十。"]);
  await expect(item(page,"product")).toHaveCSS("opacity","0.6");
  await expect(item(page,"title")).toHaveCSS("opacity","1");
  await say(page,["这个透明度调到百分之六十。","图片圆角改成24，主标题字号改为40，字间距改成4。"]);
  await expect(page.locator(".ld-steps li[data-state=done]")).toHaveCount(3);
  await expect(item(page,"product")).toHaveAttribute("style",/border-radius: 1.875cqw/);
  await expect(item(page,"title")).toHaveAttribute("style",/--font: 3.125cqw/);
  await expect(item(page,"title")).toHaveAttribute("style",/letter-spacing: 0.3125cqw/);
  await page.getByRole("switch",{name:"关闭 Live"}).click();
  await type(page,"调整第三页图片尺寸");
  // The typed request resolves asynchronously after the two voice controls.
  await expect(page.locator(".pe-widget-pair")).toHaveCount(1);
  await expect(page.locator('.pe-widget-pair[data-owner="product"]')).toContainText("尺寸");
  await openCanvasChip(page);
  await expect(page.locator("[data-parameter=size]")).toBeVisible();
  for (const width of [1440,1024,800]) {
    await page.setViewportSize({width,height:900});
    await expect(page.locator(".pe-widget-body .ic-footer-confirm")).toBeInViewport({ratio:1});
  }
});

test("step names are bold and preview the matching object without disturbing a pending dial", async ({page}) => {
  await open(page);
  await type(page, "主标题改为红色");
  const done = page.locator(".ld-steps li[data-state=done]");
  await expect(done).toHaveCount(1);
  const product = item(page, "product");
  await product.click();
  await expect(page.getByRole("group", {name:"对象参数"})).toHaveCount(0);
  await expect(page.getByRole("button", {name:"删除所选对象"})).toHaveCount(0);
  await type(page, "调整角度");
  await openCanvasChip(page);
  const waiting = page.locator(".ld-steps li[data-state=waiting]");
  const dial = page.locator('.pe-widget-body [data-parameter="angle"]');
  await expect(dial).toBeVisible();
  const preview = page.locator(".ld-paper-host[data-step-preview] .highlighted");
  for (const [row, name, id] of [[done,"主标题","title"], [waiting,"产品图","product"]] as const) {
    const target = row.locator(".ld-step-object strong");
    await expect(target).toHaveText(name);
    await expect(target).toHaveCSS("font-weight","700");
    await expect(row.locator(".ld-step-object span")).not.toHaveCSS("font-weight","700");
    await target.hover();
    await expect(preview).toHaveCount(1);
    await expect(preview).toHaveAttribute("data-slide-object",id);
  }
  await expectImageFrame(product);
  await expect(product).toHaveCSS("box-shadow","none");
  await expect(page.locator(".ld-paper-host .artifact-hover-label")).toHaveText("图片");
  await field(page).hover();
  await expect(preview).toHaveCount(0);
  await expect(product).toHaveClass(/selected/);
  await expectImageFrame(product);
  await expect(dial).toBeVisible();
  await waiting.hover();
  await expect(preview).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(waiting).toHaveCount(0);
  await expect(preview).toHaveCount(0);
});

test("PPT conversation toggles preserve the canvas input and live target on the right", async ({ page }) => {
  await open(page);
  await go(page, 3);
  const input = await field(page).elementHandle();
  await field(page).fill("这段先留着");
  const toggle = page.locator(".ld-header button[aria-expanded]");
  await toggle.click();
  await expect(field(page)).toHaveValue("这段先留着");
  await field(page).fill("");
  await page.getByRole("switch", { name: "开启 Live" }).click();
  await item(page, "title").hover();
  await say(page, ["改为"], [false]);
  await toggle.click();
  await expect(field(page)).toHaveValue("改为");
  await toggle.click();
  expect(await input!.evaluate(node => node.isConnected)).toBe(true);
  await say(page, ["改为现场提案。"]);
  await expect(item(page, "title")).toHaveAttribute("data-value", "现场提案");
  await expect(page.getByRole("log").locator(".assistant").last()).toContainText("第 3 页");
  expect(await page.evaluate(() => (window as any).voiceStarts)).toBe(1);
  await page.setViewportSize({width: 540, height: 870});
  await expect(field(page)).toBeInViewport();
  await expect(item(page, "title")).toBeInViewport({ratio:1});
  await expect(toggle).toBeInViewport({ratio:1});
});

test("chat microphone only dictates into an editable draft until explicit send", async ({page}) => {
  await open(page);
  await field(page).fill("保留画布草稿");
  await page.getByRole("button", {name:"展开对话"}).click();
  const chat = page.getByRole("textbox", {name:"对话消息"});
  const mic = page.locator(".ld-chat-mic");
  const send = page.getByRole("button",{name:"发送消息",exact:true});
  const messages = page.getByRole("log").locator(".user");
  await expect(send).toBeDisabled();
  await chat.fill("把主标题");
  await mic.click();
  await say(page, ["改成红"], [false]);
  await expect(chat).toHaveValue("把主标题改成红");
  await say(page, ["改成红色"]);
  await expect(chat).toHaveValue("把主标题改成红色");
  await page.waitForTimeout(1100);
  await expect(mic).toHaveAttribute("aria-pressed","true");
  await mic.click();
  await expect(mic).toHaveAttribute("aria-pressed","false");
  await expect(field(page)).toHaveValue("保留画布草稿");
  await expect(messages).toHaveCount(0);
  await expect(page.locator(".ld-steps")).toHaveCount(0);
  await chat.fill("把主标题改成蓝色");
  await chat.dispatchEvent("keydown",{key:"Enter",isComposing:true});
  await expect(messages).toHaveCount(0);
  await send.click();
  await expect(messages).toHaveText(["把主标题改成蓝色"]);
  await expect(item(page,"title")).toHaveAttribute("data-color","#2878D4");
  await expect(chat).toHaveValue("");
  await chat.fill("切到第二页");
  await chat.press("Enter");
  await expect(page.locator(".ld-page-nav")).toContainText("第 2 页 / 共 5 页");
  await expect(field(page)).toHaveValue("");
  await go(page,1);
  await expect(field(page)).toHaveValue("保留画布草稿");
});

test("Live moves the blue ring to the composer and respects reduced motion", async ({page}) => {
  await open(page);
  const live = page.locator(".ld-bottom .ld-live");
  const wave = live.locator("svg path").first();
  const composer = page.locator(".ld-composer");
  await expect(live).toHaveAttribute("data-optical", "ambiguous-recommendation");
  await expect(wave).toHaveCSS("animation-name", "none");
  await composer.screenshot({path: "artifacts/workbuddy-demo/evidence/ppt-live-idle.png"});
  await live.click();
  await expect(live).toHaveAttribute("aria-checked", "true");
  await expect(live).toHaveAttribute("data-optical", "expanded");
  await expect(wave).toHaveCSS("animation-name", "ld-live-wave");
  await page.mouse.move(0, 0);
  await expect(composer).toHaveCSS("border-color","rgba(56, 182, 255, 0.68)");
  await expect(composer).toHaveCSS("box-shadow",/rgba\(56, 189, 248, 0.16\) 0px 0px 0px 3px/);
  await expect(composer).toHaveCSS("background-image","none");
  await expect(live).toHaveCSS("box-shadow","none");
  await expect(live).toHaveCSS("border-color","rgba(0, 0, 0, 0)");
  await page.locator(".ld-bottom").screenshot({path: "artifacts/workbuddy-demo/evidence/ppt-live-active.png"});
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(wave).toHaveCSS("animation-name", "none");
  await expect(live).toContainText("收音中");
  await page.setViewportSize({width: 800, height: 700});
  await expect(live).toBeInViewport({ratio: 1});
  await live.click();
  await expect(live).toHaveAttribute("aria-checked", "false");
});

test("chat and canvas take turns on the microphone and reject late transcripts",async ({page})=>{
  await open(page);
  const toggle = page.locator(".ld-header button[aria-expanded]");
  await toggle.click();
  const chat = page.getByRole("textbox",{name:"对话消息"});
  const mic = page.locator(".ld-chat-mic");
  const live = page.locator(".ld-bottom .ld-live");
  await live.click();
  await say(page,["主标题改成红色"]);
  await mic.click();
  await expect(live).toHaveAttribute("aria-checked","false");
  await expect(field(page)).toHaveValue("主标题改成红色");
  await say(page,["主标题改成蓝色"]);
  await page.evaluate(()=>{(window as any).late = (window as any).engine.onresult});
  await live.click();
  await expect(mic).toHaveAttribute("aria-pressed","false");
  await page.evaluate(()=>(window as any).late({results:[{0:{transcript:"迟到的文字"},isFinal:true}]}));
  await expect(chat).toHaveValue("主标题改成蓝色");
  await say(page, ["切到第三页"]);
  await expect(page.locator(".ld-page-nav")).toContainText("第 3 页 / 共 5 页");
  await live.click();
  await expect(page.locator(".ld-steps")).toHaveCount(0);
  await toggle.click();
  await toggle.click();
  await expect(chat).toHaveValue("主标题改成蓝色");
  await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
  await page.reload();
  await toggle.click();
  await expect(chat).toHaveValue("主标题改成蓝色");
});

test("PPT hover stays neutral until speech starts and only the spoken words are sent", async ({page}) => {
  await open(page);
  await go(page,2);
  const caption = item(page, "caption1");
  const other = item(page, "caption2");
  const bar = page.locator(".ld-composer");
  const send = bar.locator(".ld-send"), live = bar.locator(".ld-live");
  const first = bar.locator("strong");
  await expect(bar).toHaveCSS("width","660px");
  await expect(bar).toHaveCSS("height","56px");
  for (const button of [send,live]) {
    await expect(button).toHaveCSS("height","36px");
    await expect(button).toHaveCSS("border-radius","12px");
    await expect(button.locator("svg")).toHaveCSS("color",await live.locator("svg").evaluate(el=>getComputedStyle(el).color));
  }
  await expect(send).toBeDisabled();
  await field(page).fill("改成红色");
  await expect(send).toBeEnabled();
  await bar.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-compact-send.png"});
  await field(page).fill("");
  await live.click();
  await caption.hover();
  await expect(first).toHaveCount(0);
  await expect(caption).toHaveCSS("outline-color","rgb(148, 153, 163)");
  await expect(caption).toHaveCSS("outline-width","1px");
  await page.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-command-hover.png"});
  await page.evaluate(()=> (window as any).engine.onspeechstart());
  await expect(first).toHaveText("小标题 1");
  await expect(field(page)).toHaveValue("");
  await expect(caption).toHaveCSS("outline-color","rgb(158, 148, 255)");
  await other.hover();
  await say(page,["改成红色"],[false]);
  await expect(first).toHaveText("小标题 1");
  await expect(field(page)).toHaveValue("改成红色");
  await expect(caption).toHaveClass(/busy/);
  await expect(other).not.toHaveClass(/busy/);
  await caption.hover();
  await page.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-command-pointed.png"});
  await bar.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-command-implicit.png"});
  await say(page,["改成红色"]);
  await page.locator(".ld-header").hover();
  await expect(caption).toHaveAttribute("data-color","#C92A2A");
  await expect(caption).toHaveCSS("outline-color","rgb(148, 153, 163)");
  await expect(first).toHaveCount(0);
  await expect(caption).toHaveAttribute("aria-pressed","true");
  await expect(page.locator(".ld-steps li .ld-step-object")).toHaveAttribute("aria-description","改成红色");
  await say(page,["改成红色","再大一点"]);
  await expect(caption).toHaveAttribute("style",/--font: 2.8125cqw/);
  await expect(page.locator(".ld-steps li")).toHaveCount(2);
});

test("voice can name an object, revise it, then give an action without repeating the name", async ({page})=>{
  await open(page);
  await go(page,2);
  const bar = page.locator(".ld-composer");
  const caption = item(page,"caption1");
  const revised = item(page,"caption2");
  await bar.locator(".ld-live").click();
  await say(page,["把小标题 1"],[false]);
  await expect(bar.locator("strong")).toHaveText("小标题 1");
  await expect(caption).toHaveCSS("outline-color","rgb(148, 153, 163)");
  await expect(caption).not.toHaveClass(/busy/);
  await say(page,["把小标题 2"]);
  await expect(revised).toHaveAttribute("aria-pressed","true");
  await expect(page.locator(".ld-steps, .pe-widget-body")).toHaveCount(0);
  await say(page,["把小标题 2","改成红色"],[true,false]);
  await expect(bar.locator("strong")).toHaveText("小标题 2");
  await expect(revised).toHaveClass(/busy/);
  await say(page,["把小标题 2","把小标题 1 改成红色"],[true,false]);
  await expect(bar.locator("strong")).toHaveText("小标题 1");
  await expect(bar.locator(".ld-spoken-text")).toHaveText("把小标题 1 改成红色");
  await expect(bar.locator(".ld-target-prefix")).toHaveCount(0);
  await expect(caption).toHaveClass(/busy/);
  await expect(revised).not.toHaveClass(/busy/);
  await bar.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-command-explicit.png"});
  await say(page,["把小标题 2","把小标题 1 改成红色"]);
  await expect(caption).toHaveAttribute("data-color","#C92A2A");
  await expect(revised).not.toHaveAttribute("data-color","#C92A2A");
  await expect(caption).not.toHaveClass(/busy/);
  await item(page,"icon1").hover();
  await page.evaluate(()=> (window as any).engine.onspeechstart());
  await expect(bar.locator("strong")).toHaveText("图标 1");
  await page.evaluate(()=> window.dispatchEvent(new Event("blur")));
  await expect(bar.locator("strong")).toHaveCount(0);
  await expect(page.locator(".ld-object.busy")).toHaveCount(0);
});

async function expectImageFrame(product: Locator, busy = false) {
  await expect(product).toHaveCSS("outline-style","solid");
  await expect(product).toHaveCSS("outline-width",busy ? "2px" : "1px");
  await expect(product).toHaveCSS("outline-color",busy ? "rgb(158, 148, 255)" : "rgb(148, 153, 163)");
}

test("cutouts and photos use the canvas object frame without outlining thumbnails", async ({page}) => {
  await open(page);
  const product = item(page,"product");
  for (const n of [1,3]) {
    if (n !== 1) await go(page,n);
    await product.hover();
    await expectImageFrame(product);
    await expect(page.locator(".ld-paper-host .artifact-hover-label")).toHaveText("图片");
    await product.click();
    await field(page).hover();
    await expect(product).toHaveAttribute("aria-pressed","true");
    await expectImageFrame(product);
    await expect(product).toHaveCSS("outline-offset","2px");
    await expect(page.locator('.ld-thumbnails [aria-current="page"] .ld-image')).toHaveCSS("outline-style","none");
  }
});

test("Space binds on press but the prefix and image glow wait for actual speech", async ({page}) => {
  await open(page);
  await page.setViewportSize({width:800,height:700});
  const bar = page.locator(".ld-composer");
  const product = item(page,"product");
  await product.hover();
  await page.keyboard.down("Space");
  await expect(bar.locator("strong")).toHaveCount(0);
  await expectImageFrame(product);
  await item(page,"title").hover();
  await say(page,["这个图错了，我截图给你"]);
  await expect(bar.locator("strong")).toHaveText("图片");
  await expectImageFrame(product, true);
  await expect(bar.locator(".ld-live")).toBeInViewport({ratio:1});
  await expect(bar.locator(".ld-send")).toBeInViewport({ratio:1});
  await expect(field(page)).toHaveValue("这个图错了，我截图给你");
  await page.keyboard.up("Space");
  await openCanvasChip(page);
  await expect(bar.locator("strong")).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "截取产品图" })).toBeVisible();
  await page.getByRole("button", {name:"取消截图",exact:true}).click();
  await expect(product).not.toHaveClass(/busy/);
});

test("grouped headings use one step, one preview and one undo",async({page})=>{
  await open(page);
  await go(page,2);
  const headings = [1,2,3].map(n=>item(page,"caption"+n));
  const other = page.locator('.ld-paper-host [data-slide-object]:not([data-slide-object^="caption"])');
  const styles = () => other.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("style")));
  const initial = await styles();
  const original = await Promise.all(headings.map(h=>h.getAttribute("style")));
  await type(page,"把中间三个小标题字变小一点");
  const rows = page.locator(".ld-steps li");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("3 个小标题字号");
  await rows.first().locator("strong").hover();
  await expect(page.locator(".ld-paper-host .artifact-hover-label")).toHaveText(["小标题 1","小标题 2","小标题 3"]);
  await field(page).hover();
  await expect(page.locator(".ld-paper-host .artifact-hover-label")).toBeHidden();
  await expect(rows.first().locator(".ld-step-value")).toHaveText("32px");
  for (const h of headings) {
    await expect(h).toHaveAttribute("aria-pressed","true");
    await expect(h).toHaveAttribute("style",/--font: 2.5cqw/);
  }
  expect(await styles()).toEqual(initial);
  await rows.first().locator(".ld-step-value").click();
  await page.locator('[data-parameter="font-size"] input[type=number]').fill("30");
  for (const h of headings) await expect(h).toHaveAttribute("style",/--font: 2.34375cqw/);
  await page.locator(".pe-widget-body .ic-footer-confirm").click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first().locator(".ld-step-value")).toHaveText("30px");
  await rows.first().locator(".ld-step-reverse").click();
  for (const [i,h] of headings.entries()) await expect(h).toHaveAttribute("style",original[i]!);
  await rows.first().locator(".ld-step-reverse").click();
  await page.reload();
  for (const h of headings) await expect(h).toHaveAttribute("style",/--font: 2.34375cqw/);
});

test("grouped Live targeting and manual modifier selection", async({page})=>{
  await open(page);
  await go(page,2);
  const bar = page.locator(".ld-composer");
  await bar.locator(".ld-live").click();
  await say(page,["把中间三个小标题字变小一点"],[false]);
  await expect(bar).toHaveCSS("border-color","rgba(56, 182, 255, 0.68)");
  await expect(bar.locator(".ld-live")).toHaveCSS("box-shadow","none");
  // The partial transcript must not derive a group locally.
  await expect(page.locator(".ld-paper-host .busy")).toHaveCount(0);
  await page.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-group-live.png"});
  await say(page,["把中间三个小标题字变小一点"]);
  await expect(page.locator(".ld-step-value")).toHaveText("32px");
  await expect(page.locator(".ld-paper-host .selected")).toHaveCount(3);
  await bar.locator(".ld-live").click();
  await expect(bar).toHaveCSS("border-color","rgb(222, 222, 232)");
  await expect(bar).not.toHaveCSS("box-shadow",/56, 189, 248/);
  await item(page,"caption1").click();
  await item(page,"caption3").click({modifiers:["Shift"]});
  await expect(page.locator(".ld-paper-host .selected")).toHaveCount(2);
  await item(page,"caption2").click({modifiers:["ControlOrMeta"]});
  await expect(page.locator(".ld-paper-host .selected")).toHaveCount(3);
  await item(page,"caption2").click({modifiers:["ControlOrMeta"]});
  await expect(page.locator(".ld-paper-host .selected")).toHaveCount(2);
  await type(page,"改为红色");
  for (const n of [1,3]) await expect(item(page,"caption"+n)).toHaveAttribute("data-color","#C92A2A");
  await expect(item(page,"caption2")).not.toHaveAttribute("data-color","#C92A2A");
  await go(page,1);
  await expect(page.locator(".ld-paper-host .selected")).toHaveCount(0);
});

test("vertical adjustment chips switch widgets and keep current values",async({page})=>{
  await open(page);
  await type(page,"主标题改成红色，字号改为40，字间距改成4");
  const stack = page.locator(".pe-object-chip-row");
  await expect(page.locator(".ld-steps li[data-state=done]")).toHaveCount(1);
  for(const text of ["40px","红色","4px"]) await expect(stack).toContainText(text);
  const boxes = await stack.locator("button").evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
  expect(new Set(boxes).size).toBe(3);
  await page.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-action-stack.png"});
  await stack.getByText("红色",{exact:true}).click();
  await expect(page.locator(".pe-widget-body")).toContainText("颜色");
  await stack.getByText(/40px/).click();
  const px = page.locator('[data-parameter="font-size"] input[type=number]');
  await expect(px).toHaveValue("40");
  await px.fill("48");
  await page.locator(".pe-widget-body .ic-footer-confirm").click();
  await expect(stack).toContainText("48px");
  await expect(stack).not.toContainText("40px");
  await stack.getByText(/4px/).click();
  await expect(page.locator('[data-parameter="spacing"] input[type=number]')).toHaveValue("4");
  await expect(page.locator(".ld-steps li")).toHaveCount(1);
  await expect(page.locator(".ld-step-value")).toHaveText(["红色","48px","4px"]);
});

test("dragging across one row locks just that row for the next Live command",async({page})=>{
  await open(page);
  await go(page,2);
  const first = (await item(page,"caption1").boundingBox())!;
  const last = (await item(page,"caption3").boundingBox())!;
  await page.mouse.move(first.x-12,first.y-4);
  await page.mouse.down();
  await page.mouse.move(last.x+last.width+12,last.y+last.height+4,{steps:6});
  await expect(page.locator(".ld-marquee")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".ld-paper-host .selected")).toHaveCount(3);
  await page.locator(".ld-live").click();
  await say(page,["字变小一点"]);
  await expect(page.locator(".ld-step-value")).toHaveText("32px");
  for (const n of [1,2,3]) await expect(item(page,"caption"+n)).toHaveAttribute("style",/--font: 2.5cqw/);
});

test("unspecified adjustments start as stacked choices and can be completed out of order",async({page})=>{
  await open(page);
  await type(page,"调整主标题的字号、间距和颜色");
  const stack = page.locator(".pe-object-chip-row");
  await expect(stack.locator("button")).toHaveCount(3);
  await expect(page.locator(".pe-widget-body")).toHaveCount(0);
  await stack.getByText("间距",{exact:true}).click();
  await expect(page.locator('[data-parameter="spacing"]')).toBeVisible();
  await stack.getByText(/字号/).click();
  await page.locator('[data-parameter="font-size"] input[type=number]').fill("52");
  await page.locator(".pe-widget-body .ic-footer-confirm").click();
  await expect(stack).toContainText("52px");
  await stack.getByText("间距",{exact:true}).click();
  await page.locator('[data-parameter="spacing"] input[type=number]').fill("4");
  await page.locator(".pe-widget-body .ic-footer-confirm").click();
  await expect(stack).toContainText("4px");
  await expect(page.locator(".ld-steps li")).toHaveCount(1);
  await expect(page.locator(".ld-steps li[data-state=waiting]")).toHaveCount(1);
  await stack.getByText("颜色",{exact:true}).click();
  await expect(page.locator(".pe-widget-body")).toContainText("颜色");
});

test("one history sentence previews the title and keeps corrections through undo and refresh",async({page})=>{
  await open(page);
  const title = item(page,"title");
  const original = await title.getAttribute("style");
  const row = page.locator(".ld-steps li");
  await type(page,"主标题改为红色，旋转15度，放大一点");
  await expect(row).toHaveCount(1);
  await expect(row).toHaveAttribute("data-state","done");
  const links = row.locator(".ld-step-value");
  await expect(links).toHaveText(["红色","15°","66px"]);
  const name = row.locator("strong");
  await expect(name).toHaveText("主标题");
  await expect(row.locator(".ld-step-object")).not.toHaveAttribute("title");
  const badge = page.locator(".ld-paper-host .artifact-hover-label");
  await title.hover();
  await expect(badge).toBeVisible();
  const pointerLabel = await badge.boundingBox();
  const pointerOutline = await title.evaluate(el=>getComputedStyle(el).outline);
  await name.hover();
  await expect(title).toHaveClass(/highlighted/);
  await expect(title).toHaveCSS("outline",pointerOutline);
  expect(await badge.boundingBox()).toEqual(pointerLabel);
  await expect(title).toHaveCSS("outline-style","solid");
  await expect(title).toHaveCSS("outline-color","rgb(148, 153, 163)");
  await expect(title).toHaveCSS("box-shadow","none");
  await expect(page.locator(".ld-paper-host .artifact-hover-label")).toHaveText("主标题");
  await page.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-history-sentence.png",animations:"disabled"});
  await links.first().click();
  const hex = page.locator(".pe-widget-body input").last();
  await hex.fill("#B52626");
  await hex.press("Tab");
  await page.locator(".pe-widget-body .ic-footer-confirm").click();
  await expect(links).toHaveText(["#B52626","15°","66px"]);
  await expect(title).toHaveAttribute("data-color","#B52626");
  await links.nth(1).click();
  await expect(page.locator('[data-parameter="angle"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await links.last().click();
  await page.locator('[data-parameter="font-size"] input[type=number]').fill("68");
  await page.locator(".pe-widget-body .ic-footer-confirm").click();
  await expect(row).toHaveCount(1);
  await expect(links).toHaveText(["#B52626","15°","68px"]);
  await row.locator(".ld-step-reverse").click();
  await expect(title).toHaveAttribute("style",original!);
  await row.locator(".ld-step-reverse").click();
  await page.reload();
  await expect(row).toHaveCount(1);
  await expect(links).toHaveText(["#B52626","15°","68px"]);
  await expect(title).toHaveAttribute("data-color","#B52626");
  await expect(title).toHaveAttribute("style",/rotate\(15deg\)/);
});

test("Live correction revises the same title sentence and a different target gets its own step",async({page})=>{
  await open(page);
  await page.locator(".ld-live").click();
  const rows = page.locator(".ld-steps li");
  const initial = "主标题改为红色，旋转15度，放大一点。";
  await say(page,[initial]);
  await expect(rows.locator(".ld-step-value")).toHaveText(["红色","15°","66px"]);
  await say(page,[initial,"不对，改为蓝色。"]);
  await expect(rows.locator(".ld-step-value")).toHaveText(["蓝色","15°","66px"]);
  await expect(rows).toHaveCount(1);
  await say(page,[initial,"不对，改为蓝色。","副标题改成红色。"]);
  await expect(rows).toHaveCount(2);
  await expect(rows.last()).toHaveAttribute("data-state","done");
  await rows.first().locator("strong").hover();
  await expect(item(page,"title")).toHaveClass(/highlighted/);
  await expect(item(page,"subtitle")).not.toHaveClass(/highlighted/);
  await field(page).hover();
  await expect(item(page,"subtitle")).toHaveClass(/selected/);
});

test("P1 history previews and edits on the main canvas from P4 without stealing its draft", async ({page}) => {
  await open(page);
  await type(page,"主标题改为红色");
  const row = page.locator('.ld-steps li[data-step-key="cover/title"]');
  const main = page.locator(".ld-paper-host .ld-paper");
  const title = item(page,"title");
  await expect(row).toHaveAttribute("data-state","done");
  await expect(page.locator(".ld-thumbnails [data-target]")).toHaveCount(0);
  await go(page,4);
  const initial = await title.getAttribute("data-color");
  await field(page).fill("主标题改为蓝色");
  await row.locator("strong").hover();
  await expect(page.locator(".ld-thumbnails .highlighted")).toHaveCount(0);
  await expect(main).toHaveAttribute("data-page","cover");
  await expect(title).toHaveAttribute("data-color","#C92A2A");
  await expect(title).toHaveClass(/highlighted/);
  await expect(title).toHaveCSS("outline-color","rgb(148, 153, 163)");
  await expect(title).toHaveCSS("box-shadow","none");
  await expect(page.locator(".ld-paper-host .artifact-hover-label")).toHaveText("主标题");
  await expect(page.locator(".ld-page-nav")).toContainText("第 1 页");
  await page.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-history-main.png",animations:"disabled"});
  await field(page).hover();
  await expect(main).toHaveAttribute("data-page","closing");
  await expect(title).toHaveAttribute("data-color",initial!);
  await expect(field(page)).toHaveValue("主标题改为蓝色");
  await row.locator(".ld-step-value").click();
  await expect(main).toHaveAttribute("data-page","cover");
  const hex = page.locator(".pe-widget-body input").last();
  await hex.fill("#B52626");
  await hex.press("Tab");
  await page.locator(".pe-widget-body .ic-footer-confirm").click();
  await expect(title).toHaveAttribute("data-color","#B52626");
  await expect(row).toHaveCount(1);
  await go(page,4);
  await expect(title).toHaveAttribute("data-color",initial!);
  await expect(field(page)).toHaveValue("主标题改为蓝色");
  await field(page).press("Enter");
  await expect(title).toHaveAttribute("data-color","#2878D4");
  await row.locator("strong").click();
  await field(page).hover();
  await expect(main).toHaveAttribute("data-page","cover");
  await expect(title).toHaveAttribute("data-color","#B52626");
});

test("P4 typed and Live title changes stay on the main slide after Live navigation", async ({page}) => {
  await open(page);
  const title = item(page,"title");
  const original = await title.getAttribute("data-color");
  await page.locator(".ld-live").click();
  await say(page, ["切到第四页。"]);
  await expect(page.locator(".ld-paper-host .ld-paper")).toHaveAttribute("data-page","closing");
  await page.locator(".ld-live").click();
  await type(page,"主标题改为红色");
  await expect(title).toHaveAttribute("data-color","#C92A2A");
  const row = page.locator('.ld-steps li[data-step-key="closing/title"]');
  await expect(row).toHaveCount(1);
  await row.locator("strong").hover();
  await expect(title).toHaveClass(/highlighted/);
  await expect(page.locator(".ld-thumbnails .highlighted")).toHaveCount(0);
  await page.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-history-page4.png",animations:"disabled"});
  await go(page,1);
  await expect(title).toHaveAttribute("data-color",original!);
  await page.locator(".ld-live").click();
  await go(page,4);
  await say(page, ["主标题改为蓝色。"]);
  await expect(title).toHaveAttribute("data-color","#2878D4");
  await page.locator(".ld-live").click();
  await page.reload();
  await expect(title).toHaveAttribute("data-color","#2878D4");
  await go(page,1);
  await expect(title).toHaveAttribute("data-color",original!);
});

test("continuous Live page turn starts a new target and history undo shows the affected canvas", async ({page}) => {
  await open(page);
  const title = item(page,"title");
  const main = page.locator(".ld-paper-host .ld-paper");
  const coverTitle = await title.getAttribute("data-value");
  await page.locator(".ld-live").click();
  const turn = "切到第四页。";
  await say(page,[turn]);
  await expect(main).toHaveAttribute("data-page","closing");
  const previous = await title.getAttribute("data-value");
  await say(page,[turn, "把主标题改成跨页验证。"]);
  await expect(title).toHaveAttribute("data-value","跨页验证");
  await go(page,1);
  await expect(title).toHaveAttribute("data-value",coverTitle!);
  const row = page.locator('.ld-steps li[data-step-key="closing/title"]');
  await row.locator("strong").hover();
  await expect(main).toHaveAttribute("data-page","closing");
  await row.locator(".ld-step-reverse").click();
  await field(page).hover();
  await expect(main).toHaveAttribute("data-page","closing");
  await expect(title).toHaveAttribute("data-value",previous!);
  await row.locator(".ld-step-reverse").click();
  await expect(title).toHaveAttribute("data-value","跨页验证");
});

test("named color refinements, widget and Live update one control on the original sentence",async({page})=>{
  await open(page);
  const title = item(page,"title");
  const original = await title.getAttribute("data-color");
  const rows = page.locator(".ld-steps li");
  const values = rows.locator(".ld-step-value");
  await type(page,"主标题改成红色，旋转15度，放大一点");
  await expect(values).toHaveText(["红色","15°","66px"]);
  const first = await rows.elementHandle();
  await type(page,"调整主标题颜色");
  await expect(rows).toHaveCount(1);
  await expect(page.locator(".pe-object-chip-anchor")).toContainText("红色");
  await openCanvasChip(page);
  const hex = page.locator(".pe-widget-body input").last();
  await hex.fill("#B52626");
  await hex.press("Tab");
  await page.locator(".pe-widget-body .ic-footer-confirm").click();
  await expect(values).toHaveText(["#B52626","15°","66px"]);
  await expect(page.locator(".pe-widget-pair")).toHaveAttribute("data-open","false");
  await expect(page.locator(".ld-steps-heading small")).toHaveText("1/1");
  await page.screenshot({path:"artifacts/workbuddy-demo/evidence/ppt-chip-revision.png",animations:"disabled"});
  await page.locator(".ld-live").click();
  await say(page,["主标题改成蓝色。"]);
  await expect(values).toHaveText(["蓝色","15°","66px"]);
  await expect(rows).toHaveCount(1);
  expect(await first!.evaluate(el=>el.isConnected)).toBe(true);
  await expect(page.locator(".pe-widget-body")).toHaveCount(0);
  await page.reload();
  await expect(values).toHaveText(["蓝色","15°","66px"]);
  await rows.locator(".ld-step-reverse").click();
  await expect(title).toHaveAttribute("data-color",original!);
  await rows.locator(".ld-step-reverse").click();
  await expect(title).toHaveAttribute("data-color","#2878D4");
});

test("a spoken value resolves a waiting color chip in place",async({page})=>{
  await open(page);
  const rows = page.locator(".ld-steps li");
  await type(page,"调整主标题颜色");
  await expect(rows).toContainText("等待选色");
  const first = await rows.elementHandle();
  await expect(page.locator(".pe-widget-pair")).toHaveAttribute("data-open","false");
  await page.locator(".ld-live").click();
  await say(page,["改成红色。"]);
  await expect(item(page,"title")).toHaveAttribute("data-color","#C92A2A");
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAttribute("data-state","done");
  expect(await first!.evaluate(el=>el.isConnected)).toBe(true);
  await expect(rows.locator(".ld-step-value")).toHaveText("红色");
  await expect(page.locator(".pe-object-chip-anchor")).toContainText("红色");
  await expect(page.locator(".pe-widget-body")).toHaveCount(0);
});

test("Live sketch without pointing starts beside the rendered heading", async ({ page }) => {
  await open(page);
  await go(page, 4);
  await page.locator(".ld-bottom .ld-live").click();
  await say(page, ["这页我来画一下。"]);
  const pen = page.locator(".ld-paper-host .ld-ink-pin");
  await expect(pen).toBeVisible();
  const title = await item(page, "title").evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el.firstElementChild!);
    const r = range.getBoundingClientRect();
    return { right: r.right, center: r.top + r.height / 2 };
  });
  const box = (await pen.boundingBox())!;
  expect(box.x - title.right).toBeGreaterThan(3);
  expect(box.x - title.right).toBeLessThan(16);
  expect(Math.abs(box.y + box.height / 2 - title.center)).toBeLessThan(3);
});

test("Live sketch on page four locks the start point, reflows three columns and adopts three pictures as a separate step", async ({
  page,
}) => {
  await open(page);
  await go(page, 4);
  const slide = page.locator(".ld-paper-host");
  const row = item(page, "step-title2");
  const initial = await row.boundingBox();
  const slots = slide.locator(".ld-picture-slot");
  const pictures = slide.locator('[data-slide-object^="step-picture"] img');
  const canvas = slide.locator(".ld-ink-layer canvas");
  await page.locator(".ld-bottom .ld-live").click();
  await row.hover();
  await say(page, ["这个布局变成纵向的排列"], [false]);
  await item(page, "step-title1").hover();
  await say(page, ["这个布局变成纵向的排列，我来画下布局"]);
  await expect(canvas).toBeVisible();
  await expect(slide.locator(".ld-ink-layer")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(canvas).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const mark = await slide.locator(".ld-ink-pin").boundingBox();
  expect(Math.abs(mark!.x + 3 - initial!.x - initial!.width / 2)).toBeLessThan(2);
  expect(Math.abs(mark!.y + mark!.height - 3 - initial!.y - initial!.height / 2)).toBeLessThan(2);
  const b = (await canvas.boundingBox())!;
  expect(b).toEqual(await slide.boundingBox());
  const tools = (await slide.locator(".ld-ink-tools").boundingBox())!;
  expect(tools.y + tools.height).toBeLessThan(b.y);
  const move = (x: number, y: number) => page.mouse.move(b.x + b.width * x, b.y + b.height * y, { steps: 4 });
  const draw = async (x: number, w: number) => {
    await move(x, 0.28);
    await page.mouse.down();
    await move(x + w, 0.28);
    await move(x + w, 0.58);
    await move(x, 0.58);
    await move(x, 0.28);
    await page.mouse.up();
    await move(x, 0.7);
    await page.mouse.down();
    await move(x + w, 0.7);
    await page.mouse.up();
  };
  const confirm = slide.locator(".ic-footer-confirm");
  await draw(0.07, 0.21);
  await confirm.click();
  await expect(page.getByText(/还没识别出三列/)).toBeVisible();
  await expect(canvas).toHaveAttribute("data-stroke-count", "2");
  await say(page, ["这个布局变成纵向的排列，我来画下布局", "上面放三张产品图，下方是具体说明"]);
  await expect(field(page)).toHaveValue("");
  await expect(canvas).toHaveAttribute("data-stroke-count", "2");
  await draw(0.345, 0.28);
  await draw(0.68, 0.24);
  await page.getByRole("button", { name: "缩小草图" }).click();
  await expect(slide.locator(".ld-zoom")).toHaveText("90%");
  expect(await canvas.boundingBox()).toEqual(b);
  await confirm.click();
  await expect(slide.locator(".ld-layout-progress")).toBeVisible();
  await expect(slots).toHaveCount(0);
  await expect(slots).toHaveCount(3);
  await expect(page.locator(".ld-column-pictures")).toHaveCount(0);
  const boxes = await slots.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
  for (const [i, box] of boxes.entries()) {
    expect(box.width).toBeCloseTo(boxes[0].width, 1);
    const title = item(page, "step-title" + (i + 1));
    await expect(title).toHaveText(["会前准备", "现场修改", "会后交付"][i]);
    const t = (await title.boundingBox())!;
    expect(t.y).toBeGreaterThan(box.bottom);
    expect(t.x).toBeGreaterThan(box.x);
    expect(t.x).toBeLessThan(box.right);
  }
  const widget = page.locator(".ld-column-pictures");
  const openAt = async (i: number) => {
    await slots.nth(i).locator("button").click();
    await expect(widget.locator(".ld-image-progress")).toBeVisible();
    await expect(widget.getByRole("region", { name: "项目推荐" })).toBeVisible();
    await expect(widget.locator(".ic-gallery-suggestions button")).toHaveText(["会前准备", "现场修改", "会后交付"]);
    await expect(widget.locator(".ic-gallery-suggestions button").nth(i)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  };
  await openAt(0);
  await widget.getByRole("button", { name: "会后交付" }).click();
  await expect(widget.getByRole("button", { name: "会后交付" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(widget).toHaveCount(0);
  await expect(slots).toHaveCount(3);
  await page.setViewportSize({ width: 760, height: 740 });
  await openAt(1);
  const adopt = widget.locator(".ic-footer-confirm");
  await expect(adopt).toBeInViewport({ ratio: 1 });
  await page
    .locator(".pe-widget-body input[type=file]")
    .setInputFiles("apps/web/public/assets/xiaoyi-work/live-deck-fold-forms.png");
  await expect(widget.locator("img").nth(1)).toHaveAttribute("src", /^data:image\/jpeg/);
  await expect(pictures).toHaveCount(0);
  await adopt.click();
  await expect(pictures).toHaveCount(3);
  await expect(pictures.nth(0)).toHaveAttribute("src", /work-scene/);
  await expect(pictures.nth(1)).toHaveAttribute("src", /^data:image\/jpeg/);
  await expect(pictures.nth(2)).toHaveAttribute("src", /fold-forms/);
  await page.setViewportSize({ width: 1440, height: 1024 });
  await go(page, 3);
  await expect(slide.locator('[data-slide-object^="step-picture"]')).toHaveCount(0);
  await go(page, 4);
  await page.reload();
  await page.getByRole("button", { name: "编辑产品演示 PPT", exact: true }).click();
  await expect(pictures).toHaveCount(3);
  await expect(pictures.nth(1)).toHaveAttribute("src", /^data:image\/jpeg/);
  const reverse = async (label: string) => {
    const button = page.getByRole("button", { name: label, exact: true });
    await button.locator("..").hover();
    await button.click();
  };
  await reverse("撤销第4页三列配图");
  await expect(slots).toHaveCount(3);
  await reverse("撤销第4页页面布局");
  await expect(slots).toHaveCount(0);
  expect(await row.boundingBox()).toEqual(initial);
  await reverse("重做第4页页面布局");
  await reverse("重做第4页三列配图");
  await expect(pictures).toHaveCount(3);
  await type(page, "我来画一下");
  await expect(canvas).toBeVisible();
  await page.getByRole("button", { name: "取消绘制" }).click();
  await expect(canvas).toHaveCount(0);
  await expect(pictures).toHaveCount(3);
  await type(page, "图片2旋转15度");
  await expect(item(page, "step-picture2")).toHaveAttribute("style", /rotate\(15deg\)/);
  await expect(item(page, "step-picture1")).not.toHaveAttribute("style", /rotate\(15deg\)/);
});

test("PPT labels use model order even with reordered DOM, then renumber by surviving ID",async({page})=>{
  await open(page);
  const second = item(page,"stat2");
  await expect(page.locator(".ld-thumbnails [data-artifact-label]")).toHaveCount(0);
  await second.evaluate(node=>node.parentElement!.prepend(node));
  await second.hover();
  const badge = page.locator(".ld-paper-host .artifact-hover-label");
  await expect(badge).toHaveText("数据 2");
  await type(page,(await badge.innerText())+"改为蓝色");
  await expect(second).toHaveCSS("color","rgb(40, 120, 212)");
  await type(page,"删除数据 1");
  await expect(second).toHaveAttribute("data-artifact-label","数据 1");
  await page.getByRole("switch",{name:"开启 Live"}).click();
  await item(page,"stat3").hover();
  await say(page,["数据一改成红色"]);
  await expect(second).toHaveCSS("color","rgb(201, 42, 42)");
  await expect(item(page,"stat3")).not.toHaveCSS("color","rgb(201, 42, 42)");
});

test("Live rewrites only slide four body in everyday language and keeps the title red", async ({page})=>{
  const real=process.env.WORKBUDDY_TEST_LOCAL_GPT==="1";
  test.setTimeout(real?120000:30000);
  let calls=0;
  await page.route("**/api/workbuddy-demo/interpret",async route=>{
    const input=route.request().postDataJSON();
    calls++;
    expect(input).not.toHaveProperty("native");
    const color=input.text.includes("红色");
    const body=input.targets.findIndex((t:any)=>t.page===4 && t.label===(color?"主标题":"正文"));
    if(!color) expect(input.targets[body].selected).toBe(true);
    expect(input.current).toBe(4);
    expect(input.voice).toBe(true);
    if(real){
      const response=await page.request.post("http://127.0.0.1:5209/api/workbuddy-demo/interpret",
        {data:input,timeout:95000});
      expect(response.ok()).toBe(true);
      return route.fulfill({response});
    }
    if(color) return route.fulfill({json:{route:"edit",actions:[{kind:"color",target:body,value:"#C92A2A"}]}});
    return route.fulfill({json:
      {route:"edit",actions:[{kind:"text",target:body,value:"把手头的资料整理成能直接交付的成果。"}]}});
  });
  await open(page);
  await go(page,4);
  await page.locator(".ld-live").click();
  const title=item(page,"title"), body=item(page,"body");
  const before=await body.getAttribute("data-value");
  await say(page,["主标题改成红色。"]);
  await expect(title).toHaveAttribute("data-color","#C92A2A",{timeout:real?20000:5000});
  expect(calls).toBe(1);
  await expect(page.locator('.pe-widget-pair[data-owner="title"]')).toHaveAttribute("data-open","false");
  await body.hover({timeout:3000});
  await say(page,["主标题改成红色。","文本改成人话。"]);
  await expect(body).not.toHaveAttribute("data-value",before!,{timeout:real?95000:5000});
  await expect(body).not.toHaveAttribute("data-value","人话");
  await expect(title).toHaveAttribute("data-color","#C92A2A");
  await expect(title).toHaveAttribute("data-value","让工作随形态继续");
  await expect(page.locator(".pe-widget-pair")).toHaveCount(0);
  await expect(page.locator(".ld-steps li")).toHaveCount(2);
  expect(calls).toBe(2);
});

test("slide four Live keeps a collapsed title color chip through empty speech and reopens it on a repeated color", async ({page})=>{
  let release!:()=>void;
  const hold=new Promise<void>(resolve=>release=resolve);
  const description = "把讲工作形态的那句话改成红色。";
  await page.route("**/api/workbuddy-demo/interpret",async route=>{
    const input = route.request().postDataJSON();
    expect([description,"主标题改成红色。"]).toContain(input.text);
    const target = input.targets.findIndex((t:any)=>t.page===4 && t.label==="主标题");
    await hold;
    await route.fulfill({json:{route:"edit",actions:[{target,kind:"color",value:"#C92A2A"}]}});
  });
  await open(page);
  await go(page,4);
  await page.locator(".ld-live").click();
  await page.locator(".ld-header").hover();
  const sent=page.waitForRequest("**/api/workbuddy-demo/interpret");
  await say(page,[description]);
  await sent;
  await item(page,"body").hover();
  await page.evaluate(()=>{const e=(window as any).engine;e.onspeechstart();e.onspeechend()});
  release();
  await expect(item(page,"title")).toHaveAttribute("data-color","#C92A2A");
  const pair=page.locator('.pe-widget-pair[data-owner="title"]');
  await expect(pair).toHaveAttribute("data-open","false");
  await expect(pair.locator("button")).toBeInViewport({ratio:1});
  await expect(pair).toContainText("红色");
  await openCanvasChip(page);
  await item(page,"body").click();
  await expect(pair).toHaveCount(0);
  await say(page,[description,"主标题改成红色。"]);
  await expect(pair).toHaveAttribute("data-open","false");
  await expect(page.locator(".ld-steps li")).toHaveCount(1);
});

test("a breath without words cannot retarget a typed draft during Live", async ({page})=>{
  await open(page);
  const title = item(page,"title"), product = item(page,"product");
  await page.locator(".ld-live").click();
  await title.click();
  await field(page).fill("改为蓝色");
  await product.hover();
  await page.evaluate(()=>{const e=(window as any).engine;e.onspeechstart();e.onspeechend()});
  await field(page).press("Enter");
  await expect(title).toHaveAttribute("data-color","#2878D4");
  await expect(product).not.toHaveAttribute("data-color","#2878D4");
});

test("Live submits only final speech to GPT and preserves model chip values and page ownership", async ({page})=>{
  let release!:()=>void;
  const gate=new Promise<void>(resolve=>release=resolve);
  const calls:any[]=[];
  await page.route("**/api/workbuddy-demo/interpret",async route=>{
    const request=route.request().postDataJSON();
    const target=request.targets.findIndex((v:any)=>v.label==="主标题");
    calls.push(request);
    const text = calls.length===1;
    if(text) await gate;
    await route.fulfill({json:{route:"edit",actions:[{target,kind:text?"text":"color",value:text?"移动工作台":"#FF0000"}]}});
  });
  await open(page);
  await page.getByRole("switch",{name:"开启 Live"}).click();
  await item(page,"title").hover();
  await say(page,["这句话"],[false]);
  expect(calls).toHaveLength(0);
  await say(page,["这句话帮我换种说法"]);
  await expect.poll(()=>calls.length).toBe(1);
  expect(calls[0].targets.filter((t:any)=>t.selected).map((t:any)=>t.label)).toEqual(["主标题"]);
  expect(JSON.stringify(calls[0])).not.toContain("data:image");
  await go(page,2);
  release();
  await expect(page.locator(".ld-steps")).toContainText("P1");
  await expect(item(page,"title")).not.toHaveAttribute("data-value","移动工作台");
  await go(page,1);
  await expect(item(page,"title")).toHaveAttribute("data-value","移动工作台");
  await type(page,"主标题改成红色");
  await expect(item(page,"title")).toHaveAttribute("data-color","#FF0000");
  await expect(page.locator(".pe-widget-pair")).toHaveAttribute("data-open","false");
  expect(calls).toHaveLength(2);
});

test("PPT Live receives only user deltas, scopes recommendations, and releases the mic", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as any;
    // No browser dictation. Use a silent audio track instead of a physical mic.
    w.SpeechRecognition = w.webkitSpeechRecognition = undefined;
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = new AudioContext().createMediaStreamDestination().stream;
      w.track = stream.getAudioTracks()[0];
      return stream;
    };
    w.emit = (
      delta: string,
      event_id: string,
      type = "session.input_transcript.delta",
    ) =>
      w.channel.onmessage({ data: JSON.stringify({ type, delta, event_id }) });
    w.RTCPeerConnection = class {
      iceGatheringState = "complete";
      localDescription = { sdp: "test-offer" };
      addTrack() {}
      createDataChannel() {
        return (w.channel = {
          readyState: "open",
          close() {},
          send(data: string) {
            w.lastEvent = JSON.parse(data).type;
            w.emit("", "", "session.closed");
          },
        });
      }
      async createOffer() {
        return this.localDescription;
      }
      async setLocalDescription() {}
      async setRemoteDescription() {
        w.emit("", "", "session.started");
      }
      close() {}
    };
  });
  const calls: any[] = [];
  await page.route("**/api/workbuddy-demo/live-session", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ sdp: "test-offer" });
    await route.fulfill({ json: { sdp: "test-answer" } });
  });
  await page.route("**/api/workbuddy-demo/interpret", async (route) => {
    const request = route.request().postDataJSON();
    calls.push(request);
    if (!request.voice || request.text.includes("蓝色")) {
      const target=request.targets.findIndex((t:any)=>t.label==="主标题");
      return route.fulfill({json:{route:"edit", actions:[{target,kind:"color",value:request.voice?"#2878D4":"#C92A2A"}]}});
    }
    if (request.text.includes("重量")) {
      const target = request.targets.findIndex((t: any) =>
        t.text.includes("1.16"),
      );
      return route.fulfill({
        json: {
          route:"edit",actions:[{target,kind:"color",value:"#C92A2A"}],
        },
      });
    }
    const target = request.targets.findIndex((t: any) => t.selected);
    await route.fulfill({
      json: { route: "edit", actions: [{ kind: "字间距", value: "", target }] },
    });
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "编辑产品演示 PPT", exact: true })
    .click();
  await page.getByRole("switch", { name: "开启 Live" }).click();
  await expect(page.locator(".ld-live-label")).toContainText("收音中");
  await item(page, "title").hover();
  await page.evaluate(() => {
    const emit = (window as any).emit;
    emit("删除主标题", "o", "session.output_transcript.delta");
    emit("字太挤了", "a");
    emit("字太挤了", "a");
  });
  await expect(field(page)).toHaveValue("字太挤了");
  await item(page, "product").hover();
  await page.waitForTimeout(950);
  expect(calls).toHaveLength(0);
  await page.evaluate(() => (window as any).emit("我来调。", "b"));
  await expect(page.locator(".pe-object-chip-anchor")).toContainText("间距");
  await expect(page.locator(".pe-widget-pair")).toHaveAttribute(
    "data-open",
    "false",
  );
  expect(calls).toHaveLength(1);
  expect(calls[0].voice).toBe(true);
  expect(calls[0].text).toBe("字太挤了我来调。");
  expect(
    calls[0].targets.filter((t: any) => t.selected).map((t: any) => t.label),
  ).toEqual(["主标题"]);
  await item(page, "title").hover();
  const titleColor = await item(page, "title").evaluate(
    (el) => getComputedStyle(el).color,
  );
  await page.evaluate(() =>
    (window as any).emit("把讲重量的那个数字改成红色。", "weight"),
  );
  await expect(item(page, "stat3")).toHaveCSS("color", "rgb(201, 42, 42)");
  await expect(item(page, "title")).toHaveCSS("color", titleColor);
  // Even an exact color must round-trip through the planner.
  await page.evaluate(() => (window as any).emit("主标题改为蓝色。", "local"));
  await page.waitForFunction(() => document.querySelector('.ld-paper-host [data-slide-object="title"]')
    ?.getAttribute("data-color")==="#2878D4",null,{timeout:750});
  await expect(page.locator('.pe-widget-pair[data-owner="title"]')).toHaveAttribute("data-open","false");
  expect(calls).toHaveLength(3);
  await item(page, "product").hover();
  await page.evaluate(() => (window as any).emit("。", "late"));
  await expect(field(page)).toHaveValue("");
  await page.waitForTimeout(450);
  await expect(page.locator('.pe-widget-pair[data-owner="title"]')).toHaveAttribute("data-open","false");
  await page.evaluate(() => {
    (window as any).emit("改为蓝色。", "c");
    window.dispatchEvent(new Event("blur"));
  });
  await expect(field(page)).toHaveValue("改为蓝色。");
  expect(
    await page.evaluate(() => [
      (window as any).track.readyState,
      (window as any).lastEvent,
    ]),
  ).toEqual(["ended", "session.close"]);
  await page.waitForTimeout(900);
  expect(calls).toHaveLength(3);
  await type(page, "主标题改成红色");
  await expect.poll(() => calls.length).toBe(4);
  expect(calls[3].voice).toBeUndefined();
});

for(const platform of ["web","mini"])test("generated "+platform+" prototype shares Live targets, history and isolated interactive preview",async({page})=>{
  await installVoice(page);
  const choice={label:"湖畔店",detail:"近公园",binding:"store",icon:"coffee"};
  const prototype={platform,brand:"小树咖啡",accent:"#176859",screens:[
    {title:"选择门店",subtitle:"咖啡时光",layout:"cards",action:"下一步",destination:2,items:[choice,{...choice,label:"朝阳店"}]},
    {title:"填写信息",subtitle:"店内预约",layout:"form",action:"预约",destination:3,items:[{...choice,label:"姓名",detail:"您的称呼",binding:"name"},{...choice,label:"时间",detail:"您的时间",binding:"time"}]},
    {title:"预约信息",subtitle:"到店前核对",layout:"list",action:"回首页",destination:1,items:[{...choice,label:"门店",detail:"待选"},{...choice,label:"称呼",detail:"待填",binding:"name"}]},
  ]};
  await page.route("**/api/workbuddy-demo/generate",r=>r.fulfill({contentType:"application/x-ndjson",body:JSON.stringify({artifact:{id:"test-prototype",kind:"prototype",model:"test",title:"门店预约",prototype}})+'\n{"done":true}\n'}));
  await page.goto("/");
  await expect(page.getByRole("button",{name:"图片生成"})).toHaveCount(0);
  await page.getByRole("button",{name:"Web / 小程序"}).click();
  await page.getByRole("textbox",{name:"小艺Work 任务输入"}).fill("做一个"+(platform==="mini"?"小程序":"网站")+"预约原型");
  await page.getByRole("button",{name:"发送请求",exact:true}).click();
  const bar=page.getByRole("textbox",{name:"原型修改要求"});
  const submit=async(text:string)=>{await bar.fill(text);await bar.press("Enter")};
  await expect(bar).toBeVisible();
  if(platform==="mini"){
    await expect(page.locator(".ld-thumbnails,.ld-page-nav")).toHaveCount(0);
    await expect(page.locator(".proto-map button")).toHaveCount(3);
    await expect(page.locator('.proto-map [aria-current="page"]')).toHaveText("选择门店");
  }else await expect(page.locator(".ld-thumbnails .ld-paper")).toHaveCount(3);
  await expect(item(page,"product").locator("img")).toHaveAttribute("src",/^data:image\/svg/);
  await expect(item(page,"brand-mark").locator("svg path")).toHaveCount(1);
  const action=item(page,"action");
  await page.locator(".ld-header .vx-launch").click();
  await expect(page.locator(".vx-player canvas")).toHaveAttribute("width",platform==="mini"?"720":"1280");
  await expect(page.getByLabel("选择片段")).toContainText("填写信息");
  await page.keyboard.press("Escape");
  await page.locator(".ld-live").click();
  await action.hover();
  await expect(page.locator(".artifact-hover-label")).toHaveText("按钮");
  await say(page,["这个改成红色。"]);
  await expect(action).toHaveAttribute("data-color","#C92A2A");
  await page.locator(".ld-live").click();
  await openCanvasChip(page);
  await page.keyboard.press("Escape");
  await page.locator(".ld-stage").click({position:{x:1,y:2}});
  await expect(page.locator(".pe-widget-pair, .ld-paper-host .selected")).toHaveCount(0);
  await expect(action).toHaveAttribute("data-color","#C92A2A");
  await action.click();
  await submit("按钮文字改为去预约");
  await expect(action).toHaveText("去预约");
  await submit("按钮圆角改为20");
  await expect(action).toHaveAttribute("style",/border-radius: (5\.555|1\.562)/);
  if(platform==="mini"){
    await action.locator(".proto-follow").click();
    await expect(page.locator('.proto-map [aria-current="page"]')).toHaveText("填写信息");
  }else await go(page,2);
  await item(page,"detail-2").hover();
  await expect(page.locator(".artifact-hover-label")).toHaveText("输入框 2");
  await submit("输入框 2 改为几点到店");
  await expect(item(page,"detail-2")).toHaveText("几点到店");
  await expect(item(page,"detail-1")).toHaveText("您的称呼");
  await page.getByRole("button",{name:"撤销第2页输入框 2"}).click();
  await expect(item(page,"detail-2")).toHaveText("您的时间");
  await page.getByRole("button",{name:"重做第2页输入框 2"}).click();
  await expect(item(page,"detail-2")).toHaveText("几点到店");
  await page.reload();
  await expect(item(page,"detail-2")).toHaveText("几点到店");
  if(platform==="mini")await page.locator(".proto-map").getByRole("button",{name:"选择门店"}).click();
  else await go(page,1);
  await page.locator(".proto-play").click();
  const dialog=page.getByRole("dialog",{name:"原型预览"});
  if(platform==="mini")await expect(dialog.locator("header span")).toHaveText("交互预览");
  await dialog.getByRole("button",{name:"朝阳店"}).click();
  await dialog.getByRole("button",{name:"去预约"}).click();
  await dialog.getByPlaceholder("您的称呼").fill("试填姓名");
  await dialog.getByRole("button",{name:"预约",exact:true}).click();
  await expect(dialog).toContainText("朝阳店");
  await expect(dialog).toContainText("试填姓名");
  await dialog.getByRole("button",{name:"返回编辑"}).click();
  await expect(action).toHaveText("去预约");
  await expect(page.locator(".ld-editor")).not.toContainText("试填姓名");
  await page.setViewportSize({width:780,height:740});
  await expect(page.locator(".ld-paper-host")).toBeInViewport({ratio:.99});
  await expect(bar).toBeInViewport();
});

test("an earlier semantic response cannot switch away from the next unfinished draft", async ({page})=>{
  await open(page);
  let release!:()=>void;
  const hold=new Promise<void>(resolve=>release=resolve);
  await page.route("**/api/workbuddy-demo/interpret",async route=>{
    await hold;
    const {text,targets}=route.request().postDataJSON();
    const title=text.includes("主标题");
    const target=targets.findIndex((t:any)=>t.label===(title?"主标题":"副标题"));
    await route.fulfill({json:{route:"edit",actions:[{kind:title?"color":"text",target,value:title?"#C92A2A":"春季新品"}]}});
  });
  const request=page.waitForRequest("**/api/workbuddy-demo/interpret");
  await type(page,"主标题改为红色");
  await request;
  await field(page).fill("副标题改为春季新品");
  release();
  await expect(item(page,"title")).toHaveAttribute("data-color","#C92A2A");
  await expect(field(page)).toHaveValue("副标题改为春季新品");
  await field(page).press("Enter");
  await expect(page.locator('.ld-paper-host [data-role=subtitle]')).toHaveAttribute("data-value","春季新品");
});

test("pointed qualitative opacity keeps a close chip and a separate adjustable panel", async ({page})=>{
  await open(page);
  const image=item(page,"product");
  const pair=page.locator(".pe-widget-pair");
  const chip=pair.locator(".pe-object-chip-anchor");
  const checkGap=async (selector:string)=>{
    await expect.poll(async()=>page.evaluate(sel=>{
      const box=document.querySelector('.ld-paper-host [data-target="product"]')!.getBoundingClientRect();
      const popup=document.querySelector(sel)!.getBoundingClientRect();
      return Math.max(box.left-popup.right,popup.left-box.right,box.top-popup.bottom,popup.top-box.bottom);
    },selector)).toBeCloseTo(6,0);
  };
  await page.locator(".ld-live").click();
  await image.hover({position:{x:8,y:90}});
  await say(page,["改透明一点。"]);
  await expect(chip).toContainText("透明度");
  await expect(image).toHaveCSS("opacity","0.85");
  await expect(chip).toContainText("85%");
  await expect(pair).toHaveAttribute("data-owner","product");
  await checkGap(".pe-object-chip-anchor");
  await openCanvasChip(page);
  const slider=pair.locator('[data-parameter="opacity"]');
  await expect(slider).toBeVisible();
  await checkGap(".pe-widget-pair");
  await slider.getByRole("spinbutton").fill("70");
  await slider.getByRole("button",{name:"确认"}).click();
  await expect(image).toHaveCSS("opacity","0.7");
  await expect(chip).toContainText("70%");
  await page.locator(".ld-live").click();
  await type(page,"图片再透明一点");
  await expect(chip).toContainText("55%");
  await expect(image).toHaveCSS("opacity","0.55");
  // Speech, widget and typed adjustments refine the same object property.
  const steps = page.locator(".ld-steps li[data-state=done]");
  await expect(steps).toHaveCount(1);
  await expect(steps.locator(".ld-step-value")).toHaveText("55%");
  await expect(page.locator(".ld-steps")).not.toContainText("截图");
});

test("blank clicks dismiss selected objects and chips without committing a preview or stopping Live", async ({page})=>{
  await open(page);
  const host=page.locator(".ld-paper-host");
  const blank=()=>host.click({position:{x:10,y:10}});
  const margin=()=>page.locator(".ld-stage").click({position:{x:1,y:2}});
  const pair=page.locator(".pe-widget-pair");
  const cleared=async()=>{
    await expect(host.locator(".selected, .highlighted")).toHaveCount(0);
    await expect(host.locator(".artifact-hover-label")).toBeHidden();
    await expect(pair).toHaveCount(0);
  };
  await type(page,"主标题改为红色");
  await expect(pair).toHaveAttribute("data-open","false");
  await field(page).click();
  await expect(pair).toBeVisible();
  await blank();
  await cleared();
  await expect(item(page,"title")).toHaveAttribute("data-color","#C92A2A");
  await expect(page.locator(".ld-steps li[data-state=done]")).toHaveCount(1);
  await blank();
  await expect(item(page,"background")).toHaveAttribute("aria-pressed","true");
  await margin();
  await cleared();
  await page.locator(".ld-steps .ld-step-value").click();
  await expect(pair.locator(".pe-widget-body")).toBeVisible();
  await margin();
  await cleared();
  await item(page,"product").click();
  await type(page,"改透明一点");
  await openCanvasChip(page);
  await pair.getByRole("spinbutton").fill("55");
  await expect(item(page,"product")).toHaveCSS("opacity","0.55");
  await margin();
  await cleared();
  await expect(item(page,"product")).toHaveCSS("opacity","0.85");
  await type(page,"调整主标题的字号、间距和颜色");
  await expect(pair.locator("button")).toHaveCount(3);
  await blank();
  await cleared();
  await expect(page.locator(".ld-steps li[data-state=waiting]")).toHaveCount(0);
  await item(page,"title").click();
  await item(page,"subtitle").click({modifiers:["Shift"]});
  await expect(host.locator(".selected")).toHaveCount(2);
  await blank();
  await cleared();
  await page.locator(".ld-live").click();
  await item(page,"product").hover();
  await say(page,["改透明一点。"]);
  await expect(pair).toBeVisible();
  await blank();
  await cleared();
  await expect(page.getByRole("switch",{name:"关闭 Live"})).toBeVisible();
});

for (const [target, prompt, height, side, direction] of [
  ["stat2","半折尺寸改个颜色",1380,"right","down"],
  ["stat2","半折尺寸改个颜色",1024,"right","up"],
  ["stat3","产品重量改个颜色",1024,"left","up"],
] as const) {
  test(`mouse chip hugs the visible text and stays fixed on toggle · ${side} ${direction}`, async ({page}) => {
    await page.setViewportSize({width:1440,height});
    await open(page);
    await type(page,prompt);
    const chip = page.locator(".pe-object-chip-anchor");
    await expect(chip).toBeVisible();
    const text = await item(page,target).evaluate(node => {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      range.selectNodeContents(walker.nextNode()!);
      return range.getBoundingClientRect().toJSON();
    });
    const before = (await chip.boundingBox())!;
    expect(side === "right" ? before.x-text.right : text.left-before.x-before.width).toBeCloseTo(6,1);
    expect(before.y+before.height/2).toBeCloseTo((text.top+text.bottom)/2,1);
    await openCanvasChip(page);
    const body = (await page.locator(".pe-widget-body").boundingBox())!;
    expect(direction === "down" ? body.y-before.y-before.height : before.y-body.y-body.height).toBeCloseTo(8,1);
    expect(side === "right" ? body.x-text.right : text.left-body.x-body.width).toBeCloseTo(6,1);
    expect(await chip.boundingBox()).toEqual(before);
    await chip.getByRole("button").click();
    await expect(page.locator(".pe-widget-body")).toHaveCount(0);
    expect(await chip.boundingBox()).toEqual(before);
  });
}

test("mouse size preview holds the chip and slider still as text reflows", async ({page}) => {
  await open(page);
  await type(page,"主标题调整字号");
  await openCanvasChip(page);
  const chip = page.locator(".pe-object-chip-anchor");
  const panel = page.locator(".pe-widget-body");
  const before = (await chip.boundingBox())!;
  const slider = panel.getByRole("slider");
  const track = await slider.boundingBox();
  await panel.getByRole("spinbutton").fill("32");
  await expect(item(page, "title")).toHaveAttribute("style",/--font: 2.5cqw/);
  expect(await chip.boundingBox()).toEqual(before);
  expect(await slider.boundingBox()).toEqual(track);
});

test("Haidilao sample opens in Live Edit, previews a local order and resets independently", async ({page}) => {
  await installVoice(page);
  const generated:string[]=[];
  page.on("request", r => { if(r.url().endsWith("/api/workbuddy-demo/generate")) generated.push(r.url()) });
  await page.goto("/?language=zh");
  const sample = page.getByRole("navigation", {name:"示例任务"}).getByRole("button",{name:"编辑海底捞订餐小程序"});
  await sample.click();
  await expect(page.locator(".wb-history > small").last()).toHaveText("任务 (0)");
  await expect(page.locator(".proto-map button")).toHaveCount(3);
  await expect(page.locator(".ld-thumbnails,.ld-page-nav")).toHaveCount(0);
  await expect.poll(()=>item(page,"product").locator("img").evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({path:"artifacts/workbuddy-demo/evidence/haidilao-sample.png"});
  const action=item(page,"action");
  await page.locator(".ld-live").click();
  await action.hover();
  await say(page,["按钮文字改为下一步。"]);
  await expect(action).toHaveText("下一步");
  await page.locator(".ld-live").click();
  await page.getByRole("button",{name:"编辑产品演示 PPT"}).click();
  await expect(page.locator(".ld-thumbnails")).toBeVisible();
  await page.reload();
  await sample.click();
  await expect(action).toHaveText("下一步");
  await page.locator(".proto-play").click();
  const dialog=page.getByRole("dialog",{name:"原型预览"});
  await dialog.getByRole("button",{name:/麻辣双人餐/}).click();
  await dialog.getByRole("button",{name:"下一步"}).click();
  await dialog.getByPlaceholder("怎么称呼你？").fill("小林");
  await dialog.getByPlaceholder("例如今天 18:30").fill("19:30");
  await dialog.getByRole("button",{name:"核对订单"}).click();
  for(const value of ["麻辣双人餐","小林","19:30"]) await expect(dialog).toContainText(value);
  await dialog.getByRole("button",{name:"确认订餐"}).click();
  await expect(dialog).toContainText("已模拟点击，未提交数据");
  await dialog.getByRole("button",{name:"返回编辑"}).click();
  await page.getByRole("button",{name:"清理演示",exact:true}).click();
  await page.getByRole("button",{name:"清理演示数据",exact:true}).click();
  await sample.click();
  await expect(action).toHaveText("去选取餐时间");
  await expect(page.locator(".ld-steps li")).toHaveCount(0);
  expect(generated).toEqual([]);
});

test("mini gallery accepts existing pictures and the background batch can be undone", async ({page})=>{
  await installVoice(page);
  await page.goto("/?language=zh");
  await page.getByRole("button",{name:"编辑海底捞订餐小程序",exact:true}).click();
  await page.locator(".ld-live").click();
  const paper=page.locator(".ld-paper-host .ld-paper");
  const initial=await paper.evaluate(el=>getComputedStyle(el).backgroundColor);
  const cues=["所有的背景都改成白色。"];
  await say(page,cues);
  const white="rgb(255, 255, 255)";
  expect(initial).not.toBe(white);
  await expect(paper).toHaveCSS("background-color",white);
  await expect(page.locator(".ld-batch-scope")).toHaveText("3 页");
  const picker=page.locator(".pe-widget-body .ic-agent-color-body");
  const whiteChip=page.locator('.pe-object-chip-anchor[data-action="background"] button');
  await expect(whiteChip).toBeVisible();
  await expect(whiteChip).toContainText("白色");
  await expect(picker).toHaveCount(0);
  await page.locator(".ld-stage").click({position:{x:1,y:2}});
  await expect(picker).toBeHidden();
  await expect(paper).toHaveCSS("background-color",white);
  await expect(page.locator(".ld-steps li[data-state=done]")).toHaveCount(1);
  await page.locator(".ld-steps li").first().hover();
  await page.getByRole("button",{name:"撤销所有页背景修改",exact:true}).click();
  await expect(paper).toHaveCSS("background-color",initial);
  await page.getByRole("button",{name:"重做所有页背景修改",exact:true}).click();
  await expect(paper).toHaveCSS("background-color",white);
  await page.locator(".ld-stage").click({position:{x:1,y:2}});
  cues.push("点餐页的视觉风格参考这张截图。");
  await say(page,cues);
  const chip=page.locator(".pe-object-chip-anchor button");
  await expect(chip).toContainText("图库");
  await chip.click();
  const panel=page.locator(".pe-widget-body");
  await panel.locator('input[type=file]').setInputFiles('apps/web/public/assets/xiaoyi-work/hotpot-table.jpg');
  await expect(panel.locator('img[alt="参考图预览"]')).toBeVisible();
  const sample=page.locator(".ld-paper-host [data-sampled]");
  await expect(sample).toHaveCount(0);
  await panel.locator('.ic-footer-confirm').click();
  await expect(sample).toHaveCount(1);
  await expect(paper).toHaveCSS("background-color",white);
});

test("mini references require confirmation and leave object-specific refinements editable", async ({page})=>{
  await installVoice(page);
  await page.addInitScript(()=>{
    Object.defineProperty(navigator.mediaDevices,"getDisplayMedia",{value:async ()=>{
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=260;
      const brush=canvas.getContext("2d")!;
      const stream=canvas.captureStream(24);
      const draw=()=>{
        if(stream.getVideoTracks()[0].readyState==='ended')return;
        brush.fillStyle="#ffffff";brush.fillRect(0,0,260,260);
        brush.fillStyle="#b02036";brush.beginPath();brush.arc(130,130,60+Math.sin(performance.now()*.009)*20,0,2*Math.PI);brush.fill();
        requestAnimationFrame(draw);
      };
      draw();return stream;
    }});
  });
  await page.goto("/?language=zh");
  await page.getByRole("button",{name:"编辑海底捞订餐小程序",exact:true}).click();
  const chip=page.locator(".pe-object-chip-anchor button");
  const button=item(page,"action");
  const sample=page.locator(".ld-paper-host [data-sampled]");
  await page.locator(".ld-live").click();
  const cues=["所有页面的背景都改成白色。"];
  await say(page,cues);
  const menu=page.locator(".ld-paper-host .ld-paper");
  const hero=item(page,"product").locator("img");
  await expect(menu).toHaveCSS("background-color","rgb(255, 255, 255)");
  await expect(hero).toHaveAttribute("src",/hotpot.svg/);
  const before=await hero.boundingBox();
  await page.locator(".ld-stage").click({position:{x:1,y:2}});
  cues.push("点餐页的风格，我现在截图给你。");
  await say(page,cues);
  await expect(chip).toContainText("截图参考");
  await chip.click();
  await page.getByRole("button",{name:"开始截屏"}).click();
  await expect(sample).toHaveCount(0);
  await page.getByRole("button",{name:"确认材料"}).click();
  await expect(page.locator(".menu-preparing")).toBeVisible();
  await expect(hero).toHaveAttribute("src",/hotpot.svg/);
  await expect(sample).toHaveCount(1);
  await expect(hero).toHaveAttribute("src",/hotpot-table.jpg/);
  await expect(menu).toHaveCSS("background-color","rgb(255, 255, 255)");
  await expect(menu).toHaveCSS("background-image","none");
  await expect(menu.locator(".menu-price")).toHaveText(["¥48","¥98","¥168"]);
  expect(await hero.boundingBox()).toEqual(before);
  await button.hover();
  cues.push("圆角收一点。");
  await say(page,cues);
  await expect(chip).toContainText("22px");
  await openCanvasChip(page);
  const panel=page.locator(".pe-widget-body");
  await panel.getByRole("spinbutton").fill("12");
  await panel.getByRole("button",{name:"确认",exact:true}).click();
  await expect(chip).toContainText("12px");
  await page.locator(".ld-stage").click({position:{x:1,y:2}});
  await button.hover();
  cues.push("像录屏里这样弹一下。");
  await say(page,cues);
  await expect(chip).toContainText("录屏参考");
  await chip.click();
  await page.getByRole("button",{name:"开始录屏"}).click();
  await page.waitForTimeout(1950);
  await page.getByRole("button",{name:/停止 ·/}).click();
  await expect(button).not.toHaveAttribute("style",/reference-pulse/);
  await page.getByRole("button",{name:"确认材料"}).click();
  await expect(button).toHaveAttribute("style",/reference-pulse/);
  await expect(button).toHaveAttribute("style",/border-radius: 3.333/);
  await expect(page.locator(".ld-steps li[data-state=done]")).toHaveCount(4);
});

test("Live paired edits resolve spoken targets and reopen both refinements without pointing", async ({page}) => {
  await open(page);
  await page.locator(".ld-bottom .ld-live").click();
  await say(page, ["题目换成红色，产品图旋转一点。"]);
  const title = page.locator(".pe-object-chip-anchor[data-action=title] button");
  const angle = page.locator(".pe-object-chip-anchor[data-action=product] button");
  await expect(item(page,"title")).toHaveAttribute("data-color","#C92A2A");
  await expect(title).toHaveText("红色");
  await expect(angle).toContainText("5°");
  await title.click();
  const popup = page.locator(".pe-widget-body");
  await popup.getByRole("button",{name:/主标题颜色 #E18A8A/i}).click();
  await popup.getByRole("button",{name:"确认",exact:true}).click();
  await expect(item(page,"title")).toHaveAttribute("data-color",/^#e18a8a$/i);
  await angle.click();
  await expect(popup.getByRole("slider")).toHaveAttribute("aria-valuenow","5");
  await page.keyboard.press("Escape");
  await expect(title).toBeVisible();
  await expect(angle).toBeVisible();
  await page.locator(".ld-paper-host").click({position:{x:3,y:3}});
  await expect(angle).toHaveCount(0);
  await expect(title).toHaveCount(0);
});

test("model-only commands never apply on failure, clarify or legacy replies",async ({page})=>{
  await open(page);
  const title=item(page,"title");
  const initial=await title.getAttribute("data-color");
  const responses=[{route:"offline"},{route:"native",actions:[]},{route:"clarify",actions:[]},{route:"edit",actions:[{target:500,kind:"delete",value:""}]},null];
  let calls=0;
  await page.route("**/api/workbuddy-demo/interpret",route=>{
    const json=responses[calls++];
    return json ? route.fulfill({json}) : route.fulfill({status:503});
  });
  for (let i=0;i<responses.length;i++){
    const raw="主标题改成红色"+ "。".repeat(i);
    await type(page,raw);
    await expect.poll(()=>calls).toBe(i+1);
    await expect(field(page)).toHaveValue(raw);
    await expect(title).toHaveAttribute("data-color",initial!);
    await expect(page.locator(".pe-widget-pair,.ld-steps li")).toHaveCount(0);
  }
});

test("only the model can ask Live to continue an unfinished command", async ({page})=>{
  await open(page);
  const calls:string[]=[];
  await page.route("**/api/workbuddy-demo/interpret",route=>{
    const {text,targets}=route.request().postDataJSON();
    calls.push(text);
    const target=targets.findIndex((t:any)=>t.label==="主标题");
    return route.fulfill({json:calls.length===1?
      {route:"clarify",clarification:"想改成什么颜色？",incomplete:true,actions:[]}:
      {route:"edit",actions:[{target,kind:"color",value:"#B82D31"}]}});
  });
  await page.locator(".ld-live").click();
  await item(page,"title").hover();
  await say(page,["把这个改成"]);
  await expect(page.getByText("想改成什么颜色？",{exact:true})).toBeVisible();
  await expect(field(page)).toHaveValue("把这个改成");
  await say(page,["把这个改成","红色"]);
  await expect(item(page,"title")).toHaveAttribute("data-color","#B82D31");
  expect(calls).toEqual(["把这个改成","把这个改成红色"]);
});

test("video sheet starts on the selected canvas object and keeps slide and draft on close", async ({page}) => {
  await open(page);
  await go(page, 4);
  await item(page, "step-title2").click();
  await field(page).fill("稍后调整");
  await page.getByRole("button", {name: "播放与导出"}).click();
  const sheet = page.getByRole("dialog", {name: "生成讲解视频"});
  await expect(sheet.getByLabel("选择片段")).toHaveValue("3");
  await expect(sheet.getByLabel("高亮对象")).toHaveValue("step-title2");
  await sheet.getByLabel("导入旁白").setInputFiles("apps/web/public/assets/workbuddy/meeting-cue.wav");
  await expect(sheet.locator(".vx-file")).toContainText("meeting-cue.wav");
  await sheet.getByLabel("旁白语言").selectOption("en");
  await expect(sheet.locator(".vx-file")).not.toContainText("meeting-cue.wav");
  await sheet.getByLabel("旁白语言").selectOption("zh-CN");
  await expect(sheet.locator(".vx-file")).toContainText("meeting-cue.wav");
  await sheet.getByLabel("下一片段").click();
  await page.keyboard.press("Escape");
  await expect(sheet).not.toBeVisible();
  await expect(page.locator(".ld-page-nav")).toContainText("第 4 页 / 共 5 页");
  await expect(field(page)).toHaveValue("稍后调整");
});
