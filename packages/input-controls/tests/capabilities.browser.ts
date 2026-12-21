import {test, expect} from '@playwright/test';
import {expertsDefinition, skillsDefinition} from '../src/choice-presets';
const ids = {
  expert:['data-analyst','graphic-designer','software-engineer','interaction-designer','script-planner'],
  skills:['image-generation-editing','frontend-development','prototype-design','code-development','media-script-planning','native-app-development'],
} as const;
for (const width of [1440,390]) for (const en of [false,true]) {
  test(`capability presets work in both entries at ${width} ${en?'en':'zh'}`, async ({page}) => {
    await page.setViewportSize({width,height:1000});
    await page.goto('/compact.html#/archive');
    if(en) await page.getByRole('button',{name:'EN',exact:true}).click();
    const scene=page.locator('.lite-sentence-example');
    const output=scene.locator('[data-kind=formats]');
    const initialOutput=await output.textContent();
    for (const kind of ['expert','skills'] as const) {
      const definition=kind==='expert'?expertsDefinition:skillsDefinition;
      const chip=scene.locator(`.lite-capabilities [data-kind=${kind}]`);
      for (const entry of ['inline','chip']) {
        for (const id of ids[kind]) {
          if(entry==='chip') await chip.click();
          const picker=entry==='chip'?page.locator('.input-controls-popover'):page.locator(`[data-widget=${kind}] .lite-inline-panel`);
          const option=definition.options.find(o=>o.id===id)!;
          const name=en?option.en:option.zh;
          await picker.getByRole('textbox').fill('  '+(option.keywords?.[0] ?? name)+'  ');
          const button=picker.getByRole('button',{name,exact:true});
          await expect(button).toBeVisible();
          const art=button.locator('img.ic-demo-choice-art');
          await expect(art).toHaveCount(1);
          await expect.poll(()=>art.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
          const artSrc=await art.getAttribute('src');
          await button.click();
          await expect(button).toHaveAttribute('aria-pressed','true');
          const box=await button.boundingBox();
          expect(box!.x).toBeGreaterThanOrEqual(0);
          expect(box!.x+box!.width).toBeLessThanOrEqual(width);
          if(entry==='inline') {
            await picker.locator('.ic-footer-reset').click();
            await expect(button).toHaveAttribute('aria-pressed','false');
          } else {
            await picker.locator('.ic-footer-confirm').click();
            await expect(chip).toContainText(name);
            await expect(chip.locator(`img[src="${artSrc}"]`)).toHaveCount(1);
            const size=await chip.locator(`img[src="${artSrc}"]`).boundingBox();
            expect(size?.width).toBe(18);
            expect(size?.height).toBe(18);
            await chip.click();
            await picker.getByRole('textbox').fill(name);
            await expect(picker.getByRole('button',{name,exact:true})).toHaveAttribute('aria-pressed','true');
            if(kind==='skills') {
              await picker.getByRole('button',{name,exact:true}).click();
              await expect(picker.getByRole('button',{name,exact:true})).toHaveAttribute('aria-pressed','false');
            }
            await picker.locator('.ic-footer-confirm').click();
          }
        }
      }
    }
    await expect(output).toHaveText(initialOutput!);
    const expert=scene.locator('.lite-capabilities [data-kind=expert]');
    await expert.click();
    await page.locator('.input-controls-popover').getByRole('textbox').fill('App');
    await expect(page.locator('.input-controls-popover').getByRole('button',{name:en?'Senior software engineer':'高级开发工程师',exact:true})).toBeVisible();
    await page.screenshot({path:`../../artifacts/design-system/xiaoyi-controls-lite-2026-11-16/v190-archive-capability-${width}-${en?'en':'zh'}.png`});
    await page.keyboard.press('Escape');
    await expect(expert).toBeFocused();
  });
}
