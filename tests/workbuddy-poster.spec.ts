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
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T12:01:00Z"));
}
async function generate(page: Page, initial = prompt) {
  await page.route("**/poster-background", (r) =>
    r.fulfill({
      json: {
        mime: "image/jpeg",
        data: readFileSync(
          "apps/web/public/assets/xiaoyi-work/poster/clean-paper.jpg",
        ).toString("base64"),
      },
    }),
  );
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "小艺Work 任务输入", exact: true })
    .fill(initial);
  await page.getByRole("button", { name: "发送请求", exact: true }).click();
  await expect(page.getByRole("region", { name: "海报编辑" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^(展开|收起)对话$/ }),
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
  await page.clock.runFor(60);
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
  await expect(page.locator(".pe-history")).toHaveCount(0);
  await expect(page.locator('[data-step-target="title"]')).toContainText("展开，是大屏工作台");
  await page.getByRole("button", { name: /^(展开|收起)对话$/ }).click();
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
  await expect(page.locator(".pe-dock input")).toHaveValue("这里改一下");
  await expect(capture(page)).toHaveCount(0);
  await page.evaluate(() => (window as any).say(["换掉这个"], [true]));
  await capture(page).hover();
  await page.route("**/system-capture", (r) =>
    r.fulfill({ json: { cancelled: true } }),
  );
  await expect(capture(page)).toHaveAttribute("aria-expanded","true");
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
  await expect(capture(page)).toHaveAttribute("aria-expanded", "true");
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
    page.getByRole("button", { name: /^(展开|收起)对话$/ }),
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
  await page.clock.runFor(60);
  await expect(page.locator(".pe-frost")).toBeVisible();
  await type(page, "把标题改成『让想法，在此展开』。");
  await page.clock.runFor(60);
  const toggle = page.getByRole("button", { name: /^(展开|收起)对话$/ });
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
  await page.route("**/poster/poster-without-badges.png", (r) =>
    r.fulfill({ status: 503, body: "temporary" }),
  );
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "小艺Work 任务输入", exact: true })
    .fill(prompt);
  await page.getByRole("button", { name: "发送请求", exact: true }).click();
  await expect(page.getByText("海报素材未能加载，请重试。")).toBeVisible();
  await page.unroute("**/poster/poster-without-badges.png");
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

async function aim(page: Page, id: string) {
  const r = (await page.locator('[data-target="' + id + '"]').boundingBox())!;
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  await page.mouse.move(x - 12, y - 5);
  await page.mouse.move(x, y);
  await expect(page.locator(".pe-dock")).toHaveAttribute(
    "data-mode",
    "compact",
  );
  await page.waitForTimeout(270);
}
test("the same field, selection and voice session travel to the pointer and back", async ({
  page,
}) => {
  await recognition(page);
  await generate(page);
  const field = page.getByRole("textbox", { name: "海报修改要求" }),
    dock = page.locator(".pe-dock");
  await field.fill("把这行改成『折叠随行』");
  await field.evaluate((e) => {
    (window as any).sameField = e;
    (e as HTMLInputElement).setSelectionRange(2, 5);
  });
  await aim(page, "caption2");
  expect(
    await field.evaluate((e) => [
      e === (window as any).sameField,
      (e as HTMLInputElement).selectionStart,
      (e as HTMLInputElement).selectionEnd,
    ]),
  ).toEqual([true, 2, 5]);
  await page.keyboard.press("Escape");
  await expect(dock).toHaveAttribute("data-mode", "bottom");
  await field.fill("");
  await page.getByRole("button", { name: "点击说" }).click();
  await page.evaluate(() => {
    (window as any).session = (window as any).posterVoice;
  });
  await aim(page, "caption2");
  await page.evaluate(() => (window as any).say(["把这行改成"], [false]));
  await expect(field).toHaveValue("把这行改成");
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute(
    "data-value",
    "折起即平板",
  );
  const r = (await dock.boundingBox())!;
  await page.mouse.move(r.x + r.width - 22, r.y + r.height / 2, { steps: 10 });
  expect(await dock.boundingBox()).toEqual(r);
  await page.mouse.move(10, 10);
  await expect(dock).toHaveAttribute("data-mode", "bottom");
  await page.evaluate(() => {
    const w = window as any;
    if (w.session !== w.posterVoice) throw Error("recognition restarted");
    w.say(["把这行改成『折叠随行』"], [true]);
    w.say(["把这行改成『折叠随行』"], [true]);
  });
  await page.getByRole("button", { name: "停止", exact: true }).click();
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute(
    "data-value",
    "折叠随行",
  );
  await page.getByRole("button", { name: /^(展开|收起)对话$/ }).click();
  await expect(
    page.locator(".pe-chat p").filter({ hasText: "把这行改成『折叠随行』" }),
  ).toHaveCount(1);
});

test("pointer bar is reachable for typing, IME and microphone near the canvas edges", async ({
  page,
}) => {
  await recognition(page);
  await generate(page);
  const dock = page.locator(".pe-dock"),
    field = dock.locator("input");
  await aim(page, "icon3");
  await page.getByRole("button",{name:"编辑指向的对象"}).click();
  await expect(dock).toHaveAttribute("data-mode", "expanded");
  await field.fill("换成羽毛");
  await expect(page.getByRole("button", { name: "回到底部输入" })).toHaveText("");
  await expect(page.locator(".pe-floating input")).toHaveValue("换成羽毛");
  await field.dispatchEvent("compositionstart");
  await field.dispatchEvent("keydown", { key: "Escape", isComposing: true });
  await field.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(dock).toHaveAttribute("data-mode", "expanded");
  await expect(page.locator('[data-feature="icon3"]')).toHaveAttribute(
    "data-value",
    "",
  );
  await field.dispatchEvent("compositionend");
  await field.press("Enter");
  await expect(page.locator('[data-feature="icon3"]')).toHaveAttribute(
    "data-value",
    "羽毛",
  );
  await field.press("Escape");
  await aim(page, "caption1");
  await page.getByRole("button",{name:"编辑指向的对象"}).click();
  await dock.getByRole("button", { name: "点击说" }).click();
  await expect(dock.getByRole("button", { name: "停止" })).toBeVisible();
  await dock.getByRole("button", { name: "停止" }).click();
  await page.keyboard.press("Tab");
  await expect(dock).toHaveAttribute("data-mode", "bottom");
  const r = (await page.locator(".pe-paper").boundingBox())!;
  for (const [x, y] of [
    [r.x + 8, r.y + 8],
    [r.x + r.width - 8, r.y + 8],
    [r.x + 8, r.y + r.height - 8],
    [r.x + r.width - 8, r.y + r.height - 8],
  ]) {
    await page.mouse.move(x, y, { steps: 4 });
    const b = (await dock.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(1440);
    expect(b.y + b.height).toBeLessThanOrEqual(960);
  }
});
test("six distinct editable objects persist and independently undo back to original pixels", async ({
  page,
}) => {
  await generate(page);
  const paint = page.locator(".pe-paint");
  const compareFrame = () => page.addStyleTag({
    content: ".pe-editor .pe-stage{grid-template-columns:minmax(0,1fr) 220px!important}.pe-paper{width:480px!important}.pe-hit{stroke:none!important}",
  });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(360);
  await compareFrame();
  const baseline = await paint.screenshot();
  const captions = ["看见更多", "折叠随行", "轻装出发"],
    icons = ["显示器", "电池", "羽毛"];
  for (const [i, n] of ["一", "二", "三"].entries()) {
    await type(page, "把第" + n + "行卖点改成『" + captions[i] + "』");
    await type(page, "把第" + n + "枚图标换成" + icons[i]);
  }
  await type(page, "把第三枚图标换成风筝");
  await page.getByRole("button", { name: "星形", exact: true }).click();
  await page.reload();
  const val = (id: string) => page.locator('[data-feature="' + id + '"]');
  const undo = async (id: string, redo = false) => {
    await page.locator('[data-target="' + id + '"]').focus();
    await page
      .locator(
        '[data-step-target="' +
          id +
          '"] button.pe-step-history[aria-label^="' +
          (redo ? "重做" : "撤销") +
          '"]',
      )
      .click();
  };
  for (let i = 0; i < 3; i++) {
    await expect(val("caption" + (i + 1))).toHaveAttribute(
      "data-value",
      captions[i],
    );
    await expect(val("icon" + (i + 1))).toHaveAttribute(
      "data-value",
      i === 2 ? "星形" : icons[i],
    );
  }
  await undo("caption2");
  await expect(val("icon2")).toHaveAttribute("data-value", "电池");
  await undo("caption2", true);
  await undo("icon3");
  await expect(val("icon3")).toHaveAttribute("data-value", "羽毛");
  for (const id of [
    "icon3",
    "caption1",
    "icon2",
    "caption3",
    "icon1",
    "caption2",
  ])
    await undo(id);
  await page.mouse.move(0, 0);
  await page.locator(".pe-field input").focus();
  await page.waitForTimeout(360);
  // Selection outlines are editor chrome. Compare the poster artwork itself.
  await compareFrame();
  expect((await paint.screenshot()).equals(baseline)).toBe(true);
});

test("semantic routing preserves title copy and coalesces colour refinements", async ({
  page,
}) => {
  await generate(page);
  await type(page, "标题写成『红色』");
  await expect(title(page)).toHaveAttribute("data-title", "红色");
  await type(page, "标题颜色用#C92A2A");
  const text = title(page).locator("text").first();
  await expect(text).toHaveAttribute("fill", "#C92A2A");
  const latest = page.locator('[data-step-target="title"]').last();
  await expect(latest).toContainText("红色");
  await type(page, "调整标题颜色");
  const picker=page.getByRole("dialog",{name:"标题 · 颜色"});
  await expect(picker).toBeVisible();
  const second=await picker.locator(".ic-agent-color-presets button").nth(1).getAttribute("aria-label");
  await type(page,"用第二个"); await expect(text).toHaveAttribute("fill",second!.slice(-7));
  await type(page,"撤销标题"); await expect(text).toHaveAttribute("fill","#C92A2A");
  await type(page,"再深一点"); await expect(text).not.toHaveAttribute("fill","#C92A2A");
  await expect(title(page)).toHaveAttribute("data-title", "红色");
});
test("subtitle size applies then opens, font and clarification use the correct object", async ({
  page,
}) => {
  await generate(page);
  await type(page, "把这个改大一点");
  const choices = page.getByRole("group", { name: "选择修改对象" });
  await expect(choices).toBeVisible();
  await choices.getByRole("button", { name: "副标题", exact: true }).click();
  const row = page.locator('[data-step-target="subtitle"]').last();
  await expect(row).toContainText("29 px");
  await type(page, "副标题小一点");
  await expect(row).toContainText("26 px");
  await row.locator(".ic-sentence-token").click();
  await page.locator(".pe-step-value").fill("25");
  await page.locator(".input-controls-popover .ic-footer-confirm").click();
  await expect(row).toContainText("25 px");
  await type(page, "撤销");
  await expect(page.locator("[data-subtitle] text")).toHaveAttribute("font-size","26");
  await type(page, "副标题用24像素");
  await type(page, "副标题换个字体");
  await page.getByRole("button", { name: "宋体", exact: true }).click();
  await page.locator(".pe-refinement .ic-footer-confirm").click();
  await expect(page.locator("[data-subtitle] text")).toHaveCSS(
    "font-family",
    /SimSun/,
  );
  await page.reload();
  await expect(page.locator("[data-subtitle] text")).toHaveAttribute(
    "font-size",
    "24",
  );
  await type(page, "天空更蓝一点");
  await expect(page.locator(".pe-dock-pop")).toContainText("没有天空");
  await choices.getByRole("button", { name: "背景", exact: true }).click();
  const backgroundStep = page.locator('[data-step-target="background"]').last();
  await expect(backgroundStep).toContainText("背景颜色");
  await backgroundStep.locator(".ic-sentence-token").click();
  await expect(page.locator(".input-controls-popover .ic-agent-color-presets")).toBeVisible();
});
test("palette touches design elements only and undo preserves subsequent title colour", async ({
  page,
}) => {
  await generate(page);
  await page.addStyleTag({content:".pe-editor .pe-stage{grid-template-columns:minmax(0,1fr) 220px!important}.pe-paper{width:480px!important}"});
  const reference = await product(page).screenshot();
  async function sample(x: number, y: number, w: number, h: number) {
    const bounds = (await page.locator(".pe-paint").boundingBox())!;
    return page.screenshot({
      clip: {
        x: Math.ceil(bounds.x + (x * bounds.width) / 720),
        y: Math.ceil(bounds.y + (y * bounds.height) / 960),
        width: Math.floor((w * bounds.width) / 720),
        height: Math.floor((h * bounds.height) / 960),
      },
    });
  }
  const screen = await sample(320, 505, 150, 110),
    stand = await sample(605, 602, 26, 38);
  const bg = await sample(460, 360, 160, 35);
  await type(page, "整张海报换一套温暖的配色");
  await page.getByRole("button", { name: "温暖自然", exact: true }).click();
  await page.locator(".pe-refinement .ic-footer-confirm").click();
  if(await page.locator(".pe-refinement").count()) await page.locator(".pe-refinement").getByRole("button",{name:/关闭/}).first().click();
  await page.mouse.move(0, 0);
  await expect(
    page.locator(".pe-paint > image[data-generated-paper]"),
  ).toBeVisible();
  // At fractional SVG scales Chrome can round a channel differently when compositing the opaque subject.
  // Compare decoded pixels, with at most one quantization level per channel.
  async function maxChannelDelta(before: Buffer, after: Buffer) {
    return page.evaluate(async ([a,b]) => {
      async function decode(png: string) {
        const img = new Image();
        img.src = "data:image/png;base64," + png;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width=img.width;
        canvas.height=img.height;
        const ctx=canvas.getContext("2d")!;
        ctx.drawImage(img,0,0);
        return ctx.getImageData(0,0,img.width,img.height).data;
      }
      const [x,y]=await Promise.all([decode(a),decode(b)]);
      if (x.length !== y.length) throw Error("Product crop dimensions changed");
      return x.reduce((max,v,i)=>Math.max(max,Math.abs(v-y[i])),0);
    },[before.toString("base64"),after.toString("base64")]);
  }
  expect(await maxChannelDelta(screen,await sample(320, 505, 150, 110))).toBeLessThanOrEqual(1);
  expect(await maxChannelDelta(stand,await sample(605, 602, 26, 38))).toBeLessThanOrEqual(1);
  expect((await sample(460, 360, 160, 35)).equals(bg)).toBe(false);
  await type(page, "标题改成蓝色");
  await type(page, "撤销整套配色");
  await expect(title(page).locator("rect[mask]")).toHaveAttribute(
    "fill",
    "#356FE4",
  );
  const glyph = page.locator('[data-feature-badge="icon3"] [data-feature-glyph]');
  await expect(glyph).toHaveAttribute("stroke", "#FFF8EF");
  if(await page.locator(".pe-refinement").count()) await page.locator(".pe-refinement").getByRole("button",{name:/关闭/}).first().click();
  await page.mouse.move(0, 0);
  expect(await maxChannelDelta(reference, await product(page).screenshot())).toBeLessThanOrEqual(1);
});
test("dictation and typed clarification share the same colour operation", async ({
  page,
}) => {
  await recognition(page);
  await generate(page);
  await page.getByRole("button", { name: "点击说" }).click();
  await aim(page, "icon3");
  await page.evaluate(() => (window as any).say(["把这个换成蓝色"], [false]));
  const glyph = page.locator('[data-feature-badge="icon3"] [data-feature-glyph]');
  await expect(glyph).toHaveAttribute("stroke", "#FFF8EF");
  await page.evaluate(() => (window as any).say(["把这个换成蓝色"], [true]));
  await expect(glyph).toHaveAttribute("stroke", "#356FE4");
  await page.evaluate(() =>
    (window as any).say(["把这个换成蓝色", "副标题小一点"], [true, true]),
  );
  await expect(page.locator('[data-step-target="subtitle"]').last()).toContainText("23 px");
});

test("external input previews in place and only resolves after explicit send", async ({
  page,
}) => {
  await generate(page);
  await holdEditClock(page);
  const field = page.getByRole("textbox", { name: "海报修改要求" }),
    ink = title(page).locator("rect[mask]");
  await product(page).hover();
  await field.fill("标题改为");
  await page.clock.runFor(3400);
  await expect(page.locator(".pe-resolution-slot")).toHaveCount(0);
  await expect(page.locator('[data-target="title"]')).toHaveClass(/hot/);
  await expect(page.locator('[data-target="product"]')).not.toHaveClass(/hot/);
  await field.fill("标题改为红色");
  await page.clock.runFor(2700);
  await field.fill("标题改为红色……改成蓝色");
  await page.clock.runFor(3500);
  await expect(ink).toHaveCount(0);
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(0);
  await field.press("Enter");
  await expect(page.locator(".pe-object-contour")).toBeVisible();
  await expect(page.locator(".pe-fly")).toHaveCount(0);
  await page.clock.runFor(100);
  await expect(
    page.locator('[data-owner="title"] .ic-sentence-token').filter({ hasText: "蓝色" }),
  ).toBeVisible();
  await expect(ink).toHaveCount(0);
  await page.clock.runFor(90);
  await expect(ink).toHaveAttribute("fill", "#356FE4");
  await page.clock.runFor(270);
  await expect(page.locator('[data-step-target="title"]')).toContainText("蓝色");
  await expect(field).toHaveValue("");
  await field.press("Enter");await page.clock.runFor(3500);
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(1);
  await type(page, "撤销标题");
  await expect(ink).toHaveCount(0);
  await page.getByRole("button", { name: /^(展开|收起)对话$/ }).click();
  await expect(
    page.locator(".pe-chat p").filter({ hasText: /^标题改为红色……改成蓝色$/ }),
  ).toHaveCount(1);
});

test("IME selection cannot submit; explicit Enter sends once", async ({
  page,
}) => {
  await generate(page);
  await holdEditClock(page);
  const field = page.getByRole("textbox", { name: "海报修改要求" });
  await field.dispatchEvent("compositionstart");
  await field.fill("标题改为红色");
  await field.press("Enter");
  await page.clock.runFor(3500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await field.dispatchEvent("compositionend");
  await field.press("Enter");
  await page.clock.runFor(500);
  await expect(page.locator('[data-step-target="title"]')).toContainText("红色");
  await page.clock.runFor(3500);
  await page.getByRole("button", { name: /^(展开|收起)对话$/ }).click();
  await expect(
    page.locator(".pe-chat p").filter({ hasText: "标题改为红色" }),
  ).toHaveCount(1);
});

test("speech corrections before colour lands, continued listening, copy and unspecified colour", async ({
  page,
}) => {
  await recognition(page);
  await generate(page);
  await holdEditClock(page);
  await page.getByRole("button", { name: "点击说" }).click();
  const say = (words: string[], final: boolean[]) =>
    page.evaluate(([w, f]) => (window as any).say(w, f), [words, final]);
  await say(["标题改为"], [false]);
  await expect(title(page).locator("rect[mask]")).toHaveCount(0);
  await say(["标题改为红色"], [true]);
  await page.clock.runFor(60);
  await say(["标题改为红色", "不对，改为蓝色"], [true, false]);
  await page.clock.runFor(600);
  await expect(title(page).locator("rect[mask]")).toHaveCount(0);
  await say(["标题改为红色", "不对，改为蓝色"], [true, true]);
  await page.clock.runFor(480);
  await expect(title(page).locator("rect[mask]")).toHaveAttribute(
    "fill",
    "#356FE4",
  );
  await expect(page.locator('[data-step-target="title"]').last()).toContainText("蓝色");
  await expect(
    page.getByRole("button", { name: "停止", exact: true }),
  ).toBeVisible();
  await say(
    ["标题改为红色", "不对，改为蓝色", "副标题小一点"],
    [true, true, true],
  );
  await expect(page.locator('[data-step-target="subtitle"]').last()).toContainText("23 px");
  await page.getByRole("button", { name: "停止", exact: true }).click();
  await type(page, "给标题换个颜色");
  await page.clock.runFor(500);
  await expect(title(page).locator("rect[mask]")).toHaveAttribute(
    "fill",
    "#356FE4",
  );
  await expect(page.getByRole("dialog", { name: "标题 · 颜色" })).toBeVisible();
  await type(page, "标题写成『红色』");
  await page.clock.runFor(2050);
  await expect(title(page)).toHaveAttribute("data-title", "红色");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a reflowed title keeps the picker alongside its contour at desktop and narrow widths", async ({
  page,
}) => {
  await generate(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const target = page.locator('[data-target="title"]'),
    initial = await target.getAttribute("d");
  await type(page, "标题写成『展开，今天一起创造』");
  await expect(title(page)).toHaveAttribute("data-title", "展开，今天一起创造");
  await expect(target).not.toHaveAttribute("d", initial!);
  await type(page, "标题改为红色");
  await type(page,"调整标题颜色");
  const picker = page.getByRole("dialog", { name: "标题 · 颜色" });
  await expect(picker).toBeVisible();
  await page.setViewportSize({ width: 800, height: 768 });
  await page.getByRole("button", { name: /^(展开|收起)对话$/ }).click();
  await expect
    .poll(async () => {
      const a = (await target.boundingBox())!,
        b = (await picker.boundingBox())!;
      return (
        b.x >= 0 &&
        b.x + b.width <= 800 &&
        (b.x >= a.x + a.width - 1 || b.y >= a.y + a.height - 1)
      );
    })
    .toBeTruthy();
});

test("wrong product utterance resolves the hero and offers the anchored screenshot picker", async ({
  page,
}) => {
  await recognition(page);
  await generate(page);
  await type(page, "标题改为红色");
  await expect(page.locator('[data-step-target="title"]').last()).toContainText("红色");
  await page.getByRole("button", { name: "开启 Live", exact: true }).click();
  const say = (parts: string[], done: boolean[]) =>
    page.evaluate(([w, f]) => (window as any).say(w, f), [parts, done]);
  await say(["大图放错产品了"], [false]);
  await expect(page.getByRole("dialog", { name: "截取产品图" })).toHaveCount(0);
  let requests = 0;
  await page.route("**/system-capture", (r) => {
    requests++;
    return r.fulfill({ json: { cancelled: true } });
  });
  await say(["大图放错产品了，我截图给你"], [true]);
  const picker = page.getByRole("dialog", { name: "截取产品图" });
  await expect(picker).toBeVisible();
  await expect(page.locator(".pe-product-panel")).toHaveAttribute(
    "data-owner",
    "product",
  );
  await expect(page.locator(".pe-dock .pe-capture")).toHaveCount(0);
  await expect(
    page
      .locator(".pe-product-panel")
      .getByRole("button", { name: "浏览器截图" }),
  ).toBeVisible();
  await expect(page.locator(".pe-paint svg .pe-object-contour")).toHaveCount(1);
  expect(requests).toBe(0);
  await picker.getByRole("button", { name: "系统截图" }).click();
  await expect(picker).toHaveCount(0);
  expect(requests).toBe(1);
  await expect(product(page)).toHaveJSProperty("tagName", "polygon");
  await expect(title(page).locator("rect[mask]")).toHaveAttribute(
    "fill",
    "#C92A2A",
  );
});
test("select an unnamed left icon by voice, then edit a different caption by position", async ({
  page,
}) => {
  await recognition(page);
  await generate(page);
  await type(page, "标题改为红色");
  await expect(page.locator('[data-step-target="title"]').last()).toContainText("红色");
  await page.getByRole("button", { name: "点击说", exact: true }).click();
  const lines: string[] = [];
  async function speak(text: string) {
    lines.push(text);
    await page.evaluate(
      (w) =>
        (window as any).say(
          w,
          w.map(() => true),
        ),
      lines,
    );
  }
  await speak("左边的icon换成羽毛");
  const group = page.getByRole("group", { name: "选择修改对象" });
  await expect(group.getByRole("button", { name: "第二枚图标" })).toBeVisible();
  await speak("第二个");
  await expect(page.locator('[data-feature="icon2"]')).toHaveAttribute(
    "data-value",
    "羽毛",
  );
  await speak("左边下面的卖点改成『轻装出发』");
  await expect(page.locator('[data-feature="caption3"]')).toHaveAttribute(
    "data-value",
    "轻装出发",
  );
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute(
    "data-value",
    "折起即平板",
  );
  await speak("hero image放错了，我截图给你");
  await expect(page.getByRole("dialog", { name: "截取产品图" })).toBeVisible();
});

test("background resolves before applying and its chip anchors the picker across layouts", async ({
  page,
}) => {
  await generate(page);
  const field = page.getByRole("textbox", { name: "海报修改要求" }),
    paper = page.locator(".pe-paint");
  await field.fill("把海报背景");
  await expect(paper).toHaveAttribute("data-preview-target", "background");
  await expect(paper.locator(".pe-object-contour")).toBeVisible();
  await expect(paper.locator("image[data-generated-paper]")).toHaveCount(0);
  await field.fill("背景，不对，主标题改成红色");
  await expect(paper).toHaveAttribute("data-preview-target", "title");
  await type(page, "把海报背景改成浅蓝色");
  const rows=page.locator('[data-step-target="background"]');
  await expect(rows.first()).toBeVisible();
  await expect(title(page).locator("rect[mask]")).toHaveCount(0);
  for(const width of [1440,1024,800]){
    await page.setViewportSize({width,height:800});await rows.first().locator(".ic-sentence-token").click();
    const panel=page.locator(".input-controls-popover");
    await expect(panel.getByRole("textbox",{name:/HEX/})).toHaveValue("#A5D8FF");
    await expect(panel).toBeInViewport();await panel.getByRole("button",{name:"关闭辅助输入"}).click();
  }
  await type(page,"背景再深一点");await expect(rows).toHaveCount(2);
  await type(page, "撤销背景改色");
  await expect(
    paper.locator("image[data-generated-paper]").first(),
  ).toBeVisible();
  await type(page, "撤销背景改色");
  await expect(paper.locator("image[data-generated-paper]")).toHaveCount(0);
});

test("full-size dock restores the same focused input while dictation continues", async ({
  page,
}) => {
  await recognition(page);
  await generate(page);
  const dockBounds = await page.locator(".pe-dock").boundingBox();
  await page.getByRole("button", { name: "点击说" }).click();
  await page.evaluate(() => (window as any).say(["我想把"], [false]));
  const field = page.getByRole("textbox", { name: "海报修改要求" });
  await expect(field).toHaveValue("我想把");
  const paper = (await page.locator(".pe-paper").boundingBox())!;
  await page.mouse.move(paper.x + 35, paper.y + 40, { steps: 12 });
  await page.mouse.move(paper.x + 75, paper.y + 80, { steps: 8 });
  const restore = page.getByRole("button", {
    name: "回到底部输入",
    exact: true,
  });
  await expect(restore).toBeVisible();
  expect(await page.locator(".pe-parked-bar").boundingBox()).toEqual(dockBounds);
  await expect(page.locator(".pe-parked-bar .pe-mic")).toHaveAttribute("aria-pressed","true");
  await expect(restore).toHaveText("");
  await expect(page.locator(".pe-floating input")).toHaveValue("我想把");
  await expect(page.getByRole("button",{name:"编辑指向的对象"})).toBeVisible();
  await restore.click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("我想把");
  await expect(page.locator(".pe-dock")).toHaveAttribute("data-mode", "bottom");
  await expect(
    page.getByRole("button", { name: "停止", exact: true }),
  ).toBeVisible();
});

test("the next pointed edit follows the new object after finishing dictation", async ({ page }) => {
  await recognition(page);
  await generate(page);
  await aim(page, "caption2");
  const floating = page.locator(".pe-floating");
  await floating.getByRole("button",{name:"编辑指向的对象"}).click();
  await floating.getByRole("button", { name: "点击说" }).click();
  await expect(floating).toHaveAttribute("data-mode", "expanded");
  await page.evaluate(() => (window as any).say(["把这行改成『折叠随行』"], [true]));
  await floating.getByRole("button", { name: "停止" }).click();
  const caption = page.locator('[data-feature="caption2"]');
  await expect(caption).toHaveAttribute("data-value", "折叠随行");
  await page.mouse.move(10, 10);
  await aim(page, "icon3");
  const field = floating.getByRole("textbox");
  await floating.getByRole("button",{name:"编辑指向的对象"}).click();
  await field.fill("换成羽毛");
  await expect(page.getByRole("button", { name: "回到底部输入" })).toHaveText("");
  await field.press("Enter");
  await expect(page.locator('[data-feature="icon3"]')).toHaveAttribute("data-value", "羽毛");
  await expect(caption).toHaveAttribute("data-value", "折叠随行");
});

test("all seven printed regions edit independently; badge fill and stroke persist", async ({
  page,
}) => {
  await generate(page);
  for (const [id, name, value] of [
    ["launch", "NEW", "首发"],
    ["brand", "产品名", "MateBook Fold"],
    ["tag1", "第一个标签", "首发新品"],
    ["tag2", "第二个标签", "移动办公"],
    ["tag3", "第三个标签", "轻量协作"],
    ["footer", "页脚", "预约体验"],
    ["mark", "角标", "概念稿"],
  ]) {
    await type(page, name + "改成『" + value + "』");
    await expect(page.locator('[data-printed="' + id + '"]')).toHaveAttribute(
      "data-value",
      value,
    );
  }
  await type(page, "第二个标签的底色换成蓝色");
  const tag = page.locator('[data-printed="tag2"]');
  await expect(tag.locator('rect[fill="#356FE4"]')).toHaveCount(1);
  await type(page, "第二个标签描边用红色");
  await expect(tag.locator('rect[stroke="#C92A2A"]')).toHaveCount(1);
  await type(page, "撤销页脚");
  await expect(page.locator('[data-printed="footer"]')).toHaveAttribute(
    "data-value",
    "点击主页了解更多",
  );
  await page.reload();
  await expect(tag).toHaveAttribute("data-value", "移动办公");
  await expect(tag.locator('rect[stroke="#C92A2A"]')).toHaveCount(1);
});

test("leaving the paper on any edge immediately docks the same input", async ({
  page,
}) => {
  await generate(page);
  const dock = page.locator(".pe-dock"),
    box = (await page.locator(".pe-paper").boundingBox())!;
  for (const [x, y] of [
    [box.x - 3, box.y + 100],
    [box.x + box.width + 3, box.y + 100],
    [box.x + 35, box.y - 3],
    [box.x + 35, box.y + box.height + 3],
  ]) {
    await page.mouse.move(box.x + 60, box.y + 90);
    await page.mouse.move(box.x + 85, box.y + 105);
    await expect(dock).toHaveAttribute("data-mode", "compact");
    await page.mouse.move(x, y);
    expect(await dock.getAttribute("data-mode")).toBe("bottom");
  }
});

test("background request can be stopped, retried and superseded without rolling back other edits", async ({
  page,
}) => {
  await generate(page);
  const queued: import("@playwright/test").Route[] = [];
  await page.route("**/poster-background", (r) => {
    queued.push(r);
  });
  await type(page, "把海报背景改成浅蓝色");
  await expect.poll(() => queued.length).toBe(1);
  await type(page, "页脚改成『预约体验』");
  const paper = page.locator(".pe-paint > image[data-generated-paper]");
  await page.getByRole("button", { name: "停止", exact: true }).click();
  await expect(paper).toHaveCount(0);
  const success = {
    json: {
      mime: "image/jpeg",
      data: readFileSync(
        "apps/web/public/assets/xiaoyi-work/poster/clean-paper.jpg",
      ).toString("base64"),
    },
  };
  await queued[0].fulfill(success).catch(() => {});
  await type(page, "背景换成曜石黑");
  await expect.poll(() => queued.length).toBe(2);
  await queued[1].fulfill({ status: 503, json: { error: "服务忙，请重试" } });
  await page.getByRole("button", { name: "重试", exact: true }).click();
  await expect.poll(() => queued.length).toBe(3);
  await type(page, "背景改成绿色");
  await expect.poll(() => queued.length).toBe(4);
  await queued[3].fulfill(success);
  await expect(paper).toBeVisible();
  await queued[2].fulfill(success).catch(() => {});
  await page.reload();
  await expect(paper).toBeVisible();
  await expect(page.locator('[data-printed="footer"]')).toHaveAttribute(
    "data-value",
    "预约体验",
  );
  await type(page, "撤销背景改色");
  await expect(paper).toHaveCount(0);
  await type(page, "重做背景改色");
  await expect(paper).toBeVisible();
  expect(queued.length).toBe(4);
});

test("the two sidebar toggles are independent, and a picker drag generates only on confirmation", async ({
  page,
}) => {
  await generate(page);
  await page.getByRole("button", { name: "展开对话", exact: true }).click();
  await page.getByRole("button", { name: "收起侧栏", exact: true }).click();
  await expect(page.locator(".pe-chat")).toBeVisible();
  await page.getByRole("button", { name: "展开侧栏", exact: true }).click();
  await page.getByRole("button", { name: "收起对话", exact: true }).click();
  let calls = 0;
  await page.route("**/poster-background", (route) => {
    calls++;
    return route.fulfill({ status: 503, json: { error: "离线" } });
  });
  await type(page, "调整背景颜色");
  const picker = page.getByRole("dialog", { name: "背景 · 颜色" });
  await picker.locator(".ic-agent-color-presets button").first().click();
  await picker.getByRole("slider", { name: "连续调色" }).press("ArrowLeft");
  expect(calls).toBe(0);
  await picker.getByRole("button", { name: "确认" }).click();
  await expect.poll(() => calls).toBe(1);
  await expect(
    page.getByRole("button", { name: "重试", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "新建演示" }).click();
  await expect(page.locator(".pe-editor")).toHaveCount(0);
});

test("poster conversation retries a failed question read-only and restores the turn after reload", async ({page})=>{
  await generate(page);
  const field=page.getByRole("textbox",{name:"海报修改要求"});
  const question="这张海报的三个卖点怎么写更适合新品发布？";
  let calls=0;
  await page.route("**/poster-question",route=>{
    expect(route.request().postDataJSON().objects).toContain("折起即平板");
    return ++calls===1 ? route.fulfill({status:503,json:{error:"连接失败"}}) : route.fulfill({json:{answer:"可以先讲展开后的工作空间。"}});
  });
  await field.fill(question);
  await field.press("Enter");
  const chat=page.getByRole("complementary",{name:"任务对话"});
  await chat.getByRole("button",{name:"重新回答"}).click();
  await expect(chat.getByText("可以先讲展开后的工作空间。")).toBeVisible();
  await expect(chat.getByText(question,{exact:true})).toHaveCount(1);
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute("data-value","折起即平板");
  await page.reload();
  await expect(chat).toHaveCount(0);
  await page.getByRole("button",{name:"展开对话"}).click();
  await expect(chat.getByText("可以先讲展开后的工作空间。")).toBeVisible();
  await type(page,"大图放错产品了，我截图给你");
  await expect(chat.getByText("请截取要替换的产品图，检查主体后点击采用。")).toBeVisible();
  await page.getByRole("button",{name:"取消截图"}).click();
  await expect(chat.getByText("已取消截图，海报保留原图。")).toBeVisible();
});

test("conversation and canvas share aligned headers and one editor at all desktop sizes", async ({page})=>{
  await generate(page);
  const field=page.getByRole("textbox",{name:"海报修改要求"});
  await field.evaluate(el=>(window as any).originalPosterField=el);
  await page.getByRole("button",{name:"展开对话"}).click();
  for(const width of [1440,1280,1024,800]){
    await page.setViewportSize({width,height:800});
    const left=(await page.locator(".pe-chat .pe-heading").boundingBox())!;
    const right=(await page.locator(".pe-artifact-heading").boundingBox())!;
    const dock=(await field.boundingBox())!;
    const paper=(await page.locator(".pe-paper").boundingBox())!;
    expect(left.y).toBe(right.y);
    expect(left.height).toBe(right.height);
    expect(dock.x).toBeGreaterThanOrEqual(right.x);
    expect(dock.y).toBeGreaterThanOrEqual(paper.y+paper.height);
    expect(paper.x).toBeGreaterThanOrEqual(right.x);
    expect(paper.x+paper.width).toBeLessThanOrEqual(width+1);
    expect(await field.evaluate(el=>el===(window as any).originalPosterField)).toBeTruthy();
  }
  await page.getByRole("button",{name:"收起侧栏",exact:true}).click();
  await page.locator(".wb-sidebar").getByRole("button",{name:"设置",exact:true}).click();
  await expect(page.locator(".wb-sidebar .demo-settings select")).toBeVisible();
});

test("switching tasks during a question never delivers the answer into the new task", async ({page})=>{
  await generate(page);
  let release!:()=>void;
  const waiting=new Promise<void>(resolve=>release=resolve);
  await page.route("**/poster-question",async route=>{
    await waiting;
    await route.fulfill({json:{answer:"第一张海报的回答"}}).catch(()=>{});
  });
  const started=page.waitForRequest("**/poster-question");
  await type(page,"这张海报如何改进？");
  await started;
  await page.getByRole("button",{name:"新建演示"}).click();
  release();
  await page.getByRole("textbox",{name:"小艺Work 任务输入",exact:true}).fill(prompt);
  await page.getByRole("button",{name:"发送请求",exact:true}).click();
  await page.getByRole("button",{name:"展开对话"}).click();
  await expect(page.locator(".pe-chat")).not.toContainText("第一张海报的回答");
  await expect(page.locator(".pe-chat")).not.toContainText("这张海报如何改进");
});

test("an existing poster without conversation fields shows a recovery reply and keeps new replies after refresh", async ({page}) => {
  await generate(page);
  // Reproduce an already saved poster from before agent turns were recorded.
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open("workbuddy-standalone-demo-v1");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("state", "readwrite");
      const store = tx.objectStore("state");
      const get = store.get("current");
      get.onsuccess = () => {
        const state = get.result;
        const poster = state.drafts[0].requests[0].artifacts[0].poster;
        delete poster.conversation;
        poster.log = ["撤销标题修改"];
        store.put(state, "current");
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }));
  const chat = page.getByRole("log", {name:"对话记录"});
  const recovery = chat.getByText("已恢复这张海报，可以接着编辑。");
  for (let visit = 0; visit < 2; visit++) {
    await page.reload();
    await page.getByRole("button", {name:"展开对话"}).click();
    await expect(recovery).toBeInViewport();
    await chat.getByText("早期编辑记录（1）").click();
    await expect(chat.getByText("撤销标题修改", {exact:true})).toBeVisible();
    if (visit === 0) await type(page, "标题改一下");
    await expect(chat.getByText("想把标题改成什么？")).toBeVisible();
  }
});

for (const width of [800, 1440]) {
  test(`feature artwork and color actions remain independent at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height:960});
    await generate(page);
    const fixture = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 2;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#353535";
      ctx.fillRect(0, 0, 2, 2);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await page.route("**/poster-background", r => r.fulfill({json:{mime:"image/png",data:fixture}}));
    const feather = page.locator('[data-feature="icon2"] .lucide-feather');
    const badges = page.locator(".pe-paint [data-backing-color]");
    const themeValues = () => badges.evaluateAll(els => els.map(el => el.getAttribute("data-backing-color")));
    await expect(badges).toHaveCount(3);
    expect(await themeValues()).toEqual(["template", "template", "template"]);
    await expect(page.locator("[data-feature-glyph]")).toHaveCount(3);
    await expect(page.locator('.pe-paint > image[href$="poster-without-badges.png"]')).toBeVisible();
    const firstBadge = page.locator('[data-feature-badge="icon1"]');
    const target1 = page.locator('[data-target="icon1"]');
    await target1.focus();
    await page.locator('.pe-widget-pair[data-owner="icon1"] .pe-delete').click();
    await expect(firstBadge).toHaveCount(0);
    await page.getByRole("button", { name: "撤销删除对象" }).click();
    await expect(firstBadge).toBeVisible();
    const replace = async () => {
      await page.locator('[data-target="icon2"]').focus();
      await page.getByRole("button", {name:"调整第二枚图标"}).click();
      const picker = page.locator('.pe-widget-pair[data-owner="icon2"] .pe-widget-body');
      await picker.getByRole("button", {name:"羽毛", exact:true}).click();
      await picker.locator(".ic-footer-confirm").click();
      await expect(feather).toHaveCount(1);
    };
    if (width === 1440) await replace();
    await type(page, "背景换成曜石黑");
    await expect(badges).toHaveCount(3);
    await expect(page.locator(".pe-paint > image[data-generated-paper]")).toBeVisible();
    const themes = await themeValues();
    expect(themes.every(theme => theme !== "template" && theme === themes[0])).toBe(true);
    const gradients = await page.locator("[data-feature-badge]").evaluateAll(rows =>
      rows.map(row => Array.from(row.querySelectorAll("stop"), stop => stop.getAttribute("stop-color"))));
    expect(gradients).toEqual([gradients[0], gradients[0], gradients[0]]);
    expect(gradients[0][0]).not.toBe(gradients[0][1]);
    if (width === 800) {
      await product(page).click();
      await page.keyboard.press("Escape");
      await replace();
    }
    await page.reload();
    await expect(badges).toHaveCount(3);
    await expect(feather).toHaveCount(1);
    await type(page, "撤销背景改色");
    expect(await themeValues()).toEqual(["template", "template", "template"]);
    await expect(feather).toHaveCount(1);
    await type(page, "重做背景改色");
    await expect(badges).toHaveCount(3);
    await type(page, "撤销第二枚图标");
    await expect(feather).toHaveCount(0);
    await expect(badges).toHaveCount(3);
    await type(page, "重做第二枚图标");
    await expect(feather).toHaveCount(1);
    await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute("data-value","折起即平板");

    await type(page, "标题颜色用#234567");
    await expect(page.getByRole("dialog",{name:"标题 · 颜色"})).toBeVisible();
    await type(page, "标题写成『自由办公』");
    await expect(title(page)).toHaveAttribute("data-title","自由办公");
    await page.reload();
    const target = page.locator('[data-target="title"]');
    await target.focus();
    const actions = page.locator('.pe-widget-pair[data-owner="title"]');
    const chip = actions.getByRole("button",{name:"#234567"});
    await expect(chip).toBeVisible();
    await expect(chip.locator(".ic-optical-swatch")).toHaveCSS("background-color","rgb(35, 69, 103)");
    const centered = async (button: import("@playwright/test").Locator) => {
      const outer = (await button.boundingBox())!, inner = (await button.locator("svg").boundingBox())!;
      expect(Math.abs(inner.x + inner.width/2 - outer.x - outer.width/2)).toBeLessThan(1);
      expect(Math.abs(inner.y + inner.height/2 - outer.y - outer.height/2)).toBeLessThan(1);
    };
    await centered(actions.getByRole("button",{name:"删除对象"}));
    await centered(page.locator(".pe-chat-toggle"));
    await centered(page.locator(".pe-step-history").last());
    await chip.focus();
    await chip.press("Enter");
    await expect(page.locator(".pe-widget-body").getByRole("textbox", {name:/HEX/})).toHaveValue("#234567");
    await page.locator('.pe-widget-body').getByRole("button",{name:"关闭辅助输入"}).click();
    await aim(page, "icon3");
    const dots = page.getByRole("button", {name:"编辑指向的对象"});
    await expect(dots).toHaveCSS("background-color","rgb(25, 25, 28)");
    await centered(dots);
  });
}

test("pointed drafts stay with their target and the send button submits only the active draft", async ({ page }) => {
  await generate(page);
  const field = page.getByRole("textbox", { name: "海报修改要求" });
  const send = page.getByRole("button", { name: "发送修改要求", exact:true });
  const poster = page.locator(".pe-paper");
  const select = async (target: string) => {
    await poster.locator(`[data-target="${target}"]`).click();
    await expect(page.locator(".pe-dock")).toHaveAttribute("data-mode","expanded");
  };
  await expect(send).toBeDisabled();
  await field.fill("请先留着这段通用草稿");
  await select("caption1");
  await expect(field).toHaveValue("");
  await field.fill("把这行改成『第一条草稿』");
  await page.waitForTimeout(3100);
  await expect(page.locator('[data-feature="caption1"]')).toHaveAttribute("data-value","展开即巨幕");

  await select("caption2");
  await expect(field).toHaveValue("");
  await field.fill("把这行改成『第二条草稿』");
  await select("caption1");
  await expect(field).toHaveValue("把这行改成『第一条草稿』");
  await expect(page.getByRole("button",{name:"发送底部修改要求"})).toBeDisabled();
  await send.click();
  await expect(page.locator('[data-feature="caption1"]')).toHaveAttribute("data-value","第一条草稿");
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute("data-value","折起即平板");

  await select("caption2");
  await expect(field).toHaveValue("把这行改成『第二条草稿』");
  await page.keyboard.press("Escape");
  await expect(field).toHaveValue("请先留着这段通用草稿");
  await select("caption2");
  await field.press("Enter");
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute("data-value","第二条草稿");
  await select("caption1");
  await expect(field).toHaveValue("");
  await page.keyboard.press("Escape");
  await field.fill("标题改成『用按钮发送』");
  await send.click();
  await expect(title(page)).toHaveAttribute("data-title","用按钮发送");
});

test("a pointed recording stays bound when the mouse moves to another object", async ({ page }) => {
  await recognition(page);
  await generate(page);
  await page.locator('[data-target="caption1"]').click();
  const pointer = page.locator(".pe-floating");
  await pointer.getByRole("button", {name:"点击说", exact:true}).click();
  await page.evaluate(() => (window as any).say(["把这行改成"], [false]));
  await expect(pointer.getByRole("textbox")).toHaveValue("把这行改成");
  await page.locator('[data-target="caption2"]').click();
  await page.evaluate(() => (window as any).say(["把这行改成『绑定原位置』"], [true]));
  await expect(page.locator('[data-feature="caption1"]')).toHaveAttribute("data-value","绑定原位置");
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute("data-value","折起即平板");
  await pointer.getByRole("button", {name:"停止", exact:true}).click();
  await page.locator('[data-target="caption2"]').click();
  await expect(pointer.getByRole("textbox")).toHaveValue("");
});

test("dragging selects objects independently of drafts and applies a shared color only to the selection", async ({ page }) => {
  await generate(page);
  const paper = page.locator(".pe-paper");
  const field = page.getByRole("textbox", { name: "海报修改要求" });
  const box = (await paper.boundingBox())!;
  const gesture = async (from: [number, number], to: [number, number]) => {
    await page.mouse.move(box.x + box.width * from[0], box.y + box.height * from[1]);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], { steps: 12 });
    await expect(paper.locator('.pe-marquee[data-dragging="true"]')).toBeVisible();
    await page.mouse.up();
  };
  await field.fill("这段底部文字还没发送");
  await gesture([.065, .44], [.19, .655]);
  await expect(page.locator(".pe-selection-label")).toHaveText(/已选 [2-4] 个对象/);
  await expect(field).toHaveValue("");
  await field.fill("选中的都改成蓝色");
  await page.getByRole("button", { name: "发送修改要求", exact:true }).click();
  await expect(page.locator('[data-feature-badge="icon1"] [data-feature-glyph]')).toHaveAttribute("stroke", "#356FE4");
  await expect(page.locator('[data-feature-badge="icon2"] [data-feature-glyph]')).toHaveAttribute("stroke", "#356FE4");
  await expect(page.locator('[data-feature-badge="icon3"] [data-feature-glyph]')).toHaveAttribute("stroke", "#FFF8EF");
  await expect(title(page).locator("rect[mask]")).toHaveCount(0);
  await field.fill("给选中的图标换个颜色");
  await page.keyboard.press("Escape");
  await expect(field).toHaveValue("这段底部文字还没发送");

  await gesture([.72, .12], [.91, .22]);
  await expect(page.locator(".pe-selection-label")).toHaveText("已选区域");
  await expect(field).toHaveValue("");
  await field.fill("在这里添加一个小图案，我来画一下");
  await field.press("Enter");
  await expect(page.locator(".pe-sketchpad")).toBeVisible();
});
