import {test,expect} from '@playwright/test';
import {controlKinds, parameterKinds} from '../../../packages/input-controls/src/types';
const site=process.env.DESIGN_SYSTEM_URL||'http://127.0.0.1:5297/mobile-input/';
const host = 'http://127.0.0.1:' + (process.env.INPUT_CONTROLS_PORT || '5199') + '/';

test('new parameter entries link to their local React sources and stay outside A2UI', async ({page}) => {
  for (const kind of parameterKinds) {
    await page.goto(site + '#/components/input-' + kind);
    await expect(page.locator('.component-source-links a[href*="figma.com"]')).toHaveCount(0);
    await expect(page.locator('.component-source-links [download]')).toHaveAttribute('download', kind + '-widget.tsx');
    await expect(page.locator('.component-source-links a[href*="xiaoyi-controls.html"]')).toHaveAttribute('href', '/mobile-input/xiaoyi-controls.html#/' + kind);
    await expect(page.getByRole('button', {name: 'A2UI 未接入'})).toBeDisabled();
    await page.getByText('查看调用代码', {exact: true}).click();
    await expect(page.locator('.code-tabs pre')).toContainText('@mobile-input/controls/' + kind + '-widget');
  }
});

test('all independent widget pages use original local resources and remain isolated from old specimens',async({page,context})=>{
 test.setTimeout(120000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const isolated=await context.newPage();await page.setViewportSize({width:1280,height:1600});await isolated.setViewportSize({width:1280,height:1600});
 for(const kind of controlKinds){
  await page.goto(site+'#/components/input-'+kind);await expect(page.locator('.controls-preview')).toBeVisible();await expect(page.getByText('A2UI 未接入',{exact:true}).first()).toBeVisible();
  const surface = kind === 'sketch' ? '.ic-agent-sketch-surface' : '.input-controls-popover';
  await page.locator('.ic-sentence-token').first().click();
  await expect(page.locator(surface)).toBeVisible();
  await expect.poll(()=>page.locator(surface+' img').evaluateAll(es=>es.every(e=>(e as HTMLImageElement).complete&&(e as HTMLImageElement).naturalWidth>0))).toBe(true);
  await isolated.goto(host+'#/'+kind);
  if(await isolated.getByRole('button',{name:'中文',exact:true}).count())await isolated.getByRole('button',{name:'中文',exact:true}).click();
  await isolated.locator('.ic-sentence-token').first().click();
  await expect(isolated.locator(surface)).toBeVisible();
  await page.mouse.move(0,0);await isolated.mouse.move(0,0);await page.waitForTimeout(200);
  const props=['fontSize','lineHeight','height','borderTopStyle','borderRadius','padding','backgroundColor','backgroundImage','gap','boxShadow'];
  const selectors = kind === 'sketch' ? ['.ic-sentence-token-face',surface,'.ic-sketch-toolbar'] : ['.ic-sentence-token-face','.ic-live-wb-aux','.ic-live-wb-aux>header'];
  for(const selector of selectors){
    const get=(node:Element,keys:string[])=>Object.fromEntries(keys.map(k=>[k,(getComputedStyle(node) as any)[k]]));
    expect(await page.locator(selector).first().evaluate(get,props),kind+' '+selector).toEqual(await isolated.locator(selector).first().evaluate(get,props));
  }
 }
 expect(errors).toEqual([]);await isolated.close();
});
