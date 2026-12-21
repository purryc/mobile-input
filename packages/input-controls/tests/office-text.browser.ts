import {test, expect, type Page} from '@playwright/test';
import {strToU8, zipSync} from 'fflate';

async function read(page: Page, name: string, parts: Record<string, string>) {
  const archive = zipSync(Object.fromEntries(Object.entries(parts).map(([path, text]) => [path, strToU8(text)])));
  return page.evaluate(async ({name, data, url}) => {
    const {readOfficeText} = await import(url);
    const file = new File([new Uint8Array(data)], name);
    return readOfficeText(file, new AbortController().signal);
  }, {name, data: [...archive], url: '/example/office-text.ts'});
}

test('office excerpts use body runs, numbered slides and referenced spreadsheet strings', async ({page}) => {
  await page.goto('/compact.html');
  expect(await read(page, '计划.docx', {
    'word/document.xml': '<w:document xmlns:w="urn:w"><w:p><w:r><w:t>产品</w:t></w:r><w:r><w:t>介绍</w:t></w:r></w:p></w:document>',
    'word/comments.xml': '<p><t>内部备注</t></p>',
  })).toBe('产品介绍');
  expect(await read(page, '发布.PPTX', {
    'ppt/slides/slide10.xml': '<a:p xmlns:a="urn:a"><a:r><a:t>答疑</a:t></a:r></a:p>',
    'ppt/slides/slide2.xml': '<a:p xmlns:a="urn:a"><a:r><a:t>现场演示</a:t></a:r></a:p>',
    'ppt/notesSlides/notesSlide1.xml': '<p><t>备注</t></p>',
  })).toBe('现场演示\n答疑');
  expect(await read(page, '统计.xlsx', {
    'xl/sharedStrings.xml': '<sst><si><t>未使用</t></si><si><t>注册人数</t></si></sst>',
    'xl/worksheets/sheet1.xml': '<sheetData><row><c t="s"><v>1</v></c><c t="inlineStr"><is><t>本周</t></is></c><c><v>52</v></c></row></sheetData>',
  })).toBe('注册人数\n本周\n52');
});

test('office passages omit notes, annotations and hidden worksheets', async ({page}) => {
  await page.goto('/compact.html');
  expect(await read(page, '说明.odp', {
    'content.xml': '<o:body xmlns:o="urn:o"><o:p>标题<o:annotation><o:p>批注</o:p></o:annotation></o:p><o:notes><o:p>讲稿</o:p></o:notes></o:body>',
  })).toBe('标题');
  expect(await read(page, '数据.xlsx', {
    'xl/workbook.xml': '<sheets xmlns:r="urn:r"><sheet r:id="r1" state="veryHidden"/><sheet r:id="r2"/></sheets>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="r1" Target="worksheets/sheet2.xml"/><Relationship Id="r2" Target="/xl/worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': '<row><c t="inlineStr"><is><t>可见</t></is></c></row>',
    'xl/worksheets/sheet2.xml': '<row><c t="inlineStr"><is><t>隐藏</t></is></c></row>',
  })).toBe('可见');
});

test('office excerpts limit expansion and skip unsupported or malformed content', async ({page}) => {
  await page.goto('/compact.html');
  const document = (body: string) => read(page, 'notes.docx', {'word/document.xml': body});
  expect(await document('<p><t>invalid</p>')).toBe('');
  expect(await document('<!DOCTYPE doc><p><t>untrusted</t></p>')).toBe('');
  expect(await document('<p><t>' + 'X'.repeat(2 * 1024 * 1024) + '</t></p>')).toBe('');
  expect(await document('<p><t>' + 'Y'.repeat(9200) + '</t></p>')).toHaveLength(8000);
  expect(await read(page, 'note.odt', {
    'content.xml': '<o:text xmlns:o="urn:o" xmlns:t="urn:t"><t:h>Notes</t:h><t:p>Highlights</t:p></o:text>',
  })).toBe('Notes\nHighlights');
});
