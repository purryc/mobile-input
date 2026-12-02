import {test, expect, type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';

test.use({video:{mode:'on',size:{width:1440,height:960}}});
async function setup(page:Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.voiceStarts=0; w.voiceStops=0;
    w.SpeechRecognition=class {
      onstart=()=>{};onend=()=>{};onresult=(e:any)=>{};
      start(){w.engine=this;w.voiceStarts++;this.onstart();}
      stop(){w.voiceStops++;this.onend();}
      abort(){w.voiceStops++;}
    };
    w.say=(texts:string[],finals:boolean[]=texts.map(()=>true))=>w.engine.onresult({results:texts.map((t,i)=>({0:{transcript:t},isFinal:finals[i]}))});
  });
  await page.route('**/poster-background',r=>r.fulfill({json:{mime:'image/jpeg',data:readFileSync('apps/web/public/assets/xiaoyi-work/poster/clean-paper.jpg').toString('base64')}}));
  await page.goto('/');
  await page.getByRole('textbox',{name:'小艺Work 任务输入',exact:true}).fill('帮我做一张华为折叠 PC 的宣传海报');
  await page.getByRole('button',{name:'发送请求',exact:true}).click();
  await expect(page.getByRole('region',{name:'海报编辑'})).toBeVisible();
}
const field=(p:Page)=>p.getByRole('textbox',{name:'海报修改要求'});
const say=(p:Page,texts:string[],finals?:boolean[])=>p.evaluate(({texts,finals})=>(window as any).say(texts,finals),{texts,finals});
const widget=(p:Page,id:string)=>p.locator(`.pe-widget-pair[data-owner="${id}"]`);
const aim=async(p:Page,id:string)=>{await p.locator(`[data-target="${id}"]`).click({force:true});};

test('saved promotion poster task opens directly and preserves edits across tasks and reload',async({page})=>{
  let generationCalls=0;
  await page.route('**/api/workbuddy-demo/generate',route=>{generationCalls++;return route.abort();});
  await page.goto('/');
  const task=page.getByRole('button',{name:'生成推广海报',exact:true});
  await expect(task).toHaveCount(1);
  await task.click();
  await expect(page.getByRole('region',{name:'海报编辑'})).toBeVisible();
  await expect(page.getByRole('button',{name:'展开对话',exact:true})).toBeVisible();
  await field(page).fill('第二行卖点改成折叠随行');await field(page).press('Enter');
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折叠随行');
  await page.getByRole('button',{name:'新建演示',exact:true}).click();
  await task.click();
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折叠随行');
  await page.reload();await expect(task).toHaveCount(1);
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折叠随行');
  expect(generationCalls).toBe(0);
});

test('clearing demo keeps a fresh poster entry and removes edits, conversation and drafts across reload',async({page})=>{
  await setup(page);
  await field(page).fill('第二行卖点改成清理前文案');await field(page).press('Enter');
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','清理前文案');
  await field(page).fill('标题改红色');await field(page).press('Enter');
  await expect(page.locator('[data-step-target=title]')).toHaveCount(1);
  await field(page).fill('未发送的编辑草稿');
  await page.getByRole('button',{name:'清理演示',exact:true}).click();
  await page.getByRole('button',{name:'清理演示数据',exact:true}).click();
  const task=page.getByRole('button',{name:'生成推广海报',exact:true});
  await expect(task).toHaveCount(1);
  await expect(page.getByRole('textbox',{name:'小艺Work 任务输入',exact:true})).toHaveText('');
  await task.click();
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折起即平板');
  await expect(page.locator('[data-step-target]')).toHaveCount(0);
  await expect(field(page)).toHaveValue('');
  await expect(page.locator('.pe-widget-body')).toHaveCount(0);
  await page.getByRole('button',{name:'展开对话',exact:true}).click();
  await expect(page.getByRole('log')).not.toContainText('清理前文案');
  await expect(page.getByRole('log')).not.toContainText('标题改红色');
  await page.reload();
  await expect(task).toHaveCount(1);
  await expect(page.locator('[data-step-target]')).toHaveCount(0);
  await expect(field(page)).toHaveValue('');
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折起即平板');
});

test('failed poster reset preserves existing edits and can retry',async({page})=>{
  await setup(page);
  await field(page).fill('第二行卖点改成保留编辑');await field(page).press('Enter');
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','保留编辑');
  await page.route('**/poster-without-badges.png',r=>r.fulfill({status:503,body:'unavailable'}));
  await page.getByRole('button',{name:'清理演示',exact:true}).click();
  await page.getByRole('button',{name:'清理演示数据',exact:true}).click();
  await expect(page.getByText('海报初始化失败，演示数据已保留，请重试。', {exact:true})).toBeVisible();
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','保留编辑');
  await page.unroute('**/poster-without-badges.png');
  await page.getByRole('button',{name:'清理演示数据',exact:true}).click();
  await page.getByRole('button',{name:'生成推广海报',exact:true}).click();
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折起即平板');
});

test('local selling-point file updates captions only after confirmation, preserves icons, undo and reload',async({page})=>{
  await setup(page);
  const values=['展开看全局','折叠随行','轻装出发'];
  let calls=0;
  await page.route('**/poster-selling-points',async route=>{
    calls++;
    const body=route.request().postDataJSON();
    expect(Buffer.from(body.file.data,'base64').toString()).toContain('折叠后便于携带');
    expect(body.targets).toEqual(['caption1','caption2','caption3']);
    await route.fulfill({json:{captions:values.map((text,i)=>({target:'caption'+(i+1),text,evidence:'来自测试卖点文件的原文'}))}});
  });
  await field(page).fill('左侧的卖点更新可以根据我本地的卖点文件');await field(page).press('Enter');
  const panel=widget(page,'caption1');
  await expect(panel).toContainText('卖点参考文件');
  await panel.locator('input[type=file]').setInputFiles({name:'卖点.txt',mimeType:'text/plain',buffer:Buffer.from('大屏展开可查看全局；折叠后便于携带；轻装出发。')});
  expect(calls).toBe(0);
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折起即平板');
  await panel.getByRole('button',{name:'确认',exact:true}).click();
  for(let i=0;i<3;i++){
    await expect(page.locator(`[data-feature=caption${i+1}]`)).toHaveAttribute('data-value',values[i]);
    await expect(page.locator(`[data-feature=icon${i+1}]`)).toHaveAttribute('data-value','');
  }
  await expect(page.locator('.pe-widget-body')).toHaveCount(0);
  await page.getByRole('button',{name:'撤销第二行卖点',exact:true}).click();
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折起即平板');
  await expect(page.locator('[data-feature=caption1]')).toHaveAttribute('data-value',values[0]);
  await page.reload();
  await expect(page.locator('[data-feature=caption1]')).toHaveAttribute('data-value',values[0]);
  await page.screenshot({path:'artifacts/workbuddy-demo/poster/file-selling-points.png'});
});

test('selling-point file failure and target switch do not apply pending source results',async({page})=>{
  await setup(page);
  let release!:()=>void;
  await page.route('**/poster-selling-points',async route=>{
    expect(route.request().postDataJSON().targets).toEqual(['caption2']);
    await new Promise<void>(resolve=>{release=resolve;});
    await route.fulfill({json:{captions:[{target:'caption2',text:'不应采用',evidence:'测试原文'}]}}).catch(()=>{});
  });
  await field(page).fill('根据本地文件更新第二行卖点');await field(page).press('Enter');
  const panel=widget(page,'caption2');
  await panel.locator('input[type=file]').setInputFiles({name:'卖点.md',mimeType:'text/plain',buffer:Buffer.from('测试卖点')});
  await panel.getByRole('button',{name:'确认',exact:true}).click();
  await expect(panel).toContainText('正在读取卖点');
  await expect.poll(()=>!!release).toBe(true);
  await aim(page,'title');release();
  await expect(panel).toHaveCount(0);
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折起即平板');
  await page.unroute('**/poster-selling-points');
  await page.route('**/poster-selling-points',r=>r.fulfill({status:400,json:{error:'文件缺少卖点依据，请补充资料。'}}));
  await field(page).fill('根据文件更新第二行卖点');await field(page).press('Enter');
  await panel.locator('input[type=file]').setInputFiles({name:'卖点.txt',mimeType:'text/plain',buffer:Buffer.from('没有卖点')});
  await panel.getByRole('button',{name:'确认',exact:true}).click();
  await expect(panel.getByRole('alert')).toContainText('缺少卖点依据');
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折起即平板');
  await panel.getByRole('button',{name:'关闭辅助输入',exact:true}).click();
  await expect(page.locator('[data-step-target=caption2]')).toHaveCount(0);
});

test('Live color commits once as collapsed chip, opens on click and selects next spoken target',async({page})=>{
  await setup(page);
  await page.getByRole('button',{name:'开启 Live'}).click();
  await say(page,['标题改红色']);
  await expect(field(page)).toHaveValue('标题改红色');
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(0);
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(1);
  await expect(widget(page,'title')).toContainText('红色');
  await expect(widget(page,'title')).toHaveAttribute('data-open','false');
  await expect(widget(page,'title').locator('.pe-widget-body')).toHaveCount(0);
  await say(page,['标题改红色']);
  await page.waitForTimeout(1000);
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(1);
  await page.locator('[data-target="product"]').hover({force:true});
  await expect(widget(page,'title')).toHaveAttribute('data-open','false');
  await widget(page,'title').locator('.pe-object-chip-anchor button').click();
  await expect(widget(page,'title').locator('.pe-refinement')).toBeVisible();
  await expect(page.locator('.pe-floating')).toHaveCount(0);
  await say(page,['标题改红色','第二行卖点改成折叠随行']);
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute('data-value','折叠随行');
  await expect(widget(page,'caption2').locator('.pe-widget-body')).toHaveCount(0);
  await page.locator('[data-step-target="caption2"] .pe-step-anchor button').click();
  await expect(field(page)).toBeFocused();
  await expect(page.locator('.pe-step-value')).toHaveCount(0);
  await expect(widget(page,'title')).toHaveCount(0);
  await page.getByRole('button',{name:'停止 Live'}).click();
  await page.screenshot({path:'artifacts/workbuddy-demo/poster/live-selected-caption.png'});
});

test('Space starts from canvas hover after composer or chip focus, without repeats scrolling or inserting spaces',async({page})=>{
  await setup(page);
  await field(page).fill('未发送草稿');
  await page.locator('[data-target="product"]').hover({force:true});
  await page.keyboard.down('Space');
  await expect(page.getByRole('region',{name:'海报编辑'})).toHaveAttribute('data-voice-mode','push-to-talk');
  await say(page,['这个产品不对，我截图给你']);
  await page.keyboard.down('Space');
  await expect(field(page)).toHaveValue('这个产品不对，我截图给你');
  await page.waitForTimeout(900);
  await expect(widget(page,'product').locator('.pe-widget-body')).toHaveCount(0);
  await page.keyboard.up('Space');
  await expect(widget(page,'product').locator('.pe-widget-body')).toBeVisible();
  expect(await page.evaluate(()=>(window as any).voiceStarts)).toBe(1);
  await aim(page,'title');
  await field(page).fill('标题改红色');await field(page).press('Enter');
  await expect(widget(page,'title')).toContainText('红色');
  await widget(page,'title').locator('.pe-object-chip-anchor button').focus();
  await page.locator('[data-target="caption2"]').hover({force:true});
  await page.keyboard.down('Space');
  await say(page,['改成折叠随行']);await page.keyboard.up('Space');
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折叠随行');
  expect(await page.evaluate(()=>(window as any).voiceStarts)).toBe(2);
});

test('Space binds hovered product; pause waits, release opens capture, cancellation preserves image',async({page})=>{
  await setup(page);
  await aim(page,'title');
  await page.locator('[data-target="product"]').hover({force:true});
  await page.keyboard.down('Space');
  await expect(page.locator('.pe-composer-target')).toHaveAttribute('data-target-id','product');
  await expect(page.locator('.pe-composer-target')).toContainText('产品');
  await say(page,['这个产品不对，我截图给你']);
  await page.waitForTimeout(1050);
  await expect(page.locator('.pe-widget-body')).toHaveCount(0);
  await page.locator('[data-target="caption2"]').hover({force:true});
  await expect(page.locator('.pe-composer-target')).toHaveAttribute('data-target-id','product');
  await page.keyboard.up('Space');
  await expect(widget(page,'product').locator('.pe-widget-body')).toBeVisible();
  await expect(widget(page,'product')).toContainText('等待截图');
  await page.screenshot({path:'artifacts/workbuddy-demo/poster/space-product-capture.png'});
  await widget(page,'product').getByRole('button',{name:'取消截图'}).first().click();
  await expect(page.locator('[data-step-target="product"]')).toHaveCount(0);
});

test('Live shows hovered utterance target in composer, locks it while speaking and follows explicit targets',async({page})=>{
  await setup(page);
  const target=page.locator('.pe-composer-target');
  await page.getByRole('button',{name:'开启 Live'}).click();
  await page.locator('[data-target=caption2]').hover({force:true});
  await expect(target).toHaveCount(0);
  await say(page,['改成折叠随行'],[false]);
  await expect(target).toHaveAttribute('data-target-id','caption2');
  await expect(target).toContainText('第二行卖点');
  const chipBox=await target.boundingBox(),inputBox=await field(page).boundingBox();
  expect(chipBox!.y+chipBox!.height).toBeLessThanOrEqual(inputBox!.y);
  const micBox=await page.getByRole('button',{name:'停止 Live'}).boundingBox();
  expect(micBox!.y+micBox!.height).toBeLessThan(page.viewportSize()!.height);
  await page.screenshot({path:'artifacts/workbuddy-demo/poster/live-composer-target.png'});
  await page.locator('[data-target=title]').hover({force:true});
  await say(page,['改成折叠随行']);
  await expect(target).toHaveAttribute('data-target-id','caption2');
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折叠随行');
  await page.locator('[data-target=caption3]').hover({force:true});
  await expect(target).toHaveAttribute('data-target-id','caption2');
  await say(page,['改成折叠随行','标题改蓝色'],[true,false]);
  await expect(target).toHaveAttribute('data-target-id','title');
  await say(page,['改成折叠随行','标题改蓝色']);
  await expect(widget(page,'title')).toContainText('蓝色');
  await expect(target).toHaveAttribute('data-target-id','title');
  await expect(field(page)).toHaveCount(1);
  await page.getByRole('button',{name:'停止 Live'}).click();
});

test('removing the composer target cancels pending voice without deleting the object',async({page})=>{
  await setup(page);
  await page.getByRole('button',{name:'开启 Live'}).click();
  await page.locator('[data-target=caption2]').hover({force:true});
  await say(page,['改成折叠随行']);
  await page.locator('.pe-composer-target').getByRole('button',{name:/移除/}).click();
  await expect(page.locator('.pe-composer-target')).toHaveCount(0);
  await expect(page.getByRole('region',{name:'海报编辑'})).toHaveAttribute('data-voice-mode','off');
  await expect(field(page)).toHaveValue('改成折叠随行');
  await page.waitForTimeout(900);
  await expect(page.locator('[data-step-target=caption2]')).toHaveCount(0);
  await expect(page.locator('[data-feature=caption2]')).toHaveAttribute('data-value','折起即平板');
});

test('Space preserves focused widget operation and never starts a second session during Live',async({page})=>{
  await setup(page);
  await field(page).fill('给标题换个颜色');await field(page).press('Enter');
  const chip=widget(page,'title').locator('.pe-object-chip-anchor button');
  await chip.focus();await page.keyboard.press('Space');
  await expect(widget(page,'title')).toHaveAttribute('data-open','false');
  expect(await page.evaluate(()=>(window as any).voiceStarts)).toBe(0);
  await page.getByRole('button',{name:'开启 Live'}).click();
  await page.locator('[data-target="product"]').hover({force:true});
  await page.keyboard.down('Space');await page.keyboard.up('Space');
  await expect(page.getByRole('region',{name:'海报编辑'})).toHaveAttribute('data-voice-mode','live');
  expect(await page.evaluate(()=>(window as any).voiceStarts)).toBe(1);
  await page.getByRole('button',{name:'停止 Live'}).click();
});

test('Live incomplete final waits for value; interim revision cannot write; blur retains text',async({page})=>{
  await setup(page);
  await page.getByRole('button',{name:'开启 Live'}).click();
  await say(page,['把标题改成']);
  await page.waitForTimeout(1000);
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(0);
  await say(page,['把标题改成','展开新世界'],[true,false]);
  await page.waitForTimeout(1000);
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(0);
  await say(page,['把标题改成','展开新世界']);
  await expect(page.locator('.pe-title-art')).toHaveAttribute('data-title','展开新世界');
  await say(page,['把标题改成','展开新世界','副标题改蓝色']);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(1000);
  await expect(field(page)).toHaveValue('副标题改蓝色');
  await expect(page.locator('[data-step-target="subtitle"]')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'开启 Live'})).toHaveAttribute('aria-pressed','false');
});

test('typed drafts follow targets; IME and input spaces do not start voice; fixed dock and widget geometry',async({page})=>{
  await setup(page);
  await aim(page,'title'); await field(page).fill('改成新标题');
  await aim(page,'caption2'); await expect(field(page)).toHaveValue('');
  await field(page).fill('改成折叠随行');
  await aim(page,'title'); await expect(field(page)).toHaveValue('改成新标题');
  await field(page).press('Space');
  expect(await page.evaluate(()=>(window as any).voiceStarts)).toBe(0);
  await field(page).fill('标题改红色');
  await field(page).dispatchEvent('compositionstart'); await field(page).press('Enter');
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(0);
  await field(page).dispatchEvent('compositionend'); await field(page).press('Enter');
  await expect(widget(page,'title')).toHaveAttribute('data-open','false');
  await expect(widget(page,'title')).toContainText('红色');
  await widget(page,'title').locator('.pe-object-chip-anchor button').click();
  await expect(widget(page,'title').locator('.pe-widget-body')).toBeVisible();
  for(const width of [1440,1280,1024,800]) {
    await page.setViewportSize({width,height:960});
    const a=await field(page).boundingBox();
    await page.mouse.move(4,4);
    const b=await field(page).boundingBox();
    expect(Math.abs(a!.y-b!.y)).toBeLessThanOrEqual(1);
    const chip=await widget(page,'title').locator('.pe-object-chip-row').boundingBox();
    const body=await widget(page,'title').locator('.pe-widget-body').boundingBox();
    expect(Math.abs(body!.y-chip!.y-chip!.height-8)).toBeLessThanOrEqual(1);
    expect(body!.x).toBeGreaterThanOrEqual(0);expect(body!.x+body!.width).toBeLessThanOrEqual(width+1);
  }
});

test('clicking a new target during Live preserves the earlier utterance owner and does not reopen its widget',async({page})=>{
  await setup(page);
  await aim(page,'title');
  await page.getByRole('button',{name:'开启 Live'}).click();
  await say(page,['改红色']);
  await aim(page,'caption2');
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(1);
  await expect(widget(page,'title')).toHaveCount(0);
  await expect(widget(page,'caption2')).toBeVisible();
  await say(page,['改红色','改成折叠随行']);
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute('data-value','折叠随行');
  await expect(page.evaluate(()=>(window as any).voiceStarts)).resolves.toBe(1);
  await page.getByRole('button',{name:'停止 Live'}).click();
});

test('Space repeat and blur never duplicate or submit; late final is drained on release',async({page})=>{
  await setup(page);await aim(page,'title');
  await page.keyboard.down('Space'); await page.keyboard.down('Space');
  await say(page,['改红色']);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await page.keyboard.up('Space');await page.waitForTimeout(900);
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(0);
  await expect(field(page)).toHaveValue('改红色');
  expect(await page.evaluate(()=>(window as any).voiceStarts)).toBe(1);
  await field(page).fill('');await aim(page,'title');await page.keyboard.down('Space');
  await say(page,['改蓝'],[false]);
  await page.evaluate(()=>{const w=window as any;w.engine.stop=function(){w.say(['改蓝色']);this.onend();};});
  await page.keyboard.up('Space');
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(1);
  await expect(widget(page,'title')).toContainText('蓝色');
  await expect(widget(page,'title')).toHaveAttribute('data-open','false');
});

test('resolved color collapses for composer submission and picker confirmation; missing color opens picker',async({page})=>{
  await setup(page);
  const target=widget(page,'title');
  await field(page).fill('标题改红色');
  await page.getByRole('button',{name:'发送修改要求',exact:true}).click();
  await expect(target).toContainText('红色');
  await expect(target).toHaveAttribute('data-open','false');
  await expect(target.locator('.pe-widget-body')).toHaveCount(0);
  await target.locator('.pe-object-chip-anchor button').click();
  await target.getByRole('button',{name:'确认',exact:true}).click();
  await expect(target).toHaveAttribute('data-open','false');
  await expect(page.locator('[data-step-target=title]')).toHaveCount(1);
  await target.locator('.pe-object-chip-anchor button').click();
  await target.getByRole('textbox',{name:'标题 · 颜色 HEX',exact:true}).fill('#0000FF');
  await target.getByRole('button',{name:'确认',exact:true}).click();
  await expect(target).toHaveAttribute('data-open','false');
  await expect(target).toContainText('#0000FF');
  await expect(page.locator('[data-step-target=title]')).toHaveCount(2);
  await field(page).fill('给标题换个颜色');await field(page).press('Enter');
  await expect(target.locator('.pe-widget-body')).toBeVisible();
  await field(page).fill('标题改红色');await field(page).press('Enter');
  await expect(target).toContainText('红色');
  await expect(target).toHaveAttribute('data-open','false');
});

test('processing title correction, chat toggle and refresh preserve latest result and independent history',async({page})=>{
  await setup(page);
  await field(page).fill('标题改成第一稿');await field(page).press('Enter');
  await field(page).fill('标题改成展开新未来');await field(page).press('Enter');
  await page.getByRole('button',{name:'展开对话',exact:true}).click();
  await expect(page.locator('.pe-title-art')).toHaveAttribute('data-title','展开新未来');
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(1);
  await expect(field(page)).toHaveCount(1);
  await page.getByRole('button',{name:'收起对话',exact:true}).click();
  await page.reload();
  await expect(page.locator('.pe-title-art')).toHaveAttribute('data-title','展开新未来');
  await expect(page.getByRole('button',{name:'开启 Live'})).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('.pe-refinement')).toHaveCount(0);
});

// These recordings exercise the real editor with deterministic ASR callbacks, not a live microphone.
test('walkthrough Live continuous edit',async({page})=>{
  await setup(page);await page.waitForTimeout(800);
  await page.getByRole('button',{name:'开启 Live'}).click();
  for(const text of ['把标题','把标题改成','把标题改成红色']) {
    await say(page,[text],[false]);await page.waitForTimeout(450);
  }
  await say(page,['把标题改成红色']);
  await expect(page.locator('[data-step-target="title"]')).toHaveCount(1);
  await expect(widget(page,'title')).toHaveAttribute('data-open','false');
  await page.waitForTimeout(1700);
  await page.locator('[data-target="caption2"]').click({force:true});
  for(const text of ['这一行','这一行改成','这一行改成折叠随行']) {
    await say(page,['把标题改成红色',text],[true,false]);await page.waitForTimeout(450);
  }
  await say(page,['把标题改成红色','这一行改成折叠随行']);
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute('data-value','折叠随行');
  await page.waitForTimeout(1800);
  await page.getByRole('button',{name:'停止 Live'}).click();
  await page.waitForTimeout(600);
  await page.screenshot({path:'artifacts/workbuddy-demo/poster/live-mode-final.png'});
  const video=page.video()!;await page.close();await video.saveAs('artifacts/workbuddy-demo/poster/live-mode-walkthrough.webm');
});

test('walkthrough Space point and capture',async({page})=>{
  await setup(page);await page.waitForTimeout(800);
  await page.locator('[data-target="product"]').hover({force:true});
  await page.waitForTimeout(700);await page.keyboard.down('Space');
  for(const text of ['这个产品不对','这个产品不对，我截图','这个产品不对，我截图给你']) {
    await say(page,[text],[false]);await page.waitForTimeout(600);
  }
  await say(page,['这个产品不对，我截图给你']);await page.waitForTimeout(1200);
  await page.keyboard.up('Space');
  await expect(widget(page,'product').locator('.pe-widget-body')).toBeVisible();
  await page.waitForTimeout(1800);
  await widget(page,'product').getByRole('button',{name:'取消截图'}).click();
  await page.waitForTimeout(700);
  await aim(page,'caption2');await page.keyboard.down('Space');
  await say(page,['改成折叠随行']);await page.waitForTimeout(1000);await page.keyboard.up('Space');
  await expect(page.locator('[data-feature="caption2"]')).toHaveAttribute('data-value','折叠随行');
  await page.waitForTimeout(1300);
  const video=page.video()!;await page.close();await video.saveAs('artifacts/workbuddy-demo/poster/space-talk-walkthrough.webm');
});
