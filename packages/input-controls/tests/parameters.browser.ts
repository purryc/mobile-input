import {expect, test, type Locator, type Page} from '@playwright/test';
import {parameterPresets, type ParameterKind} from '../src/parameter-presets';
import {parameterKinds} from '../src/types';

const selected = '[data-example="default-selected"] .ic-sentence-token';

async function turnAcrossZero(page: Page, dial: Locator) {
  await dial.press('End');
  await expect(dial).toHaveAttribute('aria-valuenow', '359');
  await dial.scrollIntoViewIfNeeded();
  const rect = (await dial.boundingBox())!;
  const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
  const radius = rect.width * 0.45;
  await page.mouse.move(x, y - radius);
  await page.mouse.down();
  for (let step = 1; step <= 6; step++) {
    const radians = step * Math.PI / 12;
    await page.mouse.move(x + radius * Math.sin(radians), y - radius * Math.cos(radians));
  }
  await page.mouse.up();
  const value = Number(await dial.getAttribute('aria-valuenow'));
  expect(Math.abs(value - 89)).toBeLessThanOrEqual(1);
  // At 90° the index and increment arrow share a horizontal axis.
  // Grabbing the index must still rotate the dial, never activate the arrow.
  const handle = (await dial.locator('.ic-angle-face i').boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y + radius, {steps: 10});
  await page.mouse.up();
  const moved = Number(await dial.getAttribute('aria-valuenow'));
  expect(Math.abs(moved - 180)).toBeLessThanOrEqual(2);
}

async function edit(page: Page, panel: Locator, kind: ParameterKind, en: boolean) {
  const reset = panel.locator('.ic-footer-reset');
  const slider = panel.getByRole('slider');
  const field = panel.getByRole('spinbutton');
  await expect(reset).toBeDisabled();
  if (kind === 'angle') {
    await expect(field).toHaveCount(0);
    await turnAcrossZero(page, slider);
    await reset.click();
    await expect(slider).toHaveAttribute('aria-valuenow', '45');
    await slider.press('Home');
    await panel.locator('.ic-angle-minus').click();
    await expect(slider).toHaveAttribute('aria-valuenow', '359');
    await panel.locator('.ic-angle-plus').click();
    await expect(slider).toHaveAttribute('aria-valuenow', '0');
    await slider.press('ArrowRight');
    await expect(slider).toHaveAttribute('aria-valuetext', '1°');
    return '1°';
  }
  if (kind === 'size') {
    const width = field.nth(0), height = field.nth(1);
    const lock = panel.getByRole('button', {name: en ? 'Lock aspect ratio' : '锁定宽高比'});
    await expect(lock).toHaveAttribute('aria-pressed', 'true');
    await width.fill('640');
    await expect(height).toHaveValue('360');
    await slider.nth(1).press('End');
    await expect(height).toHaveValue('2304');
    await expect(width).toHaveValue('4096');
    await lock.click();
    await width.fill('500');
    await expect(height).toHaveValue('2304');
    await reset.click();
    await expect(width).toHaveValue('320');
    await expect(height).toHaveValue('180');
    await expect(lock).toHaveAttribute('aria-pressed', 'true');
    await lock.click();
    await height.fill('240');
    await lock.click();
    await width.fill('640');
    await expect(height).toHaveValue('480');
    return '640';
  }
  const {min, initial, step, max, zh, en: label} = parameterPresets[kind];
  await expect(slider).toHaveAccessibleName(en ? 'Adjust ' + label.toLowerCase() : '调整' + zh);
  await expect(field).toHaveValue(String(initial));
  await slider.press('Home');
  await expect(field).toHaveValue(String(min));
  if (kind === 'opacity') {
    const rail = (await slider.boundingBox())!;
    const y = rail.y + rail.height / 2;
    await page.mouse.move(rail.x + 10, y);
    await page.mouse.down();
    await page.mouse.move(rail.x + rail.width / 2, y, {steps: 4});
    expect(Math.abs(Number(await field.inputValue()) - 50)).toBeLessThanOrEqual(1);
    await page.mouse.move(rail.x + rail.width - 1, y, {steps: 4});
    await page.mouse.up();
    await expect(field).toHaveValue('100');
    await slider.press('Home');
  }
  await slider.press('ArrowRight');
  await expect(field).toHaveValue(String(min + step));
  await field.fill(String(max + 20));
  await field.press('Enter');
  await expect(slider).toHaveValue(String(max));
  await field.fill('');
  await field.press('Tab');
  await expect(field).toHaveValue(String(max));
  await reset.click();
  await expect(field).toHaveValue(String(initial));
  const next = String(initial + step);
  await field.fill(next);
  await expect(slider).toHaveValue(next);
  return next;
}

for (const width of [1440, 390]) for (const en of [false, true]) {
  test('adjust and confirm all parameters in both entries at ' + width + (en ? ' en' : ' zh'), async ({page}, testInfo) => {
    test.setTimeout(75_000);
    page.setDefaultTimeout(5_000);
    await page.setViewportSize({width, height: 900});
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/compact.html#/size');
    if (en) await page.locator('.lite-header-actions').getByText('EN', {exact: true}).click();
    for (const kind of parameterKinds) await test.step(kind, async () => {
      const card = page.locator('[data-widget="' + kind + '"]');
      const chip = card.locator(selected);
      const originalChip = await chip.innerText();
      const inline = card.locator('.lite-inline-panel');
      for (const entry of ['inline', 'chip']) {
        await card.evaluate(element => element.scrollIntoView({block: 'start'}));
        if (entry === 'chip') await chip.click();
        const panel = entry === 'inline' ? inline : page.locator('.input-controls-popover');
        const body = panel.locator('[data-parameter="' + kind + '"]');
        await expect(body).toBeVisible();
        const rect = (await body.boundingBox())!;
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width);
        expect(await body.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        if (kind !== 'size' && kind !== 'angle') {
          const close = (await panel.locator('.ic-live-wb-aux > header button').boundingBox())!;
          const field = (await body.locator('.ic-parameter-field').boundingBox())!;
          const label = (await body.locator('.ic-parameter-label').boundingBox())!;
          expect(close.x - (field.x + field.width)).toBeGreaterThanOrEqual(7.9);
          expect(field.x - (label.x + label.width)).toBeGreaterThanOrEqual(7.9);
          expect(Math.abs(close.y + close.height / 2 - field.y - field.height / 2)).toBeLessThan(1.5);
          expect(label.height).toBeLessThanOrEqual(36);
        }
        if (process.env.INPUT_CONTROLS_QA_DIR && ['corner-radius', 'angle', 'size'].includes(kind)) {
          await panel.locator('.ic-live-wb-aux').screenshot({path: testInfo.outputPath('v190-' + kind + '-' + entry + '.png')});
        }
        const changed = await edit(page, panel, kind, en);
        await panel.locator('.ic-footer-confirm').click();
        await expect(body).toHaveCount(0);
        if (entry === 'inline') {
          await expect(chip).toHaveText(originalChip);
          await card.locator('.lite-widget-preview > summary').click();
          await expect(inline).toBeVisible();
        } else {
          await expect(chip).toContainText(changed);
          if (kind === 'size') await expect(chip).toContainText('480');
          await chip.click();
          const popover = page.locator('.input-controls-popover');
          if (kind === 'angle') await expect(popover.getByRole('slider')).toHaveAttribute('aria-valuenow', '1');
          else await expect(popover.getByRole('spinbutton').first()).toHaveValue(changed);
          await expect(popover.locator('.ic-footer-reset')).toBeDisabled();
          await page.keyboard.press('Escape');
          await expect(chip).toBeFocused();
        }
      }
    });
    expect(errors).toEqual([]);
  });
}
