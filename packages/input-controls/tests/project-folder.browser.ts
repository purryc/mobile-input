import {strToU8, zipSync} from 'fflate';
import {mkdir, writeFile, copyFile, utimes} from 'node:fs/promises';
import {join} from 'node:path';
import {expect, test} from '@playwright/test';

for (const width of [1440, 390]) {
  test('both pickers share a local project, keep independent selections and support switching at ' + width, async ({page}, info) => {
    const project = info.outputPath('产品发布周');
    const other = info.outputPath('补充材料');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="teal"/></svg>';
    await Promise.all([other, join(project,'研发'), join(project,'运营'), join(project,'dist')].map(dir => mkdir(dir, {recursive:true})));
    await Promise.all([
      writeFile(join(project,'研发','产品介绍.md'),'研发内容'),
      writeFile(join(project,'运营','产品介绍.md'),'运营内容'),
      writeFile(join(project,'产品介绍PPT.txt'),'第一章'),
      writeFile(join(project,'无关.txt'),'out'),
      writeFile(join(project,'实拍照片.svg'),svg),
      writeFile(join(project,'dist','产品展示.svg'),svg),
      writeFile(join(other,'新项目.txt'),'another project'),
    ]);
    const modified = new Date(2025, 5, 12, 12);
    await utimes(join(project,'研发','产品介绍.md'), modified, modified);
    await utimes(join(other,'新项目.txt'), modified, modified);
    const uploads: string[] = [];
    page.on('request', request => {
      if (request.method() !== 'GET' || (request.url().startsWith('http') && request.url().includes('产品发布周'))) uploads.push(request.url());
    });
    await page.setViewportSize({width, height:850});
    await page.goto('/compact.html#/references');
    const docs = page.locator('[data-widget=document]');
    const gallery = page.locator('[data-widget=photo]');
    const inline = docs.locator('.lite-inline-panel');
    const galleryInline = gallery.locator('.lite-inline-panel');
    const docChip = docs.locator('[data-example=needs-input] .ic-sentence-token');
    const photoChip = gallery.locator('[data-example=needs-input] .ic-sentence-token');
    const popup = page.locator('.input-controls-popover');
    await expect(inline.locator('.ic-document-suggestions button')).toHaveCount(3);
    const dates = ['18','17','15'].map(day => new RegExp('^\\d+ B · 2026年12月' + day + '日$'));
    await expect(inline.locator('.ic-document-meta')).toHaveText(dates);
    await inline.screenshot({path:info.outputPath('document-dates.png')});
    await expect(inline.locator('.ic-document-file-list')).toHaveCount(0);
    await inline.getByRole('button',{name:'添加 演讲提纲.txt'}).click();
    await expect(inline.locator('.ic-document-suggestions')).not.toContainText('演讲提纲.txt');
    await expect(inline.getByRole('button',{name:'移除 演讲提纲.txt'})).toBeVisible();
    await inline.getByRole('button',{name:'重置'}).click();
    await expect(inline.locator('.ic-document-file-list')).toHaveCount(0);
    await docChip.click();
    await expect(popup.locator('.ic-document-meta')).toHaveText(dates);
    const choose = page.waitForEvent('filechooser');
    await popup.getByRole('button',{name:'选择项目文件夹'}).click();
    await (await choose).setFiles(project);
    await expect(popup.locator('.ic-reference-folder')).toHaveText('产品发布周');
    await expect(popup.locator('.ic-document-suggestions button')).toHaveCount(3);
    await expect(popup.locator('.ic-document-suggestions')).not.toContainText('无关');
    await expect(popup.locator('.ic-document-file-list')).toHaveCount(0);
    await expect(popup.getByRole('button',{name:'添加 运营/产品介绍.md'})).toBeVisible();
    await expect(popup.getByRole('button',{name:'添加 运营/产品介绍.md'}).locator('.ic-document-summary')).toHaveText('运营内容');
    await expect(popup.getByRole('button',{name:'添加 研发/产品介绍.md'}).locator('small')).toHaveText('研发 · 12 B · 2025年6月12日');
    await popup.getByRole('button',{name:'添加 研发/产品介绍.md'}).press('Enter');
    await expect(docChip).toHaveAttribute('data-semantic-state','object-bound');
    await popup.getByRole('button',{name:'查看 产品介绍.md'}).click();
    await expect(page.getByRole('dialog',{name:'产品介绍.md'})).toContainText('研发内容');
    await page.keyboard.press('Escape');
    if (!await popup.isVisible()) await docChip.click();
    await popup.getByRole('button',{name:'移除 产品介绍.md'}).click();
    await expect(docChip).toHaveAttribute('data-semantic-state','needs-input');
    await page.keyboard.press('Escape');
    await expect(inline.locator('.ic-document-file-list')).toHaveCount(0);
    await expect(galleryInline.locator('.ic-gallery-suggestions button')).toHaveCount(1);
    await expect.poll(() => galleryInline.locator('.ic-gallery-suggestions img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBe(120);
    await photoChip.click();
    await popup.getByRole('button',{name:'实拍照片.svg',exact:true}).click();
    await expect(photoChip).toHaveAttribute('data-semantic-state','needs-input');
    await popup.getByRole('button',{name:'确认图片选择'}).click();
    await expect(photoChip).toHaveAttribute('data-semantic-state','object-bound');
    await expect(galleryInline.locator('.ic-demo-material')).toHaveCount(0);
    const change = page.waitForEvent('filechooser');
    await galleryInline.getByRole('button',{name:'切换项目文件夹'}).click();
    await (await change).setFiles(other);
    await expect(galleryInline.getByRole('status')).toContainText('暂无可推荐的图片');
    await expect(inline.locator('.ic-document-suggestions strong')).toHaveText('新项目.txt');
    await expect(inline.locator('.ic-document-summary')).toHaveText('another project');
    await expect(photoChip).toHaveAttribute('data-semantic-state','object-bound');
    await page.getByRole('button',{name:'EN', exact:true}).click();
    await expect(inline.getByRole('button',{name:'Add 新项目.txt'})).toBeVisible();
    await expect(inline.locator('.ic-document-meta')).toHaveText('15 B · Jun 12, 2025');
    await expect(galleryInline.getByRole('status')).toContainText('No matching images');
    await inline.getByRole('button',{name:'Disconnect project folder'}).click();
    await expect(galleryInline.getByRole('button',{name:'Slide cover'})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(uploads).toEqual([]);
  });
}

test('local document passages surface matches beyond the first three filenames with no uploads', async ({page}, info) => {
  const project = info.outputPath('培训项目');
  await mkdir(project, {recursive:true});
  await copyFile('example/fixtures/product-brief.pdf', join(project,'手册.pdf'));
  await writeFile(join(project,'讲稿.docx'), zipSync({'word/document.xml':strToU8(
    '<w:document xmlns:w="urn:w"><w:p><w:t>第一节</w:t></w:p><w:p><w:t>演示产品介绍的完整流程。</w:t></w:p></w:document>')}));
  await writeFile(join(project,'反馈.xlsx'), zipSync({'xl/worksheets/sheet1.xml': strToU8(
    '<sheetData><row><c t="inlineStr"><is><t>产品展示满意度</t></is></c></row></sheetData>')}));
  for (const file of ['会议.md','日历.txt','备注.txt']) await writeFile(join(project,file),'议程安排');
  await writeFile(join(project,'密码.txt'),'产品介绍 PPT 演示 实拍照片');
  const requests: string[] = [];
  page.on('request', request => {
    if (request.method() !== 'GET' || /^https?:/.test(request.url()) && new URL(request.url()).origin !== new URL(page.url()).origin && page.url() !== 'about:blank') {
      requests.push(request.url());
    }
  });
  await page.goto('/compact.html#/document');
  const inline = page.locator('[data-widget=document] .lite-inline-panel');
  const rows = inline.locator('.ic-document-suggestions');
  const choose = page.waitForEvent('filechooser');
  await inline.getByRole('button', {name: '选择项目文件夹'}).click();
  await (await choose).setFiles(project);
  await expect(rows).toContainText('Product introduction - sample reference', {timeout:10000});
  await expect(rows).toContainText('演示产品介绍的完整流程。');
  await expect(rows).toContainText('产品展示满意度');
  await expect(rows.getByRole('button')).toHaveCount(3);
  for (const mark of ['PDF','W','X']) await expect(rows.locator('[data-format="' + mark + '"]')).toBeVisible();
  await expect(inline.locator('.ic-document-file-list')).toHaveCount(0);
  await inline.screenshot({path: info.outputPath('document-search.png')});
  await rows.getByRole('button', {name:'添加 讲稿.docx'}).click();
  await expect(rows).not.toContainText('讲稿.docx');
  await expect(rows).not.toContainText('密码');
  await expect(inline.getByRole('button', {name:'移除 讲稿.docx'})).toBeVisible();
  await expect(rows.getByRole('button')).toHaveCount(3);
  expect(requests).toEqual([]);
});
