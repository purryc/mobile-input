import {widgetWidths} from "@mobile-input/controls";
import { demoScenarios } from '../packages/core/workbuddy-demo-scenarios';
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import {
  mixedExample,
  listControls,
} from "../packages/core/workbuddy-demo-controls";
const editor = (page: any) => page.locator(".wb-sentence-composer");
const chip = (page: any, kind: string) =>
  page.locator(`.ic-sentence-token[data-kind="${kind}"]`).first();
for (const language of ["zh", "en"]) for (const [width, height] of [[1440, 960], [1280, 800], [1024, 768], [800, 800]]) {
  test(`desktop visual geometry and original assets ${language} ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, language);
    const doc = readFileSync(new URL("../docs/workbuddy-demo-scenarios.zh.md", import.meta.url), "utf8");
    await editor(page).fill([...doc.matchAll(/```text\n([\s\S]*?)\n```/g)][2][1]);
    await expect(page.locator('.demo-capabilities')).toBeVisible();
    await expect(page.locator('.ic-sentence-token[data-origin="recommended"]')).toHaveCount(3);
    await expect(page.locator('[data-preparing="true"]')).toHaveCount(0);
    const faces = await page.locator('.ic-chip-surface').evaluateAll(nodes => nodes.map(node => ({ height:node.getBoundingClientRect().height, font:getComputedStyle(node.querySelector('button')!).fontSize })));
    expect(faces.length).toBeGreaterThan(12);
    expect(faces.every(face => face.height === 32 && face.font === '15px')).toBe(true);
    expect(await page.locator('.demo-capabilities .ic-chip-surface').first().evaluate(node=>node.getBoundingClientRect().height)).toBe(32);
    const baseline = await editor(page).getAttribute('data-value');
    for (const control of listControls().filter(c => c.kind !== 'polish')) {
      await chip(page, control.kind).click();
      const panel = page.locator('.demo-widget-wrap');
      await expect(panel).toBeVisible();
      const expected = widgetWidths[control.kind as keyof typeof widgetWidths];
      await expect.poll(async () => Math.round((await panel.boundingBox())!.width)).toBe(expected);
      // ResizeObserver positions content after font/image layout and owner scrolling.
      // Wait for the settled constraint rather than measuring the intermediate frame.
      await expect.poll(async () => {
        const box = (await panel.boundingBox())!;
        return box.x >= 15 && box.x + box.width <= width - 15 &&
          box.y >= 15 && box.y + box.height <= height - 15;
      }).toBe(true);
      expect(await panel.locator('[aria-describedby]').evaluateAll(nodes => nodes.every(node => node.getAttribute('aria-describedby')!.split(/\s+/).every(id => document.getElementById(id))))).toBe(true);
      // Match the pinned controls package's desktop-visual.css, including the shorter top inset.
      await expect(panel.locator('.ic-live-wb-aux')).toHaveCSS('padding','10px 12px 12px');
      const images=panel.locator('img');
      await expect.poll(async()=>images.evaluateAll(nodes=>nodes.every(node=>(node as HTMLImageElement).complete&&(node as HTMLImageElement).naturalWidth>0))).toBe(true);
      await panel.screenshot({path:`artifacts/workbuddy-demo/visual-consistency-2026-11-11/after/${language}-${width}-${control.kind}.png`});
      await page.getByRole('button', {name:language==='en'?'Close input tool':'关闭辅助输入',exact:true}).click();
      await expect(editor(page)).toHaveAttribute('data-value',baseline!);
    }
    await page.screenshot({path:`artifacts/workbuddy-demo/visual-consistency-2026-11-11/after/${language}-${width}-all-controls.png`});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect(await page.locator('.demo-capabilities').evaluate(node=>getComputedStyle(node).paddingLeft)).toBe('18px');
    await page.route('**/api/workbuddy-demo/generate', route=>route.fulfill({contentType:'application/x-ndjson',body:JSON.stringify({artifact:{id:'fixture',kind:'document',title:'Fixture',model:'mock',markdown:'# Fixture\n\nTest only'}})+'\n'+JSON.stringify({done:true})+'\n'}));
    await page.locator('.demo-settings > button').click();await page.getByRole('switch').click();await page.locator('.demo-settings header button').click();
    await page.locator('.demo-send').click();
    await expect(editor(page)).toHaveAttribute('data-value', '');
    await editor(page).fill(baseline!);
    await expect(page.locator('.demo-task-compose .demo-capabilities')).toBeVisible();
    expect(await page.locator('.demo-task-compose .demo-capabilities').evaluate(node=>getComputedStyle(node).paddingLeft)).toBe('12px');
    await expect(editor(page)).toHaveAttribute('data-value',baseline!);
    if(width===800)await page.locator('.wb-preview-tabs > button').click();
    await page.locator('.demo-task-compose .demo-capabilities').scrollIntoViewIfNeeded();
    await expect(page.locator('.demo-task-compose .demo-capabilities')).toBeInViewport();
    await expect(page.locator('.demo-voice')).toBeInViewport();
    await expect(page.locator('.demo-send')).toBeInViewport();
    await page.screenshot({path:`artifacts/workbuddy-demo/visual-consistency-2026-11-11/after/input-correction-result-${language}-${width}.png`});

  });
}
async function open(page: any, language = "zh") {
  await page.goto("/?controls=all&debug=1&language=" + language);
  await expect(editor(page)).toBeVisible();
}
test("first and last widget rows keep their reading position on home and results", async ({page}) => {
  await page.setViewportSize({width: 1489, height: 875});
  await page.goto("/?language=zh");
  await page.route('**/api/workbuddy-demo/generate', route => route.fulfill({
    contentType: 'application/x-ndjson',
    body: JSON.stringify({artifact:{id:'stable',kind:'document',title:'Fixture',model:'mock',markdown:'Test'}}) + '\n{"done":true}\n',
  }));
  const prompt = "演讲时长设为10分钟，主题色用蓝色。使用演示设计专家，选择演示文稿制作技能。";
  for (const view of ["home", "results"]) {
    await editor(page).fill(prompt);
    await expect(chip(page, "expert")).toBeInViewport();
    const composer = page.locator(".demo-composer");
    const y = async () => (await composer.boundingBox())!.y;
    const start = await y();
    for (const kind of ["duration", "expert"]) {
      const trigger = chip(page, kind);
      await expect(trigger).toBeInViewport();
      await trigger.click();
      const panel = page.locator(".demo-widget-wrap");
      const anchor = (await trigger.boundingBox())!;
      await expect.poll(async () => Math.abs((await panel.boundingBox())!.y - anchor.y - anchor.height - 8)).toBeLessThan(2);
      expect(Math.abs(await y() - start)).toBeLessThan(1);
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      expect(Math.abs(await y() - start)).toBeLessThan(1);
    }
    if (view === "home") {
      await page.locator(".demo-send").click();
      await expect(page.locator(".demo-task-compose")).toBeVisible();
    }
  }
});

test("empty material widgets preserve the normal home spacing until adoption", async ({page}) => {
  await page.goto("/?language=zh");
  const attachments = page.locator(".demo-attachments");
  const spacing = () => page.locator(".wb-home-entry").evaluate(entry => {
    const top = (selector: string) => entry.querySelector(selector)!.getBoundingClientRect().top;
    return [
      top(".wb-scenes") - entry.getBoundingClientRect().top,
      top(".wb-sentence-composer") - top(".demo-composer"),
    ];
  });
  const initial = await spacing();
  await editor(page).fill("我想做一个简短的演讲报告，主题色用红色。我扫描给你。");
  for (const kind of ["duration", "color", "scanner"]) {
    await chip(page, kind).click();
    await expect(page.locator(".demo-widget-wrap")).toBeVisible();
    await expect(attachments).toHaveCount(0);
    expect(await spacing()).toEqual(initial);
    await page.keyboard.press("Escape");
    await expect(page.locator(".demo-widget-wrap")).toHaveCount(0);
    expect(await spacing()).toEqual(initial);
  }
});

test("documented scenarios expose all controls with captures as prompt references", async ({ page }) => {
  const doc = readFileSync(new URL("../docs/workbuddy-demo-scenarios.zh.md", import.meta.url), "utf8");
  const prompts = [...doc.matchAll(/```text\n([\s\S]*?)\n```/g)].map(match => match[1]);
  expect(prompts).toHaveLength(3);
  const recommended = [[], listControls().filter(c=>c.kind!=="polish").map(c=>c.kind), ["palette", "document", "connectors"]];
  await open(page);
  for (const [index, prompt] of prompts.entries()) {
    await page.getByRole("button", { name: "新建演示", exact: true }).click();
    await editor(page).fill(prompt);
    for (const control of listControls().filter(c => c.kind !== "polish")) {
      await expect(chip(page, control.kind)).toBeVisible();
    }
    await expect(page.locator(".demo-capabilities")).toContainText("Agent 能力推荐");
    await expect(editor(page).locator("[data-kind=expert],[data-kind=skills],[data-kind=connectors]")).toHaveCount(0);
    const kinds = await page.locator('.ic-sentence-token[data-origin="recommended"]').evaluateAll(nodes => [...new Set(nodes.map(node => (node as HTMLElement).dataset.kind))].sort());
    expect(kinds).toEqual([...recommended[index]].sort());
    await chip(page, "capture").click();
    await expect(page.getByRole("button", { name: "截图", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "录屏", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "关闭辅助输入", exact: true }).click();
  }
});
test("explicit user intent and inferred recommendations coexist, animate once and restore", async ({
  page,
}) => {
  await open(page);
  await editor(page).fill(mixedExample.zh);
  await expect(
    page.locator(".ic-sentence-token[data-origin=recommended]"),
  ).toHaveCount(5);
  await expect(chip(page, "duration")).toHaveAttribute(
    "data-origin",
    "explicit",
  );
  await expect(
    page.locator(".ic-sentence-token[data-kind=color][data-origin=explicit]"),
  ).toHaveCount(2);
  await expect(chip(page,"expert")).toHaveAttribute("data-semantic-state","ambiguous-recommendation");
  await editor(page).fill(mixedExample.zh + "再讲一下优势。");
  await expect(chip(page, "expert")).not.toHaveAttribute("data-sweep", "true");
  await chip(page, "expert").click();
  await expect(page.locator(".ic-demo-control-grid").first()).toBeVisible();
  await expect(chip(page, "expert")).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "内容创作专家", exact: true }).click();
  await expect(chip(page, "expert")).toHaveAttribute("data-origin", "manual");
  await page.getByRole("button", { name: "关闭辅助输入" }).click();
  await page
    .getByRole("button", { name: "移除 温暖自然", exact: true })
    .click();
  await expect(chip(page, "palette")).toHaveCount(0);
  await editor(page).fill(mixedExample.zh + "再讲一下优势。补充受众。");
  await expect(chip(page, "palette")).toHaveCount(0);
  await page.reload();
  await expect(chip(page, "palette")).toHaveCount(0);
  await expect(chip(page, "expert")).toContainText("内容创作专家");
  await expect(chip(page, "skills")).not.toHaveAttribute("data-sweep", "true");
});
test("all fourteen controls are reachable from the shared registry without starting capture", async ({
  page,
}) => {
  await open(page, "en");
  let permissionCalls = 0;
  await page.exposeFunction("permissionProbe", () => permissionCalls++);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      (window as any).permissionProbe();
      throw Error("blocked");
    };
    navigator.mediaDevices.getDisplayMedia = async () => {
      (window as any).permissionProbe();
      throw Error("blocked");
    };
  });
  const index = page.getByRole("complementary", { name: "Input controls" });
  for (const control of listControls()) {
    await index.getByRole("button", { name: control.en, exact: true }).click();
    if (control.kind === "polish") {
      await expect(page.locator(".demo-widget-wrap .demo-polish-slot")).toBeVisible();
      await page.keyboard.press("Escape");
      continue;
    }
    await expect(page.locator(".demo-widget-wrap")).toBeVisible();
    await page
      .getByRole("button", { name: "Close input tool", exact: true })
      .click();
  }
  expect(permissionCalls).toBe(0);
});
test("explicit incomplete selectors remain normal; negation does not suggest; language preserves prose", async ({
  page,
}) => {
  await open(page, "en");
  const text =
    "Choose an expert and skills, a connector and a font. No warm palette.";
  await editor(page).fill(text);
  for (const kind of ["expert", "skills", "connectors", "font"])
    await expect(chip(page, kind)).toHaveAttribute("data-origin", "explicit");
  await expect(
    page.locator(".ic-sentence-token[data-origin=recommended]"),
  ).toHaveCount(0);
  await page.locator(".demo-settings > button").click();
  await page.locator(".demo-settings select").selectOption("zh-CN");
  await page.locator(".demo-settings header button").click();
  await expect(editor(page)).toHaveAttribute("data-value", text);
});
test("capture permissions fail safely and repeated cancel keeps input", async ({
  page,
}) => {
  await open(page);
  await editor(page).fill("扫描文档，添加截图。");
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await chip(page, "scanner").click();
  await expect(page.locator(".ic-demo-capture-panel [role=alert]")).toBeVisible();
  await expect(page.locator(".demo-send")).toBeEnabled();
  await page.getByRole("button", { name: "关闭辅助输入" }).click();

  await chip(page, "capture").click();
  await page.getByRole("button", { name: "截图", exact: true }).click();
  const selector = page.locator(".ic-demo-screen-selector-overlay");
  await expect(selector).toBeVisible();
  await expect(selector).toHaveAttribute("data-capture-cursor", "screenshot");
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await expect(selector).toHaveCount(0);
  await expect(page.locator(".demo-send")).toBeEnabled();
  await page.getByRole("button", { name: "关闭辅助输入" }).click();

  await expect(editor(page)).toHaveAttribute(
    "data-value",
    "扫描文档，添加截图。",
  );
});
test("mock real media adapters produce owner-bound bytes and confirmed snapshots", async ({
  page,
}) => {
  await open(page, "en");
  await page.evaluate(() => {
    (window as any).testStreams = [];
    const stream = () => {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 360;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#cba5f4";
      ctx.fillRect(0, 0, 640, 360);
      const s = c.captureStream(24);
      (window as any).testStreams.push(s);
      return Promise.resolve(s);
    };
    navigator.mediaDevices.getUserMedia = stream;
  });
  await editor(page).fill("Scan a document and record the screen.");
  await chip(page, "scanner").click();
  await expect(
    page.getByRole("button", { name: "Capture", exact: true }),
  ).toBeEnabled();
  await page.screenshot({path:"artifacts/workbuddy-demo/visual-consistency-2026-11-11/after/scanner-live.png"});
  await page.getByRole("button", { name: "Capture", exact: true }).click();
  await expect(page.locator(".ic-scanner-frame img[src]")).toBeVisible();
  await page.screenshot({path:"artifacts/workbuddy-demo/visual-consistency-2026-11-11/after/scanner-review.png"});
  await expect(
    page.getByRole("button", { name: "Confirm materials" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      (window as any).testStreams.every((s: MediaStream) =>
        s.getTracks().every((t) => t.readyState === "ended"),
      ),
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Confirm materials" }).click();
  await expect(page.locator(".demo-attachments [data-capture-kind=scanner] img")).toHaveCount(1);
  await chip(page, "capture").click();
  await page.getByRole("button", { name: "Recording", exact: true }).click();
  await expect(page.locator(".ic-demo-screen-selector-overlay")).toHaveAttribute(
    "data-capture-cursor",
    "recording",
  );
  await page
    .getByRole("button", { name: "Start recording", exact: true })
    .click();
  await expect(page.getByRole("button", { name: /Stop ·/ })).toBeVisible();
  await page.screenshot({path:'artifacts/workbuddy-demo/visual-consistency-2026-11-11/after/capture-recording.png'});
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: /Stop ·/ }).click();
  await expect(page.locator(".ic-demo-capture-items video")).toHaveCount(1);
  await page.screenshot({path:'artifacts/workbuddy-demo/visual-consistency-2026-11-11/after/capture-review.png'});
  await page.getByRole("button", { name: "Confirm materials" }).click();
  await page.reload();
  await expect(page.locator(".demo-attachments [data-capture-kind] video")).toHaveCount(1);
  const cards=page.locator('.demo-attachments :is(.demo-material,.ic-demo-material)');await expect(cards).toHaveCount(2);
  const heights=await cards.locator('> button:first-child').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().height));expect(new Set(heights).size).toBe(1);
  expect(await cards.locator('video').getAttribute('controls')).toBeNull();
  await cards.last().locator('> button:first-child').click();await expect(page.getByRole('dialog').locator('video[controls]')).toBeVisible();
  await page.getByRole('button',{name:'Close preview',exact:true}).click();
  await page.reload();await expect(cards).toHaveCount(2);
  await page.getByRole('button',{name:'New demo',exact:true}).click();await expect(cards).toHaveCount(0);
});
test("recommendation popovers fit bilingual large screens and reduced motion", async ({
  page,
}) => {
  await open(page);
  for (const language of ["zh", "en"]) {
    if (language === "en") {
      await page.locator(".demo-settings > button").click();
      await page.locator(".demo-settings select").selectOption("en");
      await page.locator(".demo-settings header button").click();
    }
    await editor(page).fill(mixedExample[language as "zh" | "en"]);
    for (const width of [1440, 1280, 1024]) {
      await page.setViewportSize({
        width,
        height: width === 1440 ? 960 : width === 1280 ? 800 : 768,
      });
      await chip(page, "expert").click();
      await expect(page.locator(".demo-widget-wrap")).toBeInViewport();
      const box = (await page.locator(".demo-widget-wrap").boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: `artifacts/workbuddy-demo/evidence/controls-${language}-${width}.png`,
      });
      await page
        .getByRole("button", {
          name: language === "en" ? "Close input tool" : "关闭辅助输入",
          exact: true,
        })
        .click();
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await editor(page).fill("Make it feel fresh and simple.");
  expect(
    await chip(page, "palette").evaluate(
      (e: Element) => getComputedStyle(e, "::after").animationName,
    ),
  ).toBe("none");
});
test("old drafts do not silently acquire recommended materials on upgrade", async ({
  page,
}) => {
  await open(page);
  await editor(page).fill("保留旧草稿");
  await expect(page.getByRole("status", { name: "保存状态" })).toContainText(
    "保存在这台电脑",
  );
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.open("workbuddy-standalone-controls-v1", 1);
      r.onsuccess = () => {
        const db = r.result,
          tx = db.transaction("state", "readwrite"),
          store = tx.objectStore("state"),
          get = store.get("current");
        get.onsuccess = () => {
          const state = get.result,
            d = state.drafts[0];
          d.text = "需要一些相关资料，专业人士帮我看看";
          delete d.controls;
          delete d.dismissedControls;
          store.put(state, "current");
        };
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      r.onerror = () => reject(r.error);
    });
  });
  await page.reload();
  await expect(editor(page)).toHaveAttribute(
    "data-value",
    "需要一些相关资料，专业人士帮我看看",
  );
  await expect(
    page.locator(".ic-sentence-token[data-origin=recommended]"),
  ).toHaveCount(0);
  await expect(page.locator(".demo-attachments")).toHaveCount(0);
});
test("cancelling an asynchronous capture ignores late bytes", async ({
  page,
}) => {
  await open(page, "en");
  await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 180;
    c.getContext("2d")!.fillRect(0, 0, 320, 180);
    navigator.mediaDevices.getUserMedia = async () => {
      const s = c.captureStream(24);
      const tick = setInterval(() => {
        if (s.getVideoTracks()[0].readyState === "ended") clearInterval(tick);
        else c.getContext("2d")!.fillRect(0, 0, 320, 180);
      }, 30);
      return s;
    };
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      original.call(
        this,
        (blob) => {
          (window as any).finishCapture = () => callback(blob);
        },
        type,
        quality,
      );
    };
  });
  await editor(page).fill("Scan a document.");
  await chip(page, "scanner").click();
  await page.getByRole("button", { name: "Capture", exact: true }).click();
  await page.waitForFunction(
    () => typeof (window as any).finishCapture === "function",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Capture", exact: true })).toHaveCount(0);
  await page.evaluate(() => (window as any).finishCapture());
  await expect(page.locator(".ic-demo-capture-items img")).toHaveCount(0);
  await expect(page.locator(".demo-send")).toBeEnabled();
});

for (const language of ["zh", "en"]) {
  test(`WorkBuddy original capability artwork ${language}`, async ({ page }) => {
    await open(page, language);
    for (const [kind, label, count] of [
      ["expert", language === "en" ? "Expert" : "专家", 6],
      ["skills", language === "en" ? "Skills" : "技能", 20],
    ] as const) {
      await page.locator(".demo-controls-index").getByRole("button", {name:label,exact:true}).click();
      const cards = page.locator(".ic-demo-control-grid .ic-demo-control-option");
      await expect(cards).toHaveCount(count);
      await expect(page.locator(".ic-demo-control-grid .ic-demo-choice-art")).toHaveCount(count);
      expect(await page.locator(".ic-demo-choice-art").evaluateAll(nodes => nodes.every(node => {
        const img=node as HTMLImageElement;
        return img.complete && img.naturalWidth > 0 && img.getBoundingClientRect().width === 24 && img.getBoundingClientRect().height === 24;
      }))).toBe(true);
      await page.locator('.demo-widget-wrap').screenshot({path:`artifacts/workbuddy-demo/visual-consistency-2026-11-11/after/capability-artwork-${kind}-${language}.png`});
      // All original artwork cards retain their actual selection action.
      for(let i=0;i<count;i++) {
        await cards.nth(i).click();
        await expect(cards.nth(i)).toHaveAttribute('aria-pressed','true');
        if(kind==='skills' && i<count-1) await cards.nth(i).click();
      }
      const selectedName=await cards.last().getAttribute('aria-label');
      const source=await cards.last().locator('img.ic-demo-choice-art').getAttribute('src');
      await page.getByRole('button',{name:language==='en'?'Confirm':'确认',exact:true}).click();
      await expect(chip(page,kind)).toContainText(selectedName!);
      await expect(chip(page,kind).locator('img.ic-optical-entity')).toHaveAttribute('src',source!);
      expect(await chip(page,kind).locator('img.ic-optical-entity').evaluate(node=>node.getBoundingClientRect().width)).toBe(18);
      expect(await chip(page,kind).locator('img.ic-optical-entity').evaluate(node=>getComputedStyle(node).filter)).toBe('none');
      await page.reload();
      await expect(chip(page,kind).locator('img.ic-optical-entity')).toHaveAttribute('src',source!);
    }
  });
}

test("debug controls are off by default and the settings switch remembers both states", async ({ page }) => {
  await page.goto("/?controls=all&language=en");
  const gallery = page.getByRole("complementary", { name: "Input controls" });
  const settings = page.getByRole("button", { name: "Settings", exact: true });
  const toggle = page.getByRole("switch", { name: "Show debug controls" });
  await expect(editor(page)).toBeVisible();
  await expect(gallery).toHaveCount(0);

  await settings.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.press("Space");
  await expect(gallery).toBeVisible();
  await page.reload();
  await expect(gallery).toBeVisible();

  await settings.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await toggle.click();
  await expect(gallery).toHaveCount(0);
  await page.reload();
  await expect(editor(page)).toBeVisible();
  await expect(gallery).toHaveCount(0);
});

test('three debug examples create distinct drafts; paste, copy and edits retain source and ownership',async({page})=>{
 await open(page);
 await editor(page).fill('保留用户原来的草稿。');
 const sidebar=page.locator('.wb-sidebar');
 for(const scenario of demoScenarios){
   await page.getByRole('button',{name:scenario.zh,exact:true}).click();
   await expect(editor(page)).toHaveAttribute('data-value',scenario.text);
   await expect(chip(page,'font')).toBeVisible();
   if(scenario.id==='recommended'){expect(await editor(page).textContent()).toContain('简短的演讲报告10分钟');expect(await editor(page).textContent()).not.toContain('（推荐');}
   const copied=await editor(page).evaluate(node=>{
     (node as HTMLElement).focus();const range=document.createRange();range.selectNodeContents(node);const selection=getSelection()!;selection.removeAllRanges();selection.addRange(range);
     const data=new DataTransfer();node.dispatchEvent(new ClipboardEvent('copy',{clipboardData:data,bubbles:true,cancelable:true}));return data.getData('text/plain');
   });
   expect(copied).toBe(scenario.text);
   await editor(page).evaluate((node,text)=>{const data=new DataTransfer();data.setData('text/plain',text);node.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));},scenario.text);
   await page.keyboard.type('!');
   await expect(editor(page)).toHaveAttribute('data-value',scenario.text+'!');
 }
 await page.reload();await expect(editor(page)).toHaveAttribute('data-value',demoScenarios[2].text+'!');
 await expect(page.getByText('保留用户原来的草稿。',{exact:true})).toBeVisible();
 await page.getByText('保留用户原来的草稿。',{exact:true}).click();
 await expect(editor(page)).toHaveAttribute('data-value','保留用户原来的草稿。');
 await expect(page.locator('.demo-attachment')).toHaveCount(0);
});

test('suggested values remain editable and reach a frozen mocked Send with actual reference bytes only',async({page})=>{
 await open(page);await page.getByRole('button',{name:'模糊推荐',exact:true}).click();
 await expect(page.locator('.ic-sentence-token-capsule[data-origin=recommended]:not([data-preparing])')).toHaveCount(15);
 await chip(page,'duration').click();
 const number=page.locator('.ic-time-stepper input');await number.fill('14');await number.blur();
 await page.getByRole('button',{name:'关闭辅助输入',exact:true}).click();
 await expect(chip(page,'duration')).toContainText('14分钟');
 await expect(chip(page,'duration')).toHaveAttribute('data-origin','manual');
 const payloads:any[]=[];
 await page.route('**/api/workbuddy-demo/generate',r=>{payloads.push(r.request().postDataJSON());return r.fulfill({contentType:'application/x-ndjson',body:JSON.stringify({artifact:{id:'doc',kind:'document',title:'Fixture',model:'mock',markdown:'# Fixture'}})+'\n'+JSON.stringify({done:true})+'\n'});});
 await page.locator('.demo-send').click();await expect.poll(()=>payloads.length).toBe(1);
 expect(payloads[0].parameters.filter((p:any)=>p.kind==='color').map((p:any)=>p.value)).toEqual(['#5267B2','#F4F6FC','#202637']);
 expect(payloads[0].parameters.find((p:any)=>p.kind==='duration').value).toBe('14');
 expect(payloads[0].sources).toHaveLength(1);
 await expect(editor(page)).toHaveAttribute('data-value','');
 await editor(page).fill(demoScenarios[1].text);
 await expect(page.locator('.ic-sentence-token-capsule[data-origin=recommended]:not([data-preparing])')).toHaveCount(15);
 await page.getByRole('button',{name:'移除 手绘画板',exact:true}).click();
 await expect(chip(page,'sketch')).toHaveCount(0);
 await editor(page).press('End');await page.keyboard.type('补充说明。');
 await expect(chip(page,'sketch')).toHaveCount(0);
});

test('all official scenarios survive progressive and revised browser speech callbacks',async({page})=>{
 await page.addInitScript(()=>{
   (window as any).SpeechRecognition=class {
     onstart:any;onend:any;onresult:any;onerror:any;
     constructor(){(window as any).__scenarioSpeech=this;}
     start(){this.onstart?.();} stop(){this.onend?.();} abort(){}
   };
 });
 await open(page);
 for(const scenario of demoScenarios){
   await page.getByRole('button',{name:'新建演示',exact:true}).click();
   await page.getByRole('button',{name:'开始语音输入',exact:true}).click();
   for(let i=25;i<scenario.text.length+25;i+=25){
     await page.evaluate(text=>(window as any).__scenarioSpeech.onresult({resultIndex:0,results:[{isFinal:false,0:{transcript:text}}]}),scenario.text.slice(0,i));
   }
   await expect(editor(page)).toHaveAttribute('data-value',scenario.text);
   await expect(page.locator('.ic-sentence-token[data-origin=recommended]')).toHaveCount(0);
   const revised=scenario.text.replace('客户成功团队','销售培训团队');
   for(let i=0;i<2;i++)await page.evaluate(text=>(window as any).__scenarioSpeech.onresult({resultIndex:0,results:[{isFinal:false,0:{transcript:text}}]}),revised);
   await expect(editor(page)).toHaveAttribute('data-value',revised);
   await page.getByRole('button',{name:'停止语音输入',exact:true}).click();
   for(const kind of listControls().filter(c=>c.kind!=='polish'))await expect(chip(page,kind.kind)).toBeVisible();
   await chip(page,'font').click();await expect(page.locator('.demo-widget-wrap')).toBeVisible();
   await page.getByRole('button',{name:'关闭辅助输入',exact:true}).click();
 }
});

test('removing an explicit built-in material keeps its input entry and no stale attachment',async({page})=>{
 await open(page);await page.getByRole('button',{name:'明确意图',exact:true}).click();
 await page.getByRole('button',{name:'移除 产品介绍 · Product brief.md',exact:true}).click();
 await expect(chip(page,'document')).toBeVisible();
 await expect(page.locator('.demo-attachment')).toHaveCount(0);
 await editor(page).press('End');await page.keyboard.type('继续。');
 await expect(page.locator('.demo-attachment')).toHaveCount(0);
 await chip(page,'document').click();
 const chooserPromise=page.waitForEvent('filechooser');
 await page.getByRole('button',{name:'选择本地文件',exact:true}).click();
 const chooser=await chooserPromise;await chooser.setFiles({name:'training-reference.md',mimeType:'text/markdown',buffer:Buffer.from('# Test reference')});
 await page.getByRole('button',{name:'关闭辅助输入',exact:true}).click();
 await expect(chip(page,'document')).toContainText('training-reference.md');
 await page.getByRole('button',{name:'移除 training-reference.md',exact:true}).click();
 await expect(chip(page,'document')).not.toContainText('training-reference.md');
});

test("paper references and photo requests open the shared camera with distinct modes", async ({page}) => {
  await open(page);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {throw new DOMException("Denied","NotAllowedError");};
  });
  const text = "我手头还有纸质培训提纲，想把里面的内容提供给你参考。";
  await editor(page).fill(text);
  const scanner = chip(page, "scanner");
  await expect(scanner).toHaveText("拍摄参考材料");
  await scanner.click();
  const panel = page.locator(".ic-demo-capture-panel");
  await expect(panel.getByRole("button", {name: "文档扫描", exact: true})).toHaveAttribute("aria-pressed","true");
  await expect(panel.getByRole("alert")).toBeVisible();
  await page.locator(".ic-live-wb-aux input[type=file]").setInputFiles({
    name: "培训提纲.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=", "base64")
  });
  await expect(scanner).toHaveText("拍摄参考材料");
  await panel.getByRole("button", {name: "确认材料"}).click();
  await expect(scanner).toHaveAccessibleName(/培训提纲.png/);
  await page.reload();
  await expect(scanner).toHaveAttribute("data-semantic-state","object-bound");
  await expect(editor(page)).toHaveAttribute("data-value",text);
  await editor(page).getByRole("button",{name:"移除 培训提纲.png",exact:true}).click();
  await expect(page.locator(".demo-attachments")).toHaveCount(0);
  await expect(scanner).toHaveText("拍摄参考材料");
  await editor(page).fill("我来拍照。");
  await scanner.click();
  await expect(panel.getByRole("button",{name:"拍照",exact:true})).toHaveAttribute("aria-pressed","true");
  await panel.getByRole("button",{name:"文档扫描",exact:true}).click();
  await expect(panel).toHaveAttribute("data-camera-mode","scan");
});

test("retaken scans keep one decoded attachment in their home or result draft", async ({ page }) => {
  await page.addInitScript(() => {
    const streams: MediaStream[] = [];
    Object.assign(window, { scannerStreams: streams });
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = streams.length % 2 ? "#235cff" : "#d45e30";
      const paint = () => ctx.fillRect(0, 0, 320, 240);
      paint();
      const stream = canvas.captureStream(24);
      streams.push(stream);
      const timer = setInterval(() => {
        if (stream.active) paint(); else clearInterval(timer);
      }, 40);
      return stream;
    };
  });
  await page.route("**/api/workbuddy-demo/generate", route => route.fulfill({
    contentType: "application/x-ndjson",
    body: JSON.stringify({artifact:{id:"scan-result",kind:"document",title:"扫描测试",model:"fixture",markdown:"# 扫描测试"}}) + '\n{"done":true}\n',
  }));
  await page.goto("/?language=zh");
  const area = page.locator(".demo-attachments [data-capture-kind=scanner]");
  const panel = page.locator(".demo-widget-wrap");
  const button = (name:string) => panel.getByRole("button",{name,exact:true});
  for (const view of ["home","result"]) {
    await editor(page).fill("扫描纸质培训提纲。");
    await chip(page,"scanner").click();
    await button("拍摄").click();
    await expect(panel.locator('[data-phase="frozen"] img[src]')).toBeVisible();
    await expect(area).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(area).toHaveCount(0);
    await chip(page,"scanner").click();
    await button("重新拍摄").click();
    await button("拍摄").click();
    const im = panel.locator(".ic-scanner-frame img[src]");
    await expect.poll(()=>im.evaluate((el:HTMLImageElement)=>el.naturalWidth)).toBe(320);
    const box = (await panel.locator(".ic-scanner-image-area").boundingBox())!;
    await page.mouse.move(box.x+box.width/4,box.y+box.height/4);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*3/4,box.y+box.height*3/4,{steps:6});
    await page.mouse.up();
    await button("确认材料").click();
    const thumbnailWidth = () => area.locator("img").evaluate((img:HTMLImageElement)=>img.naturalWidth);
    await expect(area).toHaveCount(1);
    await expect.poll(thumbnailWidth).toBeCloseTo(160,-1);
    expect(await page.evaluate(()=>(window as any).scannerStreams.every((s:MediaStream)=>!s.active))).toBe(true);
    await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
    await page.reload();
    await expect.poll(thumbnailWidth).toBeCloseTo(160,-1);
    await page.getByRole("button",{name:"新建演示",exact:true}).click();
    await expect(area).toHaveCount(0);
    await page.getByRole("navigation",{name:"演示草稿"}).getByRole("button").filter({hasText:"扫描纸质培训提纲"}).first().click();
    await expect(area).toHaveCount(1);
    if (view==="home") {
      await page.locator(".demo-send").click();
      await expect(page.locator(".demo-task-compose")).toBeVisible();
    }
  }
});

test("scanner recovers when the camera grants a stream but delivers no frame", async ({ page }) => {
  await open(page, "en");
  await editor(page).fill("Scan a document.");
  await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 24;
    const stream = canvas.captureStream(0);
    (window as Window & { stalledScan?: MediaStream }).stalledScan = stream;
    navigator.mediaDevices.getUserMedia = async () => stream;
  });
  await chip(page, "scanner").click();
  const panel = page.locator(".ic-demo-capture-panel");
  await expect(panel.getByRole("status")).toContainText("Waiting for video");
  await expect(panel.getByRole("button", { name: "Capture", exact: true })).toBeDisabled();
  await expect(page.getByText("The camera connected but sent no frames.",{exact:true})).toBeVisible({ timeout: 8000 });
  await expect(panel.getByRole("button", { name: "Retry" })).toBeEnabled();
  expect(await page.evaluate(() => (window as Window & { stalledScan?: MediaStream })
    .stalledScan?.getVideoTracks()[0]?.readyState)).toBe("ended");

  await page.locator('.ic-live-wb-aux input[type="file"]').setInputFiles({
    name: "scan.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=", "base64"),
  });
  await expect(panel.locator(".ic-scanner-frame img[src]")).toBeVisible();
  await expect(page.locator(".demo-attachments [data-capture-kind=scanner]")).toHaveCount(0);
  let sent = 0;
  await page.route("**/api/workbuddy-demo/generate", route => {
    sent++;
    return route.abort();
  });
  await page.locator(".demo-send").click();
  await expect(page.locator(".demo-toast")).toBeVisible();
  expect(sent).toBe(0);

  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Camera busy", "NotReadableError");
    };
  });
  await panel.getByRole("button", { name: "Retake" }).click();
  await expect(page.getByText("Could not start the camera.",{exact:true})).toBeVisible();
  await expect(panel.locator('.ic-scanner-frame img[alt="scan.png"]')).toBeVisible();
  await panel.getByRole("button", { name: "Confirm materials" }).click();
  await expect(page.locator(".demo-attachments [data-capture-kind=scanner]")).toContainText("scan.png");
});

test("the host system toolbar returns a real screenshot or falls back to the in-page selector", async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", {get: () => false}));
  const requests: unknown[] = [];
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jGAAAAABJRU5ErkJggg==";
  await page.route("**/api/workbuddy-demo/system-capture", async route => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 1) await route.fulfill({json:{ok:true,data:png}});
    else await route.fulfill({status:503,body:""});
  });
  await open(page, "en");
  await editor(page).fill("I will provide a reference screenshot.");
  const trigger = chip(page, "capture");
  await trigger.click();
  await page.getByRole("button",{name:"Screenshot",exact:true}).click();
  await expect(page.locator(".demo-attachments")).toContainText(/Screenshot-.*\.png/);
  expect(requests[0]).toEqual({mode:"screenshot",lang:"en",showTopBar:true});
  await trigger.click();
  await page.getByRole("button",{name:"Screenshot",exact:true}).click();
  const selector = page.getByRole("region",{name:"Screenshot region selector"});
  await expect(selector).toHaveAttribute("data-interactive","true");
  await page.keyboard.press("Escape");
  await expect(selector).toHaveCount(0);
});

test("closing a pending system toolbar ignores its late capture", async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", {get: () => false}));
  let finish!: () => void;
  const blocked = new Promise<void>(resolve => {finish = resolve;});
  await page.route("**/api/workbuddy-demo/system-capture", async route => {
    await blocked;
    await route.fulfill({json:{ok:true,data:"AA=="}}).catch(() => {});
  });
  await open(page, "en");
  await editor(page).fill("I will provide a reference screenshot.");
  await chip(page,"capture").click();
  const requested = page.waitForRequest("**/api/workbuddy-demo/system-capture");
  await page.getByRole("button",{name:"Screenshot",exact:true}).click();
  await requested;
  const aborted = page.waitForEvent("requestfailed", request =>
    request.url().endsWith("/system-capture"));
  await page.keyboard.press("Escape");
  finish();
  await aborted;
  await expect(page.locator(".ic-demo-screen-selector-overlay")).toHaveCount(0);
  await expect(page.locator(".demo-attachments")).toHaveCount(0);
});

// The panel anchors to the full chip, including its border and optional remove button.
const widgetAnchor = (page: any, kind: string) =>
  page.locator(".ic-chip-surface").filter({has: page.locator(`.ic-sentence-token[data-kind="${kind}"]`)}).first();

test("home prompt styles keep widget anchors and current values across modes, reload and results", async ({page}) => {
  await page.goto("/?language=zh");
  await page.route("**/api/workbuddy-demo/generate", route => route.fulfill({
    contentType: "application/x-ndjson",
    body: JSON.stringify({artifact:{id:"styled",kind:"document",title:"Demo",model:"mock",markdown:"# Demo"}})+'\n{"done":true}\n',
  }));
  const prompt = "演讲时长设为10分钟，主题色用蓝色。使用演示设计专家，选择演示文稿制作技能。";
  await editor(page).fill(prompt);
  const home = page.locator(".wb-home");
  const settings = page.locator(".demo-settings > button");
  const duration = chip(page,"duration");
  await expect(home).toHaveAttribute("data-prompt-style","chip");
  await expect(duration).toBeVisible();
  await settings.click();
  await expect(page.getByRole("radio",{name:"Chip"})).toBeChecked();
  for (const [mode,label] of [["blue","蓝色文字"],["bold","加粗文字"]]) {
    await page.getByRole("radio",{name:label}).check();
    await expect(home).toHaveAttribute("data-prompt-style",mode);
    await page.keyboard.press("Escape");
    const panel = page.locator(".demo-widget-wrap");
    for (const kind of ["duration","color","expert"]) {
      const trigger = chip(page,kind);
      await expect(trigger).toBeVisible();
      if (kind === "expert") {
        await expect(page.locator(".demo-capabilities .ic-chip-surface").first()).toHaveCSS("height","32px");
      } else {
        await expect(trigger.locator(".ic-optical-entity,.ic-optical-swatch").first()).toBeHidden();
        await expect(trigger).toHaveCSS("font-weight",mode === "blue" ? "400" : "700");
        if (mode === "blue") await expect(trigger).toHaveCSS("color","rgb(18, 100, 206)");
      }
      const anchor = widgetAnchor(page, kind);
      const initial = (await anchor.boundingBox())!;
      if (mode === "bold") await trigger.press("Enter");
      else await trigger.click();
      await expect(panel).toBeVisible();
      await expect.poll(async () => Math.abs((await panel.boundingBox())!.y - initial.y - initial.height - 8)).toBeLessThan(1);
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      expect(Math.abs((await anchor.boundingBox())!.y - initial.y)).toBeLessThan(1);
    }
    await expect(editor(page)).toHaveAttribute("data-value",prompt);
    if (mode === "blue") await settings.click();
  }
  await duration.click();
  await page.getByRole("button",{name:"增加一分钟"}).click();
  await page.keyboard.press("Escape");
  await expect(duration).toHaveText("11");
  await expect(editor(page)).toContainText("11分钟");
  await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
  await page.reload();
  await expect(home).toHaveAttribute("data-prompt-style","bold");
  await expect(duration).toHaveText("11");
  await expect(editor(page)).toContainText("11分钟");
  await settings.click();
  await page.getByRole("radio",{name:"Chip"}).check();
  await expect(duration.locator(".ic-optical-entity")).toBeVisible();
  await page.getByRole("radio",{name:"蓝色文字"}).check();
  await page.keyboard.press("Escape");
  await page.locator(".demo-send").click();
  await expect(page.locator(".demo-task-compose")).toBeVisible();
  await editor(page).fill(prompt);
  await expect(duration.locator(".ic-optical-entity")).toBeVisible();
});

for (const [language, style, width] of [["zh", "蓝色文字", 1440], ["en", "Bold text", 800], ["en", "Black underline", 1024]] as const) {
  test(`${style} text treatment keeps Agent chips and opens all 13 home widgets`, async ({page}) => {
    const doc = readFileSync(new URL("../docs/workbuddy-demo-scenarios.zh.md", import.meta.url), "utf8");
    const sample = [...doc.matchAll(/```text\n([\s\S]*?)\n```/g)][2][1];
    const controls = listControls().filter(c => c.kind !== "polish");
    await page.setViewportSize({width, height:960});
    await page.goto("/?language="+language);
    await editor(page).fill(sample);
    await expect(page.locator(".demo-capabilities")).toBeVisible();
    await expect(page.locator('[data-preparing="true"]')).toHaveCount(0);
    await page.locator(".demo-settings > button").click();
    await page.getByRole("radio",{name:style}).check();
    await page.keyboard.press("Escape");
    const agents = page.locator(".demo-capabilities .ic-chip-surface");
    await expect(agents).toHaveCount(3);
    for (const surface of await agents.all()) {
      await expect(surface).toHaveCSS("height","32px");
      await expect(surface.locator("img").first()).toBeVisible();
    }
    for (const {kind} of controls) {
      const word = chip(page,kind);
      await expect(word).toBeVisible();
      await word.click();
      const panel = page.locator(".demo-widget-wrap");
      await expect(panel).toBeVisible();
      await expect.poll(async () => {
        const trigger = await widgetAnchor(page, kind).boundingBox();
        const box = await panel.boundingBox();
        if (!trigger || !box) return false;
        return Math.abs(box.y-trigger.y-trigger.height-8)<1 &&
          box.x<=trigger.x+1 && box.x+box.width>=trigger.x && box.x+box.width<=width-15;
      },{message:style+" "+kind}).toBe(true);
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await expect(editor(page)).toHaveAttribute("data-value",sample);
    }
    await page.locator(".demo-capabilities .ic-demo-chip-remove").first().click();
    await expect(agents).toHaveCount(2);
    await expect(editor(page)).toHaveAttribute("data-value",sample);
  });
}

test("suggested duration shows just the editable text while Agent chips keep their close buttons", async ({page}) => {
  await page.goto("/?language=zh");
  await page.getByRole("button", {name:"演示文稿", exact:true}).click();
  const duration = chip(page, "duration");
  const dismiss = editor(page).locator(".ic-demo-chip-remove");
  const agents = page.locator(".demo-capabilities .ic-demo-chip-remove");
  await expect(duration).toHaveText("10分钟");
  await expect(dismiss.first()).toBeVisible();
  await expect(agents).toHaveCount(2);
  for (const style of ["蓝色文字", "加粗文字", "黑色下划线", "Chip"]) {
    await page.locator(".demo-settings > button").click();
    await page.getByRole("radio", {name:style}).check();
    await page.keyboard.press("Escape");
    await expect(editor(page).locator(".ic-demo-chip-remove:visible")).toHaveCount(style === "Chip" ? 1 : 0);
    await expect(agents.first()).toBeVisible();
    if (style === "黑色下划线") {
      await page.reload();
      await expect(page.locator(".wb-home")).toHaveAttribute("data-prompt-style", "underline");
      const label = duration.locator(".ic-demo-chip-label");
      await expect(label).toHaveCSS("text-decoration-line", "underline");
      await expect(label).toHaveCSS("color", "rgb(0, 0, 0)");
      for (const property of ["font-family", "font-size", "font-weight"]) {
        const original = await editor(page).evaluate((el: Element, prop: string) => getComputedStyle(el).getPropertyValue(prop), property);
        await expect(label).toHaveCSS(property, original);
      }
    }
    await duration.click();
    await expect(page.getByRole("button", {name:"增加一分钟"})).toBeVisible();
    await page.keyboard.press("Escape");
  }
});

test("personal history starts at zero and ignores empty composers after switching and reload", async ({page}) => {
  await page.goto("/?language=zh");
  const tasks = page.getByRole("navigation", {name:"演示草稿"});
  const fresh = page.getByRole("button", {name:"新建演示", exact:true});
  const check = async (count:number) => {
    await expect(page.locator(".wb-history > small").last()).toHaveText("任务 ("+count+")");
    await expect(tasks.getByRole("button")).toHaveCount(count);
  };
  await check(0);
  await fresh.click();
  await editor(page).fill("   ");
  await check(0);
  await editor(page).fill("我的初稿");
  await check(1);
  await fresh.click();
  await expect(editor(page)).toHaveAttribute("data-value", "");
  await check(1);
  await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
  await page.reload();
  await check(1);
  await tasks.getByText("我的初稿").click();
  await editor(page).fill("");
  await check(0);
});

test("sidebar samples keep editable prompts separate from personal tasks and Live Edit", async ({page}) => {
  await page.goto("/?language=zh");
  const samples = page.getByRole("navigation", {name:"示例任务"});
  const personal = page.getByRole("navigation", {name:"演示草稿"});
  const styles = samples.getByRole("button", {name:"文本样式对比"});
  const full = samples.getByRole("button", {name:"新任务 · Prompt 转 Chip"});
  await expect(samples.getByRole("button")).toHaveCount(2);
  await expect(styles).toHaveCount(0);
  await expect(page.locator(".wb-sidebar nav svg, .wb-history-item svg")).toHaveCount(0);
  await expect(editor(page)).toHaveAttribute("data-value", "");
  await editor(page).fill("保留我的个人草稿");
  await full.click();
  const text = await editor(page).getAttribute("data-value");
  expect(text).toContain("简短的演讲报告");
  await expect(editor(page).locator('[data-kind=color]')).toHaveCount(3);
  await chip(page,"duration").click();
  await expect(page.locator(".demo-widget-wrap")).toBeVisible();
  await page.keyboard.press("Escape");
  for (const kind of ["color","duration","document","scanner","photo","sketch","capture","expert","skills"])
    await expect(chip(page,kind)).toBeVisible();
  await expect(samples.getByRole("button",{name:"生成推广海报"})).toHaveCount(0);
  await editor(page).fill("我的对比文案，时长15分钟。");
  await samples.getByRole("button",{name:"编辑产品演示 PPT"}).click();
  await expect(page.locator(".ld-paper-host .ld-paper")).toHaveAttribute("data-page","cover");
  await page.reload();
  await expect(samples.getByRole("button")).toHaveCount(2);
  await full.click();
  await expect(editor(page)).toHaveAttribute("data-value", "我的对比文案，时长15分钟。");
  await page.route("**/api/workbuddy-demo/generate", route => route.fulfill({
    contentType:"application/x-ndjson", body:'{"artifact":{"id":"test","kind":"document","title":"Demo","model":"mock","markdown":"Demo"}}\n{"done":true}\n',
  }));
  await page.locator(".demo-send").click();
  await expect(personal.getByText(/我的对比文案/)).toBeVisible();
  await full.click();
  await expect(editor(page)).toHaveAttribute("data-value", text!);
  await personal.getByText("保留我的个人草稿").click();
  await expect(editor(page)).toHaveAttribute("data-value", "保留我的个人草稿");
  await page.getByRole("button",{name:"搜索任务",exact:true}).click();
  await page.getByLabel("搜索演示草稿").fill("简短的演讲报告");
  await expect(samples.getByRole("button")).toHaveCount(1);
  await expect(full).toBeVisible();
  await page.getByRole("button",{name:"清理演示",exact:true}).click();
  await page.getByRole("button",{name:"清理演示数据",exact:true}).click();
  await expect(samples.getByRole("button")).toHaveCount(2);
  await expect(personal.getByRole("button")).toHaveCount(0);
  await expect(page.locator(".wb-history > small").last()).toHaveText("任务 (0)");
  await expect(editor(page)).toHaveAttribute("data-value", "");
});
