import {test,expect,type Page} from '@playwright/test';
import {controlKinds} from '../src/types';
import {definition} from '../example/choices';
async function open(page:Page,kind:string){
  if(kind==='web-search')await page.route('**/__web-search/search',route=>route.abort());
  await page.goto('/#/'+kind);
  await page.locator('.ic-sentence-token').first().click();
  await expect(page.locator('.input-controls-popover')).toBeVisible();
}
for(const kind of controlKinds)test(kind+' semantic states, keyboard, disabled, reset and isolated second instance',async({page})=>{
 if(kind==='web-search')await page.route('**/__web-search/search',route=>route.abort());
 await page.goto('/#/'+kind);const token=page.locator('.ic-sentence-token').first();
 await expect(token).toHaveAttribute('data-semantic-state','needs-input');await expect(token.locator('.ic-chip-needs-plus')).toBeVisible();
 await expect(page.locator('.ic-optical-dash rect').first()).toHaveAttribute('stroke-dasharray','4 3.2');
 await page.getByLabel('Semantic state',{exact:true}).selectOption('ambiguous-recommendation');await page.getByLabel('Origin',{exact:true}).selectOption('recommended');await expect(token.locator('.ic-demo-chip-smart')).toBeVisible();
 await token.focus();await page.keyboard.press('Enter');await expect(page.locator('.input-controls-popover')).toHaveCount(1);await page.keyboard.press('Escape');await expect(page.locator('.input-controls-popover')).toHaveCount(0);await expect(token).toBeFocused();
 await page.locator('.ic-demo-chip-remove').focus();await page.keyboard.press('Enter');await expect(page.locator('.input-controls-popover')).toHaveCount(0);await page.getByRole('button',{name:'Restore entry'}).click();
 await page.getByLabel('Semantic state',{exact:true}).selectOption('default-selected');await expect(token.locator('.ic-demo-chip-smart')).toHaveCount(0);await expect(page.locator('.ic-demo-chip-remove')).toHaveCount(1);
 await token.click();
 if(kind==='sketch'||kind==='web-search') await page.keyboard.press('Escape');
 await page.locator('.ic-sentence-token').nth(1).click();await expect(page.locator('.input-controls-popover')).toHaveCount(1);await expect(page.getByRole('spinbutton')).toHaveValue('5');
 await page.getByRole('button',{name:'Increase by one minute'}).click();await page.keyboard.press('Escape');await token.click();
 if(kind==='duration')await expect(page.getByRole('spinbutton')).toHaveValue('10');
 if(kind==='sketch'||kind==='web-search') await page.keyboard.press('Escape');
 await page.getByLabel('Disabled',{exact:true}).check();await expect(token).toBeDisabled();await expect(page.locator('.input-controls-popover')).toHaveCount(0);
 await page.getByLabel('Disabled',{exact:true}).uncheck();await page.getByLabel('Loading',{exact:true}).check();await expect(page.locator('[aria-busy="true"]')).toBeVisible();await expect(token).toBeDisabled();
 await page.getByRole('button',{name:'Reset',exact:true}).click();await expect(token).toHaveAttribute('data-semantic-state','needs-input');
});
test('duration and independent color values are controlled; opening never changes blue',async({page})=>{
 await open(page,'duration');await page.getByRole('spinbutton').fill('23');await page.getByRole('button',{name:'Confirm',exact:true}).click();await expect(page.locator('.ic-sentence-token').first()).toContainText('23');
 await open(page,'color');await expect(page.locator('.ic-agent-color-bottom input')).toHaveValue('#356FE4');const initial=await page.getByTestId('current-value').innerText();await page.getByRole('button',{name:'Close panel'}).click();expect(await page.getByTestId('current-value').innerText()).toBe(initial);
 await page.locator('.ic-sentence-token').first().click();await page.locator('.ic-agent-color-presets button').last().click();await expect(page.getByTestId('current-value')).not.toContainText('"color": "#356FE4"');
});
for(const kind of ['font','palette','expert','skills','connectors','formats'] as const)test(kind+' actual choices, search, selection and confirmation',async({page})=>{
 await open(page,kind);const options=page.locator('.ic-demo-control-option');await options.first().click();await expect(options.first()).toHaveAttribute('aria-pressed','true');
 if(definition(kind).multiple){await options.nth(1).click();await expect(options.nth(1)).toHaveAttribute('aria-pressed','true');await expect(options.first()).toHaveAttribute('aria-pressed','true');}
 if(kind==='expert'){await options.nth(1).click();await expect(options.first()).toHaveAttribute('aria-pressed','false');await page.getByLabel('Search options').fill('no-such-person');await expect(page.getByText('No matches. Try another keyword.')).toBeVisible();await page.getByLabel('Search options').fill('');}
 await page.getByRole('button',{name:'Confirm',exact:true}).click();await expect(page.locator('.input-controls-popover')).toHaveCount(0);await expect(page.locator('.ic-sentence-token').first()).toHaveAttribute('data-semantic-state','default-selected');
});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
test('files and images keep real bytes; images require confirmation and survive closing',async({page})=>{
 await open(page,'document');await page.locator('input[type=file]:not([webkitdirectory])').setInputFiles({name:'a-very-long-product-reference-file-name.md',mimeType:'text/markdown',buffer:Buffer.from('# Fictional product\nLocal fixture')});await expect(page.getByTestId('current-value')).toContainText('a-very-long-product-reference-file-name.md');await page.getByRole('button',{name:'Confirm',exact:true}).click();
 await open(page,'photo');await page.locator('input[type=file]:not([webkitdirectory])').setInputFiles({name:'product.png',mimeType:'image/png',buffer:png});await expect(page.getByTestId('current-value')).toContainText('"pendingImages": 1');await expect(page.locator('.controls-preview-stage>.ic-demo-materials .ic-demo-material')).toHaveCount(0);await page.getByRole('button',{name:'Close panel'}).click();await page.locator('.ic-sentence-token').first().click();await page.getByRole('button',{name:'Confirm images'}).click();await expect(page.getByTestId('current-value')).toContainText('product.png');await expect(page.getByTestId('current-value')).toContainText('"pendingImages": 0');
 await page.getByRole('button',{name:'Preview product.png'}).click();await expect(page.getByRole('dialog',{name:'product.png'})).toBeVisible();await page.keyboard.press('Escape');await page.getByRole('button',{name:'Remove product.png'}).click();await expect(page.getByTestId('current-value')).not.toContainText('product.png');
});
test('scaled sketch drawing, undo, clear and confirmation',async({page})=>{
 await open(page,'sketch');const canvas=page.locator('.ic-agent-sketch-surface');const r=(await canvas.boundingBox())!;await page.mouse.move(r.x+15,r.y+20);await page.mouse.down();await page.mouse.move(r.x+r.width*.7,r.y+r.height*.7,{steps:10});await page.mouse.up();await expect(canvas).toHaveAttribute('data-stroke-count', '1');await page.getByRole('button',{name:'Undo strokes'}).click();await expect(canvas).toHaveAttribute('data-stroke-count', '0');
 await page.mouse.move(r.x+10,r.y+10);await page.mouse.down();await page.mouse.move(r.x+100,r.y+80,{steps:8});await page.mouse.up();await page.getByRole('button',{name:'Confirm'}).click();await expect(page.locator('.ic-demo-material')).toHaveCount(1);await page.locator('.ic-sentence-token').first().click();await expect(canvas).toHaveAttribute('data-stroke-count', '1');await page.getByRole('button',{name:'Clear strokes'}).click();await expect(canvas).toHaveAttribute('data-stroke-count', '0');
});
async function mediaFixture(page:Page){await page.addInitScript(()=>{const streams:MediaStream[]=[];(window as any).__testStreams=streams;function acquire(){const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#426fe4';ctx.fillRect(0,0,640,360);const stream=canvas.captureStream(24);streams.push(stream);const timer=setInterval(()=>{ctx.fillRect(0,0,640,360);if(stream.getTracks().every(t=>t.readyState==='ended'))clearInterval(timer);},40);return Promise.resolve(stream);}Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:acquire});Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:acquire});});}
test('scanner camera/crop/confirm plus camera release; screen recording real blob via injected browser stream',async({page})=>{
 await mediaFixture(page);
 await open(page,'scanner');
 const panel = page.locator('.input-controls-popover');
 const button = (name:string) => panel.getByRole('button',{name,exact:true});
 await button('Document scan').click();
 await expect(button('Cancel')).toHaveCount(0);
 const frame = panel.locator('.ic-scanner-frame');
 await expect(button('Capture')).toBeEnabled();
 const before = (await frame.boundingBox())!;
 const shutter = (await button('Capture').boundingBox())!;
 await button('Capture').click();
 const still = frame.locator('img[src]');
 await expect.poll(()=>still.evaluate((im:HTMLImageElement)=>im.naturalWidth)).toBe(640);
 expect(await frame.boundingBox()).toEqual(before);
 expect((await button('Retake').boundingBox())!.y).toBe(shutter.y);
 await button('Retake').click();
 await button('Capture').click();
 await expect.poll(()=>still.evaluate((im:HTMLImageElement)=>im.naturalWidth)).toBe(640);
 const current = page.getByTestId('current-value');
 expect((await current.innerText()).match(/"confirmed": false/g)).toHaveLength(1);
 const area = (await frame.locator('.ic-scanner-image-area').boundingBox())!;
 await page.mouse.move(area.x+area.width*.1,area.y+area.height*.1);
 await page.mouse.down();
 await page.mouse.move(area.x+area.width*.6,area.y+area.height*.6,{steps:6});
 await page.mouse.up();
 await button('Confirm materials').click();
 await expect(current).toContainText('"confirmed": true');
 await page.locator('.ic-sentence-token').first().click();
 await expect(page.locator('[data-phase=preview]')).toBeVisible();
 await page.keyboard.press('Escape');
 expect(await page.evaluate(()=>(window as any).__testStreams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')))).toBe(true);
 await open(page,'capture');await page.getByRole('button',{name:'Screenshot',exact:true}).click();await expect(page.getByRole('button',{name:'Take screenshot'})).toBeEnabled();await page.getByRole('button',{name:'Take screenshot',exact:true}).click();await expect(page.getByTestId('current-value')).toContainText('screenshot.png');await page.getByRole('button',{name:'Confirm materials'}).click();
 await page.locator('.ic-sentence-token').first().click();await page.getByRole('button',{name:'Recording',exact:true}).click();await expect(page.getByRole('button',{name:'Start recording'})).toBeEnabled();await page.getByRole('button',{name:'Start recording'}).click();await expect(page.getByRole('button',{name:/^Stop/})).toBeVisible();await page.waitForTimeout(600);await page.getByRole('button',{name:/^Stop/}).click();await expect(page.getByTestId('current-value')).toContainText('recording.webm');await expect(page.getByTestId('current-value')).toContainText('"confirmed": false');await page.getByRole('button',{name:'Confirm materials'}).click();expect(await page.evaluate(()=>(window as any).__testStreams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')))).toBe(true);
});
test('permission denial is honest; late acquisition stops after closing',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:()=>Promise.reject(new DOMException('Denied','NotAllowedError'))}));await open(page,'scanner');await expect(page.getByRole('alert')).toContainText('Check permissions');await expect(page.getByTestId('current-value')).toContainText('"captures": []');
});
test('bilingual responsive layouts and loaded original assets for all 21 widgets',async({page},info)=>{
 test.setTimeout(120000);
 await page.route('**/__web-search/search',route=>route.fulfill({body:'{"result":null}\n'}));
 for(const width of [1440,1280,1024,800])for(const language of ['en','zh-CN'])for(const kind of controlKinds){
  await page.setViewportSize({width,height:960});await page.goto('/#/'+kind);const switcher=page.getByRole('button',{name:language==='zh-CN'?'中文':'English',exact:true});if(await switcher.count())await switcher.click();
  await page.locator('.ic-sentence-token').first().click();const panel=page.locator('.input-controls-popover');await expect(panel).toBeVisible();await panel.locator('img').evaluateAll(async es=>{await Promise.all(es.map(e=>(e as HTMLImageElement).decode().catch(()=>{})));});
  expect(await panel.locator('img').evaluateAll(es=>es.every(e=>(e as HTMLImageElement).naturalWidth>0))).toBe(true);
  const r=(await panel.boundingBox())!;expect(r.x).toBeGreaterThanOrEqual(0);expect(r.x+r.width).toBeLessThanOrEqual(width);expect(r.y+r.height).toBeLessThanOrEqual(961);
  if(width===1280&&language==='zh-CN')await page.screenshot({path:info.outputPath(kind+'-zh.png')});
  await panel.getByRole('button',{exact:true,name:kind==='web-search'?(language==='en'?'Hide web search':'收起网页搜索'):(language==='en'?'Close panel':'关闭辅助输入')}).click();
 }
});
test('late camera streams are stopped after owner changes and after hiding, including StrictMode',async({page})=>{
 await page.addInitScript(()=>{(window as any).__resolvers=[];(window as any).__lateStreams=[];Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:()=>new Promise(resolve=>(window as any).__resolvers.push(()=>{const c=document.createElement('canvas');c.width=100;c.height=100;const s=c.captureStream();(window as any).__lateStreams.push(s);resolve(s);}))});});
 await page.goto('/tests/lifecycle.html');
 await expect.poll(() => page.evaluate(() => (window as any).__resolvers.length)).toBe(1);
 await page.getByRole('button',{name:'Switch owner'}).click();
 await expect.poll(() => page.evaluate(() => (window as any).__resolvers.length)).toBe(2);
 await page.evaluate(() => (window as any).__resolvers.shift()());
 await expect.poll(() => page.evaluate(() => (window as any).__lateStreams[0].getTracks()[0].readyState)).toBe('ended');
 await page.getByRole('button',{name:'Hide'}).click();
 await page.evaluate(() => (window as any).__resolvers.shift()());
 await expect.poll(() => page.evaluate(() => (window as any).__lateStreams[1].getTracks()[0].readyState)).toBe('ended');
 await expect(page.locator('output')).toBeEmpty();
 await page.goto('/tests/lifecycle.html?camera');await page.getByRole('button',{name:'关闭摄像头',exact:true}).click();await page.evaluate(()=>{(window as any).__resolvers.splice(0).forEach((resolve:()=>void)=>resolve());});await expect.poll(()=>page.evaluate(()=>(window as any).__lateStreams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')))).toBe(true);await expect(page.locator('output')).toBeEmpty();
});
test('control actions are non-submitting buttons and reduced motion disables animation',async({page})=>{
 for(const kind of controlKinds){await open(page,kind);expect(await page.locator('.input-controls-theme button').evaluateAll(buttons=>buttons.every(b=>b.getAttribute('type')==='button'))).toBe(true);}
 await page.emulateMedia({reducedMotion:'reduce'});await page.getByLabel('Semantic state',{exact:true}).selectOption('ambiguous-recommendation');await page.getByLabel('Origin',{exact:true}).selectOption('recommended');expect(await page.locator('.ic-sentence-token').first().evaluate(e=>getComputedStyle(e).animationName)).toBe('none');
});
test('host-owned external preview portal retains theme, fixed overlay and keyboard close',async({page})=>{
 await page.goto('/tests/portal.html');await page.getByRole('button',{name:'查看 reference.svg'}).click();const modal=page.locator('#overlay [role=dialog]');await expect(modal).toBeVisible();expect(await modal.evaluate(e=>getComputedStyle(e).position)).toBe('fixed');expect(await modal.evaluate(e=>getComputedStyle(e).getPropertyValue('--controls-accent'))).toBe('#aa3300');await page.keyboard.press('Escape');await expect(modal).toHaveCount(0);await expect(page.getByRole('button',{name:'查看 reference.svg'})).toBeFocused();
});

test('gallery only picks files; photo and scan reuse the same live camera', async ({page}, info) => {
  await mediaFixture(page);
  await open(page, 'photo');
  const panel = page.locator('.input-controls-popover');
  await expect(panel.getByRole('button', {name: 'Capture', exact: true})).toHaveCount(0);
  const chooser = page.waitForEvent('filechooser');
  await panel.getByRole('button', {name: 'Choose image'}).click();
  await (await chooser).setFiles({name: 'existing.png', mimeType: 'image/png', buffer: png});
  expect(await page.evaluate(() => (window as any).__testStreams.length)).toBe(0);
  await panel.getByRole('button', {name: 'Confirm images'}).click();
  await expect(page.getByTestId('current-value')).toContainText('existing.png');

  await open(page, 'scanner');
  const mode = (name: string) => panel.getByRole('button', {name, exact: true});
  await expect(mode('Document scan')).toHaveAttribute('aria-pressed', 'true');
  await panel.screenshot({path: info.outputPath('camera-entry.png')});
  await expect(mode('Open camera')).toHaveCount(0);
  await expect(panel.locator('[data-phase=preview]')).toBeVisible();
  const viewport = panel.locator('.ic-demo-capture-viewport');
  const guide = () => viewport.evaluate(el => getComputedStyle(el,'::before').content);
  expect(await guide()).toContain('+');
  await mode('Photo').click();
  expect(await guide()).toBe('none');
  await panel.screenshot({path: info.outputPath('camera-photo.png')});
  await mode('Document scan').click();
  expect(await guide()).toContain('+');
  await panel.screenshot({path: info.outputPath('camera-scan.png')});
  expect(await page.evaluate(() => (window as any).__testStreams.length)).toBe(1);
  await mode('Photo').click();
  await mode('Capture').click();
  await expect(panel.locator('.ic-scanner-frame img[alt="photo.png"]')).toBeVisible();
  await mode('Document scan').click();
  await expect(panel.locator('[data-phase=preview]')).toBeVisible();
  await mode('Capture').click();
  await expect(panel.locator('.ic-scanner-frame img[alt="scanner.png"]')).toBeVisible();
  await expect(panel.locator('.ic-demo-capture-items')).toHaveCount(0);
  await panel.screenshot({path: info.outputPath('camera-results.png')});
  expect(await page.evaluate(() => (window as any).__testStreams.every((s: MediaStream) => s.getTracks().every(t => t.readyState === 'ended')))).toBe(true);
  await mode('Confirm materials').click();
  await expect(page.locator('.controls-preview-stage > .ic-demo-materials .ic-demo-material')).toHaveCount(2);
});

test('screen workspace crops pixels from the displayed source and releases on cancel', async ({page}, info) => {
  await mediaFixture(page);
  await open(page,'capture');
  const panel = page.locator('.input-controls-popover');
  await panel.screenshot({path: info.outputPath('screen-entry.png')});
  await panel.getByRole('button',{name:'Screenshot',exact:true}).click();
  const workspace = page.getByRole('dialog',{name:'Screen selection'});
  const take = workspace.getByRole('button',{name:'Take screenshot'});
  await expect(take).toBeEnabled();
  const frame = workspace.locator('video');
  const r = (await frame.boundingBox())!;
  await page.mouse.move(r.x+r.width*.25,r.y+r.height*.25);
  await page.mouse.down();
  await page.mouse.move(r.x+r.width*.75,r.y+r.height*.75,{steps:8});
  await page.mouse.up();
  await page.screenshot({path: info.outputPath('screen-selecting.png')});
  await take.click();
  const image = panel.locator('.ic-demo-capture-tile img').first();
  await expect.poll(() => image.evaluate(e => [(e as HTMLImageElement).naturalWidth,(e as HTMLImageElement).naturalHeight])).toEqual([320,180]);
  await panel.screenshot({path: info.outputPath('screen-result.png')});
  await panel.getByRole('button',{name:'Recording',exact:true}).click();
  await workspace.getByRole('button',{name:'Start recording'}).click();
  await expect(workspace.getByRole('button',{name:/^Stop/})).toBeVisible();
  await page.screenshot({path: info.outputPath('screen-recording.png')});
  await page.keyboard.press('Escape');
  await expect(workspace).toHaveCount(0);
  await expect(panel).toHaveCount(0);
  await expect(page.locator('.ic-sentence-token').first()).toBeFocused();
  expect(await page.evaluate(() => (window as any).__testStreams.every((s: MediaStream) => s.getTracks().every(t => t.readyState === 'ended')))).toBe(true);
  await expect(page.getByTestId('current-value')).not.toContainText('recording.webm');
});

test('resolved screen chips open region selection or the ready toolbar on the first click', async ({page}, info) => {
  await mediaFixture(page);
  await page.addInitScript(() => {
    const start = MediaRecorder.prototype.start;
    (window as any).__starts = 0;
    MediaRecorder.prototype.start = function(timeslice?: number) {
      (window as any).__starts++;
      return start.call(this, timeslice);
    };
  });
  await page.goto('/compact.html#/capture');
  const card = page.locator('[data-widget=capture]');
  const chip = (intent: string) => card.locator('[data-example="' + intent + '"] .ic-sentence-token');
  const workspace = page.locator('dialog.ic-screen-workspace[open]');
  const streams = () => page.evaluate(() => (window as any).__testStreams.length);
  expect(await streams()).toBe(0);

  await chip('screenshot').click();
  await expect(workspace.getByRole('button', {name:'开始截屏'})).toBeEnabled();
  await expect(workspace.getByRole('button', {name:'录屏', exact:true})).toHaveCount(0);
  expect(await streams()).toBe(1);
  const frame = (await workspace.locator('video').boundingBox())!;
  await page.mouse.move(frame.x + frame.width / 4, frame.y + frame.height / 4);
  await page.mouse.down();
  await page.mouse.move(frame.x + frame.width * .75, frame.y + frame.height * .75, {steps:6});
  await page.mouse.up();
  await workspace.screenshot({path:info.outputPath('resolved-screenshot.png')});
  await workspace.getByRole('button', {name:'开始截屏'}).click();
  await page.locator('.input-controls-popover').getByRole('button', {name:'确认材料'}).click();
  await expect(chip('screenshot')).toHaveText('截图');
  await expect(card.getByRole('button', {name:'查看 screenshot.png'})).toBeVisible();

  await chip('recording').focus();
  await page.keyboard.press('Enter');
  await expect(workspace.getByRole('button', {name:'开始录屏'})).toBeEnabled();
  await expect(workspace.getByRole('button', {name:'截图', exact:true})).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__starts)).toBe(0);
  await workspace.screenshot({path:info.outputPath('resolved-recording-ready.png')});
  await workspace.getByRole('button', {name:'取消'}).click();
  await expect(chip('recording')).toBeFocused();
  expect(await page.evaluate(() => (window as any).__testStreams.every((s: MediaStream) => s.getTracks().every(t => t.readyState === 'ended')))).toBe(true);
  await chip('recording').click();
  await workspace.getByRole('button', {name:'开始录屏'}).click();
  expect(await page.evaluate(() => (window as any).__starts)).toBe(1);
  await expect(workspace.getByRole('button', {name:/停止.*1s/})).toBeVisible();
  await workspace.getByRole('button', {name:/停止/}).click();
  await page.locator('.input-controls-popover').getByRole('button', {name:'确认材料'}).click();
  await expect(card.getByRole('button', {name:'查看 recording.webm'})).toBeVisible();
  for (const [intent, name] of [['screenshot', 'screenshot.png'], ['recording', 'recording.webm']]) {
    await card.getByRole('button', {name:'移除 ' + name}).click();
    await expect(chip(intent)).toHaveAttribute('data-semantic-state','default-selected');
    await expect(chip(intent)).toHaveText(intent === 'recording' ? '录屏' : '截图');
  }
  expect(await streams()).toBe(3);
  expect(await page.evaluate(() => (window as any).__testStreams.every((s: MediaStream) => s.getTracks().every(t => t.readyState === 'ended')))).toBe(true);
});

test('retry keeps the resolved screen intent and cancelling releases a late stream', async ({page}) => {
  await page.addInitScript(() => {
    let attempt = 0;
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {value: async () => {
      if (++attempt === 1) throw new DOMException('Denied', 'NotAllowedError');
      return new Promise(resolve => {
        (window as any).__finishSharing = () => {
          const stream = document.createElement('canvas').captureStream();
          (window as any).__lateTrack = stream.getVideoTracks()[0];
          resolve(stream);
        };
      });
    }});
  });
  await page.goto('/compact.html#/capture');
  const chip = page.locator('[data-widget=capture] [data-example=recording] .ic-sentence-token');
  await chip.click();
  const panel = page.locator('.input-controls-popover');
  await expect(panel.getByRole('alert')).toBeVisible();
  await panel.getByRole('button', {name:'重试'}).click();
  const workspace = page.locator('dialog.ic-screen-workspace[open]');
  await expect(workspace.getByRole('button', {name:'开始录屏'})).toBeDisabled();
  await workspace.getByRole('button', {name:'取消'}).click();
  await page.evaluate(() => (window as any).__finishSharing());
  await expect.poll(() => page.evaluate(() => (window as any).__lateTrack.readyState)).toBe('ended');
  await expect(chip).toBeFocused();
});
