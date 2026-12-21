import {test,expect} from '@playwright/test';
for(const width of [1440,390]) for(const en of [false,true]) {
 test(`independent knowledge bases ${width} ${en?'en':'zh'}`,async({page})=>{
  await page.setViewportSize({width,height:1000});await page.goto('/compact.html#/archive');
  if(en)await page.getByRole('button',{name:'EN',exact:true}).click();
  const picker=page.locator('[data-widget=connectors] .lite-inline-panel');
  await expect(picker.locator('.ic-footer-reset')).toBeDisabled();
  const search=picker.getByRole('textbox');
  const xname=en?'Xiaoyi Knowledge Base':'小艺知识库', iname=en?'ima Knowledge':'ima 知识库';
  await search.fill(en?'Xiaoyi':'小艺');const x=picker.getByRole('button',{name:xname,exact:true});
  await expect(x).toBeVisible();await expect(picker.getByRole('button',{name:iname,exact:true})).toHaveCount(0);
  await expect.poll(()=>x.locator('img').evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
  const xsrc=await x.locator('img').getAttribute('src');await expect(x).toHaveAttribute('aria-pressed','true');await x.click();await expect(x).toHaveAttribute('aria-pressed','false');await x.click();await expect(x).toHaveAttribute('aria-pressed','true');
  await search.fill('ima');const ima=picker.getByRole('button',{name:iname,exact:true});await expect(ima).toHaveAttribute('aria-pressed','false');
  expect(await ima.locator('img').getAttribute('src')).not.toBe(xsrc);await ima.click();await expect(ima).toHaveAttribute('aria-pressed','true');
  await search.fill('');await expect(x).toHaveAttribute('aria-pressed','true');await x.click();await expect(x).toHaveAttribute('aria-pressed','false');await expect(ima).toHaveAttribute('aria-pressed','true');
  await ima.click();await expect(ima).toHaveAttribute('aria-pressed','false');
  const chip=page.locator('.lite-capabilities [data-kind=connectors]');await chip.click();
  const pop=page.locator('.input-controls-popover');await pop.getByRole('textbox').fill(en?'Xiaoyi':'小艺');await pop.getByRole('button',{name:xname,exact:true}).click();await pop.locator('.ic-footer-confirm').click();
  await expect(chip).toContainText(xname);await chip.click();await pop.getByRole('textbox').fill(xname);await expect(pop.getByRole('button',{name:xname,exact:true})).toHaveAttribute('aria-pressed','true');
  await page.screenshot({path:`../../artifacts/design-system/xiaoyi-controls-lite-2026-11-16/v190-archive-connector-${width}-${en?'en':'zh'}.png`});
 });
}
