import {expect, test, type Locator, type Page} from '@playwright/test';

type CameraFixture = Window & {
  media: {requests: MediaStreamConstraints[]; streams: MediaStream[]};
};

async function camera(page: Page) {
  await page.addInitScript(() => {
    const media: CameraFixture['media'] = {requests: [], streams: []};
    (window as unknown as CameraFixture).media = media;
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async (request: MediaStreamConstraints) => {
        media.requests.push(request);
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        const c = canvas.getContext('2d')!;
        const stream = canvas.captureStream(24);
        media.streams.push(stream);
        let frame = 0;
        const timer = setInterval(() => {
          if (!stream.active) clearInterval(timer);
          c.fillStyle = '#2c4c78';
          c.fillRect(0, 0, 640, 360);
          c.fillStyle = '#93bede';
          c.fillRect((frame++ * 3) % 640, 120, 120, 120);
        }, 40);
        return stream;
      },
    });
  });
}

const tracks = (page: Page) => page.evaluate(() => (window as unknown as CameraFixture)
  .media.streams.map(stream => stream.getVideoTracks()[0].readyState));
const button = (host: Locator, name: string) => host.getByRole('button', {name, exact: true});
const videoSize = (host: Locator) => host.locator('video[controls]').evaluate((v: HTMLVideoElement) =>
  v.readyState >= 2 ? [v.videoWidth, v.videoHeight] : []);

async function openVideo(page: Page) {
  await page.goto('/#/scanner');
  await page.locator('.ic-sentence-token').first().click();
  const panel = page.locator('.input-controls-popover');
  await button(panel, 'Video').click();
  await expect(button(panel, 'Start recording')).toBeEnabled();
  return panel;
}

async function recordVideo(panel: Locator) {
  await button(panel, 'Start recording').click();
  await expect(panel.getByRole('timer')).toContainText('0:01');
  await button(panel, 'Stop recording').click();
  await expect.poll(() => videoSize(panel)).toEqual([640, 360]);
}

test('camera opens in scan, keeps the live view on keyboard and touch changes and releases on collapse', async ({page}, info) => {
  await camera(page);
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/compact.html#/scanner');
  const card = page.locator('[data-widget=scanner]');
  const inline = card.locator('.lite-inline-panel');
  const disclosure = card.locator('.lite-widget-preview > summary');
  const chip = card.locator('[data-example=needs-input] .ic-sentence-token');
  const popover = page.locator('.input-controls-popover');
  const expectScan = async (panel: Locator) => {
    await expect(button(panel, '文档扫描')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(panel, '拍摄')).toBeEnabled();
    await expect(panel.locator('.ic-demo-crop-box')).toHaveCount(0);
    expect(await panel.locator('.ic-scanner-frame').evaluate(el => getComputedStyle(el, '::before').content)).toContain('+');
  };
  await expect(button(inline, '启动取景')).toBeVisible();
  expect(await tracks(page)).toEqual([]);
  await button(inline, '启动取景').click();
  await expectScan(inline);
  await disclosure.click();
  await expect.poll(() => tracks(page)).toEqual(['ended']);
  await disclosure.click();
  await expectScan(inline);
  await chip.click();
  await expectScan(popover);
  await popover.screenshot({path: info.outputPath('scan-zh-390.png')});
  const modes = popover.getByRole('group', {name: '相机模式'});
  await expect(modes.getByRole('button')).toHaveText(['拍照', '录像', '文档扫描']);
  await button(modes, '文档扫描').press('ArrowLeft');
  await expect(button(modes, '录像')).toBeFocused();
  await expect(button(popover, '开始录像')).toBeEnabled();
  await expect(popover.getByRole('timer')).toHaveCount(0);
  const cdp = await page.context().newCDPSession(page);
  const {x, y, width, height} = (await modes.boundingBox())!;
  const point = (fraction: number) => [{x: x + width * fraction, y: y + height / 2}];
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: point(.48)});
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: point(.84)});
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await cdp.detach();
  await expect(button(modes, '拍照')).toHaveAttribute('aria-pressed','true');
  await expect(button(popover, '拍摄')).toBeEnabled();
  await button(modes, '文档扫描').click();
  await expectScan(popover);
  expect(await tracks(page)).toEqual(['ended', 'ended', 'live']);
  await page.keyboard.press('Escape');
  await expect(button(inline, '启动取景')).toBeVisible();
  await expect.poll(() => tracks(page)).toEqual(['ended', 'ended', 'ended']);
});

test('camera shutter keeps its centered hit area while the white or red disc becomes a stop square', async ({page}) => {
  await camera(page);
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/#/scanner');
  await page.locator('.ic-sentence-token').first().click();
  const panel = page.locator('.input-controls-popover');
  const shutter = panel.locator('.ic-camera-shutter');
  const check = async (name: string, state: 'white' | 'red' | 'stop') => {
    await expect(shutter).toHaveAccessibleName(name);
    await expect(shutter).toBeEnabled();
    await expect(shutter).toHaveText('');
    await expect(shutter.locator('svg')).toHaveCount(0);
    const frame = (await panel.locator('.ic-scanner-frame').boundingBox())!;
    const box = (await shutter.boundingBox())!;
    expect(box).toMatchObject({width: 56, height: 56});
    expect(Math.abs(box.x + box.width / 2 - frame.x - frame.width / 2)).toBeLessThan(1);
    await expect(shutter).toHaveCSS('border-radius', '50%');
    const mark = await shutter.evaluate(node => {
      const style = getComputedStyle(node, '::before');
      return {color: style.backgroundColor, width: style.width, height: style.height,
        radius: style.borderRadius, duration: style.transitionDuration};
    });
    expect(mark.duration).toBe('0s');
    expect(mark.height).toBe(mark.width);
    expect(mark.width).toBe(state === 'stop' ? '22px' : '44px');
    expect(mark.radius).toBe(state === 'stop' ? '5px' : '50%');
    if (state === 'white') expect(mark.color).toBe('rgb(255, 255, 255)');
    else {
      const [r, g, b] = mark.color.match(/\d+/g)!.map(Number);
      expect(r).toBeGreaterThan(200);
      expect(Math.max(g, b)).toBeLessThan(110);
    }
    return box.y - frame.y;
  };
  const initial = await check('Capture', 'white');
  await button(panel, 'Photo').click();
  expect(await check('Capture', 'white')).toBe(initial);
  await button(panel, 'Video').click();
  expect(await check('Start recording', 'red')).toBe(initial);
  await shutter.press('Space');
  expect(await check('Stop recording', 'stop')).toBe(initial);
  await expect(panel.getByRole('timer')).toContainText('0:01');
  await shutter.press('Enter');
  await expect.poll(() => videoSize(panel)).toEqual([640, 360]);
});

test('camera video waits for intent, previews a silent clip and supports pending deletion', async ({page}, info) => {
  await camera(page);
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/compact.html#/scanner');
  const panel = page.locator('[data-widget=scanner] .lite-inline-panel');
  await expect(button(panel, '录像')).toHaveAttribute('aria-pressed', 'false');
  expect(await tracks(page)).toEqual([]);
  await button(panel, '录像').click();
  await expect(button(panel, '开始录像')).toBeEnabled();
  await expect(panel.getByRole('timer')).toHaveCount(0);
  for (const name of ['拍照', '文档扫描', '录像']) await button(panel, name).click();
  expect(await tracks(page)).toEqual(['live']);
  expect(await page.evaluate(() => (window as unknown as CameraFixture).media.requests))
    .toEqual([{video: true, audio: false}]);
  await button(panel, '开始录像').click();
  await expect(panel.getByRole('timer')).toContainText('0:01');
  await expect(button(panel, '确认材料')).toBeDisabled();
  await panel.screenshot({path: info.outputPath('recording-zh-390.png')});
  await button(panel, '停止录像').click();
  await expect.poll(() => videoSize(panel)).toEqual([640, 360]);
  await expect(panel.locator('.ic-demo-crop-box')).toHaveCount(0);
  await expect(button(panel, '确认材料')).toBeEnabled();
  await expect.poll(() => tracks(page)).toEqual(['ended']);
  await panel.screenshot({path: info.outputPath('preview-zh-390.png')});
  await panel.getByRole('button', {name: /^移除 camera\./}).click();
  await expect(button(panel, '确认材料')).toBeDisabled();
  await expect(panel.locator('video')).toHaveCount(0);
});

test('camera video retakes preserve the original until successful, confirm, replay and remove', async ({page}, info) => {
  await camera(page);
  await page.setViewportSize({width: 390, height: 844});
  const panel = await openVideo(page);
  const current = page.getByTestId('current-value');
  const captures = async () => JSON.parse(await current.innerText()).captures;
  const tiles = page.locator('.controls-preview-stage > .ic-demo-materials .ic-demo-material');
  await expect.poll(() => panel.locator('.ic-demo-capture-modes button')
    .evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth))).toBe(true);
  await recordVideo(panel);
  await expect(tiles).toHaveCount(0);
  const first = await captures();
  expect(first).toEqual([expect.objectContaining({name: expect.stringMatching(/^camera\.(webm|mp4)$/), confirmed: false})]);
  await button(panel, 'Retake').click();
  await button(panel, 'Start recording').click();
  const cancel = button(panel, 'Cancel');
  await expect(cancel).toBeVisible();
  const stopBounds = (await button(panel, 'Stop recording').boundingBox())!;
  expect(stopBounds.x + stopBounds.width).toBeLessThanOrEqual((await cancel.boundingBox())!.x);
  await panel.screenshot({path: info.outputPath('recording-en-390.png')});
  await cancel.click();
  await expect.poll(() => tracks(page)).toEqual(['ended', 'ended']);
  await expect.poll(() => videoSize(panel)).toEqual([640, 360]);
  expect(await captures()).toEqual(first);
  await button(panel, 'Retake').click();
  await recordVideo(panel);
  const second = await captures();
  expect(second).toHaveLength(1);
  expect(second[0].confirmed).toBe(false);
  await button(panel, 'Confirm materials').click();
  await expect(tiles).toHaveCount(1);
  await expect(tiles).toHaveAttribute('data-capture-kind', 'scanner');
  await expect(current).toContainText('"confirmed": true');
  await tiles.locator('button[title]').click();
  await expect.poll(() => videoSize(page.getByRole('dialog'))).toEqual([640, 360]);
  await page.keyboard.press('Escape');
  await tiles.locator('.ic-demo-remove').click();
  await expect(tiles).toHaveCount(0);
  await expect(current).toContainText('"captures": []');
});

test('camera video discards active recordings on mode change or popover close', async ({page}) => {
  await camera(page);
  const panel = await openVideo(page);
  await button(panel, 'Start recording').click();
  await expect(panel.getByRole('timer')).toBeVisible();
  await button(panel, 'Photo').click();
  await expect(button(panel, 'Capture')).toBeEnabled();
  expect(await tracks(page)).toEqual(['ended', 'live']);
  await button(panel, 'Video').click();
  await button(panel, 'Start recording').click();
  await expect(panel.getByRole('timer')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect.poll(() => tracks(page)).toEqual(['ended', 'ended']);
  await expect(page.getByTestId('current-value')).toContainText('"captures": []');
});

test('camera video handles disconnect and an owner switch without adopting stale bytes', async ({page}, info) => {
  await camera(page);
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/tests/lifecycle.html');
  const panel = page.locator('.ic-demo-capture-panel');
  await button(panel, 'Video').click();
  await button(panel, 'Start recording').click();
  await expect(panel.getByRole('timer')).toBeVisible();
  await panel.screenshot({path: info.outputPath('recording-en-owner.png')});
  await page.evaluate(() => {
    const device = (window as unknown as CameraFixture).media.streams.at(-1)!.getVideoTracks()[0];
    device.stop();
    device.dispatchEvent(new Event('ended'));
  });
  await expect(panel.getByRole('alert')).toContainText('Camera disconnected');
  await expect(page.locator('output')).toBeEmpty();
  await button(panel, 'Retry').click();
  await button(panel, 'Start recording').click();
  await expect(panel.getByRole('timer')).toBeVisible();
  await page.getByRole('button', {name: 'Switch owner'}).click();
  await expect.poll(() => tracks(page)).toEqual(['ended', 'ended', 'live']);
  await expect(panel.getByRole('timer')).toHaveCount(0);
  await page.getByRole('button', {name: 'Hide'}).click();
  await expect.poll(() => tracks(page)).toEqual(['ended', 'ended', 'ended']);
  await expect(page.locator('output')).toBeEmpty();
});

test('camera video releases on unsupported recorder and leaves photo available', async ({page}) => {
  await camera(page);
  await page.addInitScript(() => Object.defineProperty(window, 'MediaRecorder', {value: undefined}));
  const panel = await openVideo(page);
  await button(panel, 'Start recording').click();
  await expect(panel.getByRole('alert')).toContainText('Video recording unavailable');
  expect(await tracks(page)).toEqual(['ended']);
  await expect(page.getByTestId('current-value')).toContainText('"captures": []');
  await button(panel, 'Photo').click();
  await button(panel, 'Capture').click();
  await expect(panel.locator('img[alt="photo.png"]')).toBeVisible();
  expect(await tracks(page)).toEqual(['ended', 'ended']);
});

const moveAnchor = (anchor: Locator, y: number) => anchor.evaluate((element, target) => {
  window.scrollBy({top: element.getBoundingClientRect().top - target, behavior: 'instant'});
}, y);

async function expectPlacement(page: Page, anchor: Locator, direction: 'above'|'below') {
  const panel = page.locator('.input-controls-popover');
  await expect.poll(async () => {
    const chip = (await anchor.boundingBox())!;
    const box = (await panel.boundingBox())!;
    return direction === 'above' ? chip.y - box.y - box.height : box.y - chip.y - chip.height;
  }).toBeCloseTo(8, 0);
  expect(await panel.evaluate(el => {
    const b = el.getBoundingClientRect();
    return b.top >= 7 && b.bottom <= innerHeight - 7 && b.left >= 7 && b.right <= innerWidth - 7;
  })).toBe(true);
}

test('camera placement follows scrolling and expanded content, keeping the footer reachable', async ({page}, info) => {
  await camera(page);
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/compact.html#/scanner');
  const anchor = page.locator('[data-widget=scanner] [data-example=needs-input] .controls-chip-anchor');
  const panel = page.locator('.input-controls-popover');
  await moveAnchor(anchor, 515);
  await anchor.locator('.ic-sentence-token').click();
  await expect(button(panel, '拍摄')).toBeEnabled();
  await expectPlacement(page, anchor, 'above');
  await panel.locator('.ic-footer-reset').click();
  await expect(button(panel, '启动取景')).toBeVisible();
  await expectPlacement(page, anchor, 'above');
  await button(panel, '录像').click();
  await expect(button(panel, '开始录像')).toBeEnabled();
  await expectPlacement(page, anchor, 'above');
  await moveAnchor(anchor, 125);
  await expectPlacement(page, anchor, 'below');
  await moveAnchor(anchor, 761);
  await expectPlacement(page, anchor, 'above');
  await page.screenshot({path: info.outputPath('camera-up-390.png')});
  await page.setViewportSize({width: 390, height: 490});
  await moveAnchor(anchor, 242);
  await expectPlacement(page, anchor, 'above');
  await button(panel, '开始录像').click();
  await button(panel, '取消').click();
  await expect(button(panel, '启动取景')).toBeVisible();
  await expectPlacement(page, anchor, 'above');
  await panel.locator('.ic-widget-footer').scrollIntoViewIfNeeded();
  await expect(panel.locator('.ic-widget-footer')).toBeInViewport({ratio: 1});
  await page.keyboard.press('Escape');
  await expect(anchor.locator('.ic-sentence-token')).toBeFocused();
});

test('panel stays fixed during a slider drag then follows the Chip', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/compact.html#/opacity');
  const anchor = page.locator('[data-widget=opacity] [data-example=default-selected] .controls-chip-anchor');
  await moveAnchor(anchor, 550);
  await anchor.locator('.ic-sentence-token').click();
  const slider = page.locator('.input-controls-popover').getByRole('slider');
  const rail = (await slider.boundingBox())!;
  await page.mouse.move(rail.x + 8, rail.y + rail.height / 2);
  await page.mouse.down();
  await moveAnchor(anchor, 760);
  await page.mouse.move(rail.x + rail.width - 2, rail.y + rail.height / 2, {steps: 8});
  expect((await slider.boundingBox())!.y).toBeCloseTo(rail.y, 1);
  await page.mouse.up();
  await expectPlacement(page, anchor, 'above');
});
