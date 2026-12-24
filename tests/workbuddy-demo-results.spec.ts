import { test, expect, type Page, type Route } from "@playwright/test";
import { mockEditModel } from "./fixtures/edit-model";
test.beforeEach(mockEditModel);
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const editor = (page: Page) =>
  page.getByRole("textbox", { name: "小艺Work 任务输入", exact: true });
const send = (page: Page) =>
  page.getByRole("button", { name: "发送请求", exact: true }).click();
function artifacts(body: any) {
  return [
    {
      id: "slides-result",
      title: "产品发布演示",
      kind: "slides",
      model: "mock-text",
      deck: {
        schemaVersion: 1,
        id: "deck",
        title: "产品发布演示",
        assets: body.sources.map((s: any) => s.asset),
        input: { text: body.text, parameters: body.parameters },
        layoutNotes: "",
        model: "mock-text",
        pages: ["新品亮相", "产品价值"].map((title, i) => ({
          id: "page-" + i,
          label: i ? "产品价值" : "封面",
          title,
          body: "虚构产品，为团队节省时间。",
          notes: "讲稿 " + i,
          layout: "cover",
          background: "#FFFFFF",
          primary: "#146C64",
          textColor: "#222222",
          photoIds: [],
          imageFit: "contain",
        })),
      },
    },
    {
      id: "document-result",
      title: "发布方案",
      kind: "document",
      model: "mock-text",
      markdown:
        "# 发布方案\n\n这是虚构产品的方案。\n\n## 下一步\n\n准备发布材料。",
    },
    {
      id: "image-result",
      title: "发布海报",
      kind: "image",
      model: "mock-image",
      mime: "image/png",
      data: png,
    },
  ];
}
async function result(route: Route, kinds = ["slides", "document", "image"]) {
  const body = route.request().postDataJSON();
  await route.fulfill({
    contentType: "application/x-ndjson",
    body:
      [
        { stage: "生成内容" },
        ...artifacts(body)
          .filter((a) => kinds.includes(a.kind))
          .map((artifact) => ({ artifact })),
        { done: true },
      ]
        .map((e) => JSON.stringify(e))
        .join("\n") + "\n",
  });
}
async function returnToResults(page: Page) {
  await expect(page.locator(".ld-paper-host section h1")).toBeVisible();
  await page.getByRole("button", { name:"返回任务成果" }).click();
}
test("Send opens Live and returns to tablet task/results layout; slides, document and image edit, undo, playback, download and refresh", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/workbuddy-demo/generate", async (route) => {
    calls++;
    await result(route);
  });
  await page.goto("/");
  await editor(page).fill(
    "制作两页产品发布 PPT、一份发布方案和一张海报，主题色用绿色。",
  );
  await send(page);
  await returnToResults(page);
  await expect(page.locator(".wb-task-layout")).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "打开 发布海报" }),
  ).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "成果预览", exact: true }),
  ).toBeVisible();
  await expect(editor(page)).toHaveAttribute("data-value", "");
  await page.getByRole("button",{name:"Live Edit", exact:true}).click();
  const title=page.locator(".ld-paper-host h1");
  await title.click();
  const edit=page.getByRole("textbox",{name:"PPT 修改要求"});
  await edit.fill("改为新的产品标题");
  await edit.press("Enter");
  await expect(title).toHaveText("新的产品标题");
  await page.getByRole("button",{name:"撤销第1页主标题"}).click();
  await expect(title).toHaveText("新品亮相");
  await page.getByRole("button",{name:"重做第1页主标题"}).click();
  await expect(title).toHaveText("新的产品标题");
  await page.getByRole("button", { name: "放映", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "演示文稿放映" }),
  ).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("dialog")).toContainText("产品价值");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const htmlDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载 HTML" }).click();
  await returnToResults(page);
  expect((await htmlDownload).suggestedFilename()).toMatch(/\.html$/);
  await page.getByRole("tab", { name: "发布方案", exact: true }).click();
  const doc = page.locator(".wb-markdown-direct");
  await doc.locator("h1").hover();
  await expect(doc.locator(".artifact-hover-label")).toHaveText("主标题");
  await doc.locator("p").first().hover();
  await expect(doc.locator(".artifact-hover-label")).toHaveText("正文 1");
  await page.getByRole("button", { name: "编辑 Markdown" }).click();
  await page
    .getByRole("textbox", { name: "Markdown 源文档" })
    .fill("# 修改后的方案\n\n这是编辑后的内容。");
  const mdDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载成果" }).click();
  expect((await mdDownload).suggestedFilename()).toMatch(/\.md$/);
  await page.getByRole("tab", { name: "发布海报", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "发布海报", exact: true }),
  ).toBeVisible();
  await page.locator(".demo-generated-image img").hover();
  await expect(page.locator(".demo-generated-image .artifact-hover-label")).toHaveText("图片");
  const imageDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载成果" }).click();
  expect((await imageDownload).suggestedFilename()).toMatch(/\.png$/);
  await page.getByRole("tab", { name: "产品发布演示", exact: true }).click();
  await page.screenshot({
    path: "artifacts/workbuddy-demo/evidence/generated-desktop.png",
  });
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByRole("button", { name: "Live Edit" })).toBeInViewport();
  await expect(
    page.getByRole("button", { name: "开始语音输入", exact: true }),
  ).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "artifacts/workbuddy-demo/evidence/generated-tablet.png",
  });
  // The accepted chip still toggles below itself in the task composer.
  await editor(page).fill("追问补充，主题色用绿色。");
  await page.locator(".ic-sentence-token[data-kind=color]").click();
  await expect(
    page.getByRole("button", { name: "确认", exact: true }),
  ).toBeInViewport();
  const chip = (await page.locator('.ic-chip-surface:has(.ic-sentence-token[data-kind="color"])').boundingBox())!,
    widget = (await page.locator(".demo-widget-wrap").boundingBox())!;
  expect(Math.abs(widget.y - chip.y - chip.height - 8)).toBeLessThan(2);
  await page.getByRole("button", { name: "关闭辅助输入" }).click();
  await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
  await page.reload();
  await expect(title).toHaveText("新的产品标题");
  await returnToResults(page);
  await page.getByRole("tab", { name: "发布方案", exact: true }).click();
  await expect(
    page.getByRole("complementary", { name: "成果预览", exact: true }),
  ).toContainText("修改后的方案");
  expect(calls).toBe(1);
});
test("running results remain with original draft, Stop suppresses late result, retry is explicit", async ({
  page,
}) => {
  let release!: () => void,
    calls = 0;
  const delayed = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/workbuddy-demo/generate", async (route) => {
    calls++;
    if (calls === 1) await delayed;
    await result(route, ["document"]).catch(() => {});
  });
  await page.goto("/");
  await editor(page).fill("写一份原任务文档");
  await send(page);
  await expect(page.getByRole("button", { name: "停止生成" })).toBeVisible();
  await page.getByRole("button", { name: "新建演示", exact: true }).click();
  await editor(page).fill("另一个草稿");
  release();
  await expect(
    page.getByRole("complementary", { name: "成果预览", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "演示草稿" })
    .getByRole("button", { name: /写一份原任务文档/ })
    .click();
  await expect(
    page.getByRole("button", { name: "打开 发布方案" }),
  ).toBeVisible();
  expect(calls).toBe(1);
  await page.route("**/api/workbuddy-demo/generate", async (route) => {
    await new Promise((r) => setTimeout(r, 800));
    await result(route, ["image"]).catch(() => {});
  });
  await editor(page).fill("生成一张图片");
  await send(page);
  await page.getByRole("button", { name: "停止生成" }).click();
  await expect(page.getByRole("alert")).toContainText("生成已停止");
  await expect(page.getByRole("button", { name: "重试生成" })).toBeVisible();
  await page.waitForTimeout(950);
  await expect(page.getByRole("button", { name: "打开 发布海报" })).toHaveCount(
    0,
  );
  await page.route("**/api/workbuddy-demo/generate", (route) =>
    result(route, ["image"]),
  );
  await page.getByRole("button", { name: "重试生成" }).click();
  await expect(
    page.getByRole("button", { name: "打开 发布海报" }),
  ).toBeVisible();
  await expect(editor(page)).toHaveAttribute("data-value", "");
});
test("failure, partial success and interrupted refresh retain materials, outputs and original request without replay", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/workbuddy-demo/generate", async (route) => {
    calls++;
    const [artifact] = artifacts(route.request().postDataJSON()).filter(
      (a) => a.kind === "document",
    );
    await route.fulfill({
      contentType: "application/x-ndjson",
      body:
        JSON.stringify({ artifact }) +
        "\n" +
        JSON.stringify({ error: "图片生成配额不足，请重试" }) +
        "\n",
    });
  });
  await page.goto("/");
  await editor(page).fill("写方案并生成海报");
  await send(page);
  await expect(page.getByRole("alert")).toContainText("配额不足");
  await expect(
    page.getByRole("button", { name: "打开 发布方案" }),
  ).toBeVisible();
  await editor(page).fill("还没发送的修改");
  await expect(page.getByRole("region", { name: "发送的请求" })).toContainText(
    "写方案并生成海报",
  );
  await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("配额不足");
  expect(calls).toBe(1);
  await page.route("**/api/workbuddy-demo/generate", async (route) => {
    calls++;
    await new Promise((r) => setTimeout(r, 2000));
    await route.abort().catch(() => {});
  });
  await send(page);
  await expect(page.getByRole("button", { name: "停止生成" })).toBeVisible();
  await expect(page.getByLabel("保存状态")).toHaveText("保存在这台电脑");
  await expect.poll(() => calls).toBe(2);
  await page.reload();
  await expect(
    page.getByRole("alert").filter({ hasText: "上次生成已中断" }),
  ).toBeVisible();
  expect(calls).toBe(2);
  await expect(editor(page)).toHaveAttribute("data-value", "");
  await expect(page.getByRole("region", { name: "发送的请求" })).toContainText(
    "还没发送的修改",
  );
});
test("unsupported attachments fail before network submission and can be removed from retained draft", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/workbuddy-demo/generate", async (route) => {
    calls++;
    await result(route, ["document"]);
  });
  await page.goto("/");
  await editor(page).fill("参考本地文件写一份方案");
  await page.locator(".ic-sentence-token[data-kind=document]").click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "选择本地文件" }).click();
  await (
    await chooser
  ).setFiles({
    name: "unsupported.docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from("fictional unsupported file"),
  });
  await page.getByRole("button", { name: "关闭辅助输入" }).click();
  await send(page);
  await expect(page.getByRole("alert")).toContainText("支持 PDF");
  expect(calls).toBe(0);
  await expect(page.locator(".demo-request-materials")).toContainText(
    "unsupported.docx",
  );
});

test('English result workspace translates controls without rewriting authored content', async ({page}) => {
  await page.addInitScript(()=>localStorage.setItem('workbuddy-standalone-demo:language','en'));
  await page.route('**/api/workbuddy-demo/generate',route=>{
    const outputs=artifacts(route.request().postDataJSON());
    outputs[0].title='Product launch';
    return route.fulfill({contentType:'application/x-ndjson',body:[...outputs.map(artifact=>({artifact})),{done:true}].map(e=>JSON.stringify(e)).join('\n')+'\n'});
  });
  await page.goto('/');
  await page.getByRole('textbox',{name:'Xiaoyi Work task input',exact:true}).fill('Create an English product presentation with a blue theme.');
  await page.getByRole('button',{name:'Send request',exact:true}).click();
  await returnToResults(page);
  // Reopen the same saved fixture in its pre-Live format, to verify legacy editing.
  await expect(page.locator('.demo-save-state')).not.toContainText(/Saving|正在保存/);
  await page.evaluate(()=>new Promise<void>((resolve,reject)=>{
    const db=indexedDB.open("workbuddy-standalone-demo-v1");
    db.onsuccess=()=>{
      const tx=db.result.transaction("state","readwrite"), store=tx.objectStore("state");
      const read=store.get("current");
      read.onsuccess=()=>{
        const saved=read.result;
        const draft=saved.drafts.find((d:any)=>d.id===saved.active);
        delete draft.requests[0].artifacts[0].liveDeck;
        store.put(saved,"current");
      };
      tx.oncomplete=()=>{db.result.close();resolve()};
      tx.onabort=()=>reject(tx.error);
    };
    db.onerror=()=>reject(db.error);
  }));
  await page.reload();
  await expect(page.getByRole('button',{name:'Download result'})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Slide title',exact:true})).toHaveText('新品亮相');
  await page.screenshot({path:'artifacts/workbuddy-demo/evidence/english-results.png'});
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByRole('combobox',{name:'Interface and speech language'}).selectOption('zh-CN');
  await page.getByRole('button',{name:'关闭设置'}).click();
  await expect(page.getByRole('textbox',{name:'网页幻灯片标题',exact:true})).toHaveText('新品亮相');
  await expect(page.getByRole('button',{name:'下载成果'})).toBeVisible();
  const title = page.getByRole("textbox", {
    name: "网页幻灯片标题",
    exact: true,
  });
  await title.fill("新的产品标题");
  await title.blur();
  await expect(title).toHaveText("新的产品标题");
  await page.getByRole("button", { name: "撤销成果编辑" }).click();
  await expect(title).toHaveText("新品亮相");
  await page.getByRole("button", { name: "重做成果编辑" }).click();
  await expect(title).toHaveText("新的产品标题");
  await page.getByRole("button", { name: "页面设置", exact: true }).click();
  await page.getByRole("combobox", { name: "页面布局" }).selectOption("cards");

});

for (const size of [{width:1440,height:960},{width:1280,height:800},{width:1024,height:768}]) {
  for (const language of ['zh-CN','en']) {
    test(`Xiaoyi visual contract ${size.width}x${size.height} ${language}`, async ({page}) => {
      await page.setViewportSize(size);
      await page.addInitScript(lang => localStorage.setItem('workbuddy-standalone-demo:language',lang),language);
      const external: string[] = [];
      page.on('request',request => {if(/huawei|dbankcdn/.test(request.url()))external.push(request.url());});
      await page.route('**/api/workbuddy-demo/generate',route => result(route));
      await page.goto('/');
      await expect(page.locator('.wb-home h1')).toBeInViewport();
      await expect(page).toHaveTitle(language==='en'?'Xiaoyi Work · Multimodal input':'小艺Work · 多模态输入');
      await expect(page.locator('.wb-scenes button')).toHaveCount(3);
      await expect(page.locator('.wb-modes, .wb-home-suggestions')).toHaveCount(0);
      for (const image of await page.locator('.xiaoyi-brand img, .xiaoyi-mascot img').all()) {
        await expect(image).toBeVisible();
        expect(await image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      }
      await page.screenshot({path:`artifacts/workbuddy-demo/evidence/xiaoyi-home-${size.width}-${language}.png`});
      const input=page.locator('.wb-sentence-composer');
      // Authored WorkBuddy wording must survive brand and language changes.
      const authored='WorkBuddy archive: 主题色用红色，字体用黑色。';
      await input.fill(authored);
      await page.locator('.demo-settings > button').click();
      await expect(page.locator('.demo-settings section')).toBeInViewport();
      const settings=(await page.locator('.demo-settings section').boundingBox())!;
      expect(settings.x+settings.width).toBeLessThanOrEqual(size.width);
      await page.screenshot({path:`artifacts/workbuddy-demo/evidence/xiaoyi-settings-${size.width}-${language}.png`});
      await page.locator('.demo-settings header button').click();
      await page.locator('.ic-sentence-token[data-kind=color]').first().click();
      const hex=page.locator('.ic-agent-color-bottom input');
      await hex.fill('#A51124');
      await page.locator('.ic-agent-color-body .ic-footer-confirm').click();
      await expect(input).toContainText('#A51124');
      await page.locator('.demo-add > button').click();
      const chooser=page.waitForEvent('filechooser');
      await page.locator('.demo-add-menu button').first().click();
      await (await chooser).setFiles({name:'reference.txt',mimeType:'text/plain',buffer:Buffer.from('Fictional material')});
      await expect(page.locator('.demo-attachments')).toContainText('reference.txt');
      await page.locator('.ic-sentence-token[data-kind=color]').first().click();
      await expect(page.locator('.ic-agent-color-body .ic-footer-confirm')).toBeInViewport();
      const chip=(await page.locator('.ic-chip-surface').first().boundingBox())!;
      const panel=(await page.locator('.demo-widget-wrap').boundingBox())!;
      expect(Math.abs(panel.x-chip.x)).toBeLessThan(1);
      expect(Math.abs(panel.y-chip.y-chip.height-8)).toBeLessThan(1);
      await page.screenshot({path:`artifacts/workbuddy-demo/evidence/xiaoyi-widget-${size.width}-${language}.png`});
      await page.locator('.ic-agent-color-body .ic-footer-confirm').click();
      await page.locator('.demo-send').click();
      await returnToResults(page);
      await expect(page.locator('.wb-task-layout')).toBeVisible();
      await expect(page.getByRole('tab')).toHaveCount(3);
      await expect(page.locator('.wb-task-chat .wb-message.assistant')).toContainText(language==='en'?'Xiaoyi Work':'小艺Work');
      await expect(page.locator('.demo-voice')).toBeInViewport();
      await page.locator('.demo-settings > button').click();
      await expect(page.locator('.demo-settings section')).toBeInViewport();
      await page.locator('.demo-settings header button').click();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:`artifacts/workbuddy-demo/evidence/xiaoyi-results-${size.width}-${language}.png`});
      await expect(page.locator('.demo-save-state')).not.toContainText(/Saving|正在保存/);
      await page.reload();
      await returnToResults(page);
      await expect(page.locator('.wb-task-layout')).toBeVisible();
      await expect(page.locator('.wb-sentence-composer')).toHaveAttribute('data-value', '');
      await expect(page.locator('.wb-task-chat .wb-message.user')).toContainText('WorkBuddy archive');
      await expect(page.locator('.demo-request-materials')).toContainText('reference.txt');
      // The fixture artifact's authored green stays green after the interface becomes violet.
      await expect(page.locator('.ld-results-preview [data-role=eyebrow]').first()).toHaveCSS('color','rgb(20, 108, 100)');
      expect(external).toEqual([]);
    });
  }
}

test('result composer keeps Agent capabilities and microphone reachable in both languages and all sizes',async({page})=>{
 await page.route('**/api/workbuddy-demo/generate',r=>result(r));
 await page.goto('/');
 await editor(page).fill('介绍今年要发布的产品。');
 await send(page);await returnToResults(page);await expect(page.getByRole('tab')).toHaveCount(3);
 await editor(page).fill('介绍今年要发布的产品。');
 for(const lang of ['zh-CN','en']){
  await page.locator('.demo-settings > button').click();await page.locator('.demo-settings select').selectOption(lang);await page.locator('.demo-settings header button').click();
  for(const size of [{width:1440,height:960},{width:1280,height:800},{width:1024,height:768}]){
   await page.setViewportSize(size);
   await expect(page.locator('.demo-capabilities .ic-sentence-token').first()).toBeEnabled();
   await expect(page.locator('.demo-task-compose .demo-capabilities')).toBeInViewport();
   await expect(page.locator('.demo-voice')).toBeInViewport();
   await expect(page.locator('.demo-send')).toBeInViewport();
   await expect(page.locator('.demo-capabilities .ic-sentence-token').last()).toBeInViewport();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.screenshot({path:`artifacts/workbuddy-demo/evidence/capabilities-results-${size.width}-${lang}.png`});
  }
 }
});

test("result composer edits the hovered document and image names locally, without generating again", async ({page})=>{
  let calls=0;
  await page.route("**/api/workbuddy-demo/generate",async route=>{
    calls++;
    await result(route,["document","image"]);
  });
  await page.goto("/");
  const submit=async (text:string)=>{
    await editor(page).fill(text);
    await send(page);
  };
  await submit("生成一份发布方案和海报");
  const doc=page.locator(".wb-markdown-direct");
  await expect(doc.locator("h1")).toBeVisible();
  await doc.locator("p").last().hover();
  const name=await doc.locator(".artifact-hover-label").innerText();
  expect(name).toBe("正文 2");
  await submit(name+"改成红色、微软雅黑");
  const body=doc.locator("p").last();
  await expect(body).toHaveCSS("color","rgb(201, 42, 42)");
  await expect(body).toHaveCSS("font-family",/Microsoft YaHei/);
  await submit("第二段正文改为发布会准备");
  await expect(body).toHaveText("发布会准备");
  await submit("删除正文 1");
  await expect(doc.locator("p")).toHaveCount(1);
  await expect(body).toHaveCSS("color","rgb(201, 42, 42)");
  const undo = page.getByRole("button",{name:"撤销成果编辑"});
  await undo.click();
  await expect(doc.locator("p")).toHaveCount(2);
  await page.getByRole("tab",{name:"发布海报",exact:true}).click();
  await submit("图片改为蓝色");
  const image=page.locator(".demo-generated-image [data-artifact-part=image]");
  await expect(image).toBeVisible();
  await expect(page.locator(".demo-generated-image canvas")).toHaveJSProperty("width",1);
  await submit("删除图片");
  await expect(image).toHaveCount(0);
  await undo.click();
  await expect(image).toBeVisible();
  const picker=page.waitForEvent("filechooser");
  await submit("替换图片");
  await (await picker).setFiles({name:"art.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
  await expect(page.locator(".demo-generated-image img")).toBeVisible();
  expect(calls).toBe(1);
});

test("document pointer, dictation and typed labels share block IDs through deletion, undo and reload", async ({page})=>{
  let calls = 0;
  await page.route("**/api/workbuddy-demo/generate", async route => {
    calls++;
    await result(route,["document"]);
  });
  await page.addInitScript(() => {
    const w = window as any;
    w.SpeechRecognition = class {
      onstart = () => {};
      onend = () => {};
      start(){ w.engine = this; this.onstart(); }
      stop(){ this.onend(); }
      abort(){}
    };
  });
  await page.goto("/");
  const submit = async (text:string) => { await editor(page).fill(text); await send(page); };
  await submit("写一份发布方案");
  const doc = page.locator(".wb-markdown-direct");
  const first = doc.locator("p").first(), last = doc.locator("p").last();
  await last.hover();
  const badge = doc.locator(".artifact-hover-label");
  await expect(badge).toHaveText("正文 2");
  const id = await last.getAttribute("data-target");
  expect(id).toBeTruthy();
  await submit(await badge.innerText());
  await expect(last).toHaveAttribute("data-located","true");
  const start = async () => page.getByRole("button",{name:"开始语音输入",exact:true}).click();
  const speak = async (text:string) => {
    await page.evaluate(t=>(window as any).engine.onresult({results:[{0:{transcript:t},isFinal:true}]}),text);
    await page.getByRole("button",{name:"停止语音输入",exact:true}).click();
    await send(page);
  };
  await start();
  await first.hover();
  await page.evaluate(()=>(window as any).engine.onspeechstart());
  await last.hover();
  await speak("把这个改成开场文字");
  await expect(first).toHaveText("开场文字");
  await start();
  await first.hover();
  await speak("第二段正文改成蓝色");
  await expect(last).toHaveCSS("color","rgb(40, 120, 212)");
  await submit("删除正文 1");
  await expect(doc.locator("p")).toHaveCount(1);
  await last.hover();
  await expect(badge).toHaveText("正文");
  await expect(last).toHaveAttribute("data-target",id!);
  await page.getByRole("button",{name:"撤销成果编辑"}).click();
  await expect(doc.locator("p")).toHaveCount(2);
  await page.reload();
  await expect(last).toHaveAttribute("data-target",id!);
  await expect(last).toHaveAttribute("data-artifact-label","正文 2");
  await expect(last).toHaveCSS("color","rgb(40, 120, 212)");
  expect(calls).toBe(1);
});

test("a pending document command stays with its original block after a source reorder", async ({page})=>{
  await page.route("**/api/workbuddy-demo/generate", route=>result(route,["document"]));
  await page.goto("/");
  await editor(page).fill("写一份发布方案");
  await send(page);
  const doc = page.locator(".wb-markdown-direct");
  const second = doc.locator("p").last();
  await expect(second).toHaveAttribute("data-artifact-label","正文 2");
  const id = await second.getAttribute("data-target");
  await editor(page).fill("正文 2 改成蓝色");
  await page.getByRole("button",{name:"编辑 Markdown"}).click();
  await page.getByRole("textbox",{name:"Markdown 源文档"}).fill("# 发布方案\n\n准备发布材料。\n\n## 下一步\n\n这是虚构产品的方案。");
  await page.getByRole("button",{name:"返回文档"}).click();
  const original = doc.locator("p").first();
  await expect(original).toHaveAttribute("data-target",id!);
  await send(page);
  await expect(original).toHaveCSS("color","rgb(40, 120, 212)");
  await expect(second).not.toHaveCSS("color","rgb(40, 120, 212)");
});

test("GPT document rewrite uses the existing object ID and undo without a second generation",async({page})=>{
  let generations=0;
  await page.route("**/api/workbuddy-demo/generate",route=>{generations++;return result(route,["document"])});
  await page.route("**/api/workbuddy-demo/interpret",async route=>{
    const request=route.request().postDataJSON();
    expect(request.artifact).toBe("document");
    const target=request.targets.findIndex((t:any)=>t.label==="正文 2");
    await route.fulfill({json:{route:"edit",actions:[{target,kind:"text",value:"备齐材料"}]}});
  });
  await page.goto("/");
  await editor(page).fill("生成一份发布方案");
  await send(page);
  const last=page.locator(".wb-markdown-direct p").last();
  await expect(last).toHaveText("准备发布材料。");
  const id=await last.getAttribute("data-target");
  await editor(page).fill("请把最后一段压缩到四个字以内");
  await send(page);
  await expect(last).toHaveText("备齐材料");
  await expect(last).toHaveAttribute("data-target",id!);
  await page.getByRole("button",{name:"撤销成果编辑"}).click();
  await expect(last).toHaveText("准备发布材料。");
  expect(generations).toBe(1);
});

test("video sheet uses current results, isolates clip changes and exports a playable MP4", async ({page})=>{
  await page.route("**/api/workbuddy-demo/generate",route=>result(route));
  await page.goto("/");
  await editor(page).fill("制作两页产品发布 PPT、一份发布方案和一张海报");
  await send(page);
  const open=async()=>{
    await page.getByRole("button",{name:"播放与导出"}).click();
    const d=page.getByRole("dialog",{name:"生成讲解视频"});
    await expect(d.locator(".vx-player canvas")).toBeVisible();
    return d;
  };
  const sheet=await open();
  await expect(sheet.getByLabel("选择片段")).toContainText("新品亮相");
  await sheet.getByLabel("文字标注").fill("现场介绍");
  await sheet.getByRole("button",{name:"聚光"}).click();
  await sheet.getByLabel("下一片段").click();
  await expect(sheet.getByLabel("文字标注")).toHaveValue("");
  await sheet.getByLabel("上一片段").click();
  await expect(sheet.getByLabel("文字标注")).toHaveValue("现场介绍");
  await sheet.getByRole("button",{name:"播放",exact:true}).click();
  await expect(sheet.getByRole("button",{name:"暂停"})).toBeVisible();
  await sheet.getByLabel("暂停").click();
  await sheet.getByLabel("全屏预览").click();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).not.toBeVisible();
  await expect(page.locator(".ld-paper-host h1")).toHaveText("新品亮相");
  await returnToResults(page);
  await open();
  await page.keyboard.press("Escape");
  await page.getByRole("tab",{name:"发布方案"}).click();
  await open();
  await expect(sheet.getByLabel("高亮对象")).toContainText("正文");
  await sheet.getByLabel("文件名").fill("讲解");
  await sheet.getByLabel("片段时长",{exact:true}).fill("2");
  await sheet.getByRole("switch",{name:"同步字幕"}).click();
  await expect(sheet.getByLabel("片段字幕")).toBeDisabled();
  const [file]=await Promise.all([page.waitForEvent("download"),sheet.getByRole("button",{name:"导出视频"}).click()]);
  expect(file.suggestedFilename()).toBe("讲解.mp4");
  const {readFile}=await import("node:fs/promises");
  const bytes=await readFile(await file.path());
  expect(bytes.toString("ascii",4,8)).toBe("ftyp");
  const info=await page.evaluate(async base64=>{
    const v=document.createElement("video");
    v.src="data:video/mp4;base64,"+base64;
    await new Promise((resolve,reject)=>{v.onloadeddata=resolve;v.onerror=reject});
    return [v.videoWidth,v.videoHeight,v.duration];
  },bytes.toString("base64"));
  expect(info).toEqual([1280,720,2]);
  await page.keyboard.press("Escape");
  await page.getByRole("tab",{name:"发布海报"}).click();
  await open();
  await expect(sheet.getByLabel("高亮对象")).toContainText("图片");
});

for (const [task, width] of [["编辑产品演示 PPT",1280],["编辑海底捞订餐小程序",720]] as const) {
  test("video sheet from "+task+" supports narrow windows and cancel",async({page})=>{
    await page.goto("/");
    await page.getByText(task,{exact:true}).first().click();
    await page.locator(".ld-header .vx-launch").click();
    const dialog=page.locator(".vx-dialog");
    await expect(dialog.locator(".vx-player canvas")).toHaveAttribute("width",String(width));
    for(const w of [1440,810,540,375]){
      await page.setViewportSize({width:w,height:768});
      expect(await dialog.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
      await expect(dialog.getByRole("button",{name:"导出视频"})).toBeInViewport();
    }
    await dialog.locator(".vx-save").click();
    await dialog.getByRole("button",{name:"停止导出"}).click();
    await expect(dialog.locator(".vx-save")).toBeEnabled();
    await dialog.getByRole("button",{name:"取消"}).click();
    await expect(dialog).toHaveCount(0);
  });
}
