import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
test.use({ viewport: { width: 1440, height: 1024 } });
async function open(page: Page) {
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
const say = (p: Page, texts: string[], finals?: boolean[]) =>
  p.evaluate(({ texts, finals }) => (window as any).say(texts, finals), {
    texts,
    finals,
  });

test("five pages persist edits and coexist with poster; responsive frame and single composer", async ({
  page,
}) => {
  await open(page);
  await expect(
    page.getByRole("navigation", { name: "幻灯片页面" }).getByRole("button"),
  ).toHaveCount(5);
  await expect(
    page.getByRole("button", { name: "生成推广海报", exact: true }),
  ).toHaveCount(1);
  await type(page, "主标题改为折叠屏敞开用");
  await expect(item(page, "title")).toHaveAttribute(
    "data-value",
    "折叠屏敞开用",
  );
  await go(page, 2);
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
    for (const chat of [true, false]) {
      await page
        .getByRole("button", {
          name: chat ? "展开对话" : "收起对话",
          exact: true,
        })
        .click();
      const b = await field(page).boundingBox();
      expect(b!.y + b!.height).toBeLessThan(1024);
      const paper = await page.locator(".ld-paper-host").boundingBox();
      expect(paper!.x).toBeGreaterThanOrEqual(0);
      expect(paper!.x + paper!.width).toBeLessThanOrEqual(width);
      expect(paper!.height).toBeGreaterThan(50);
      await expect(field(page)).toHaveCount(1);
    }
  }
  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.screenshot({
    path: "artifacts/workbuddy-demo/poster/live-deck-cover.png",
  });
  await page.getByRole("button", { name: "生成推广海报", exact: true }).click();
  await expect(page.getByRole("region", { name: "海报编辑" })).toBeVisible();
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
    .getByRole("button", { name: "撤销第2页第2行卖点", exact: true })
    .click();
  await expect(item(page, "caption2")).toHaveAttribute(
    "data-value",
    "多方式表达",
  );
  await page
    .getByRole("button", { name: "重做第2页第2行卖点", exact: true })
    .click();
  await expect(item(page, "caption2")).toHaveAttribute(
    "data-value",
    "折叠随行",
  );
  await page.screenshot({
    path: "artifacts/workbuddy-demo/poster/live-deck-features.png",
  });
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
  await expect(page.getByRole("dialog", { name: "截取产品图" })).toBeVisible();
  await page.getByRole("button", { name: "取消截图", exact: true }).click();
  await expect(item(page, "product").locator("img")).toHaveAttribute("src", /live-deck-work-scene/);
  await page.getByRole("switch", { name: "关闭 Live" }).click();
  await type(page, "这个图错了，我截图给你");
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
  await expect(
    page.getByRole("button", { name: "第 3 页 · 场景大图", exact: true }),
  ).toBeVisible();
  await say(page, ["这个图错了，我截图给你"]);
  await page.waitForTimeout(1000);
  await expect(page.getByRole("dialog", { name: "截取产品图" })).toHaveCount(0);
  await page.keyboard.down("Space");
  expect(await page.evaluate(() => (window as any).voiceStarts)).toBe(1);
  await item(page, "title").hover();
  await page.keyboard.up("Space");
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
  await page.getByRole("button", { name: "生成推广海报", exact: true }).click();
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

test("last page and history navigation, clear keeps both clean task entries", async ({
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
  ).toHaveCount(1);
});

test("sketch layout requires adoption, respects page versions and has recoverable failures", async ({
  page,
}) => {
  await open(page);
  await type(page, "重新做一下布局，我来画一下");
  const canvas = page.getByRole("img", { name: "布局画板" });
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
    .locator(".pe-widget-body")
    .getByRole("button", { name: "确认", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "测试服务失败" }),
  ).toBeVisible();
  await expect(page.locator(".ld-steps")).toHaveCount(0);
  await page.route("**/slide-layout", (r) =>
    r.fulfill({
      json: { boxes: { title: { x: 70, y: 100, width: 700, height: 190 } } },
    }),
  );
  await page
    .locator(".pe-widget-body")
    .getByRole("button", { name: "确认", exact: true })
    .click();
  await expect(page.locator(".pe-widget-body")).toHaveCount(0);
  await expect(page.locator(".ld-steps")).toContainText("新布局");
  await expect(item(page, "title")).toHaveCSS("left", /.+px/);
  await page
    .getByRole("button", { name: "撤销第1页主标题", exact: true })
    .click();
  await expect(item(page, "title")).toHaveAttribute("style", /left: 5%/);
});

test("color popup remains below its chip and inside viewport on resize and chat toggle", async ({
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
          return Math.abs(body!.y - chip!.y - chip!.height - 8);
        })
        .toBeLessThanOrEqual(1);
      const popup = await page.locator(".pe-widget-pair").boundingBox();
      expect(popup!.x).toBeGreaterThanOrEqual(0);
      expect(popup!.x + popup!.width).toBeLessThanOrEqual(width);
      expect(popup!.y + popup!.height).toBeLessThanOrEqual(1024);
      await expect(
        page
          .locator(".pe-widget-body")
          .getByRole("button", { name: "确认", exact: true }),
      ).toBeInViewport();
    }
  }
  await page.screenshot({
    path: "artifacts/workbuddy-demo/poster/live-deck-color-800.png",
  });
});

test("real product PDF is adopted through the local Gemini service", async ({
  page,
}) => {
  test.skip(
    process.env.LIVE_DECK_REAL_FILE !== "1",
    "Explicit opt-in for a real local Gemini request",
  );
  test.setTimeout(120000);
  await open(page);
  await go(page, 2);
  await type(page, "三个卖点参考本地文件更新，每条8个字以内");
  await page
    .locator(".pe-widget-body input[type=file]")
    .setInputFiles(
      "/Users/hmi/Documents/mobile input agent/sample/华为MateBook-Fold非凡大师-产品介绍-2026-11-02.pdf",
    );
  await page
    .locator(".pe-widget-body")
    .getByRole("button", { name: "确认", exact: true })
    .click();
  await expect(page.locator(".ld-steps li")).toHaveCount(3, {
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
  await expect(page.locator(".ld-steps li")).toHaveCount(3);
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
  const all=s.drafts.flatMap((d:any)=>d.requests.flatMap((r:any)=>r.artifacts??[]));return {deck:all.find((a:any)=>a.liveDeck).liveDeck,poster:JSON.stringify(all.find((a:any)=>a.poster)?.poster??'')};
 });
 expect(migrated.deck.templateVersion).toBe(2);expect(migrated.deck.templateBackup.pages[0].objects).toHaveLength(4);
 expect(migrated.poster).toBe(originalPoster);
 await page.getByRole('button',{name:'撤销第1页主标题',exact:true}).click();
 await expect(item(page,'title')).not.toHaveAttribute('data-value','我的产品标题');
 await page.getByRole('button',{name:'重做第1页主标题',exact:true}).click();
 await expect(item(page,'title')).toHaveAttribute('data-value','我的产品标题');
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
 await expect(page.locator('.ld-steps li')).toHaveCount(2);
 await expect(page.locator('.pe-widget-body')).toHaveCount(0);
 expect((await snapshot()).filter(n=>n.role==='title').every(n=>n.font==='SimSun' && n.color==='#C92A2A')).toBeTruthy();
 // Earlier chip retains the historical family; widget reads the currently applied family.
 await page.locator('.ld-steps li').first().getByRole('button',{name:/微软雅黑/}).click();
 await expect(page.locator('.pe-widget-body').getByRole('button',{name:'宋体',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.locator('.pe-widget-body').getByRole('button',{name:'确认',exact:true}).click();
 await expect(page.locator('.ld-steps li')).toHaveCount(2);
 await page.reload();
 await expect(item(page,'title')).toHaveAttribute('data-font-family','SimSun');
 await page.getByRole('button',{name:'撤销所有页主标题修改',exact:true}).click();
 expect(await snapshot()).toEqual(changed);
 await page.getByRole('button',{name:'撤销所有页主标题修改',exact:true}).click();
 expect(await snapshot()).toEqual(original);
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
 await expect(page.locator('.ld-header')).toContainText('3 / 5');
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
  await expect(headerButtons).toHaveCount(1);
  await expect(headerButtons).toHaveAccessibleName("展开对话");
  const command = "第五页加上我的手写流程。";
  await say(page, [command], [false]);
  await expect(page.locator(".ld-header")).toContainText("1 / 5");
  await expect(scanner).toHaveCount(0);
  await say(page, [command]);
  await expect(scanner).toHaveAttribute("data-phase","preview");
  await expect(page.locator(".ld-header")).toContainText("5 / 5");
  await expect(headerButtons).toHaveCount(1);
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
  await button("确认材料").click();
  await expect(scanner).toHaveCount(0);
  const diagram = item(page,"flow").locator("[data-flow-diagram]");
  await expect(diagram.locator("[data-flow-label]")).toHaveText(nodes);
  await expect(item(page,"flow").locator("img")).toHaveCount(0);
  await expect(item(page,"title")).toHaveText("业务流程图");
  const titleBox = (await item(page,"title").boundingBox())!;
  expect((await diagram.boundingBox())!.y).toBeGreaterThan(titleBox.y + titleBox.height);
  await expect(button("第 5 页 业务流程图")).toBeVisible();
  await expect(headerButtons).toHaveCount(1);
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
  await expect(scanner).toHaveAttribute("data-phase","preview");
  await page.keyboard.press("Escape");
  await expect.poll(cameras).toBe(0);
  await expect(diagram).toHaveAccessibleName(nodes.join(" → "));
  await page.reload();
  await expect(diagram).toHaveAccessibleName(nodes.join(" → "));
  await type(page, "新增一个空白页");
  await expect(page.locator(".ld-header")).toContainText("6 / 6");
  await type(page, "我这边加一个手绘流程");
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
