import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectDocumentExcerpt, recommendProjectFiles, type ProjectReference} from '../src/project-references';

function reference(path: string, lastModified = 1, id = path): ProjectReference {
  const name = path.split(/[\\/]/).at(-1)!;
  return {id, path, file: new File([], name, {lastModified})};
}

test('matches partial Chinese phrases and prefers names over folder-only matches', () => {
  const product = reference('市场/产品介绍.pdf');
  const manual = reference('文档/产品手册.docx', 50);
  const byFolder = reference('产品/参考资料.md', 100);
  const newest = reference('会议纪要.txt', 200);
  const items = Object.freeze([newest, byFolder, manual, product]);
  const results = recommendProjectFiles(items, 'document', '做一份产品介绍 PPT，讲十分钟。');
  assert.deepEqual(results, [product, manual, byFolder]);
  assert.equal(results[0], product);
  assert.equal(items[0], newest);
});

test('matches English words across separators and camel case, preserving same names from distinct folders', () => {
  const a = reference('Product Presentation/hero.png', 1);
  const b = reference('Other/hero.png', 2);
  const c = reference('ProductShots\\productPresentation.JPG', 1);
  const items = [b, a, c, a, reference('extra.png', 4, c.id)];
  assert.deepEqual(recommendProjectFiles(items, 'photo', 'Prepare a PRODUCT presentation'), [c, a, b]);
});

test('falls back to the newest file and applies the limit to unique IDs', () => {
  const a = reference('a.txt', 1), b = reference('b.txt', 2), c = reference('c.txt', 3);
  const items = [a, b, c, c];
  assert.deepEqual(recommendProjectFiles(items, 'document', 'unrelated', 2), [c, b]);
  assert.deepEqual(recommendProjectFiles(items, 'document', ''), [c, b, a]);
  assert.deepEqual(recommendProjectFiles(items, 'document', '', 0), []);
  assert.deepEqual(recommendProjectFiles(items, 'document', '', -1), []);
});

test('gallery and document recommendations stay separate without opening any file', () => {
  const docs = ['pdf', 'md', 'txt', 'csv', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt'];
  const photos = ['jpg', 'jpeg', 'png', 'gif', 'SVG', 'webp', 'avif', 'heic'];
  const items = [...docs, ...photos, 'exe', 'zip', 'js', 'png.exe', 'mp4'].map(ext => {
    const name = 'file.' + ext;
    // Reading a file method, including text() or arrayBuffer(), is a test failure.
    const file = new Proxy({name, lastModified: 1}, {get(target, key) {
      assert.ok(key === 'name' || key === 'lastModified');
      return target[key];
    }}) as File;
    return {id: ext, path: name, file};
  });
  assert.deepEqual(recommendProjectFiles(items, 'document', '', 30).map(x => x.id), docs);
  assert.deepEqual(recommendProjectFiles(items, 'photo', '', 30).map(x => x.id), photos);
});

test('ignores hidden, dependency, generated and sensitive paths, including with Windows separators', () => {
  const paths = [
    '.notes.txt', 'folder/.git/photo.png', 'a/node_modules/notes.md', 'dist/poster.png',
    'build/result.pdf', 'src\\generated\\chart.jpg', 'out/report.md', 'vendor/sub/chart.png',
    'private/team.jpg', '密码清单.xlsx', '身份证正面.png', 'secrets.csv', 'accessToken.txt',
    'credentials.pdf', 'API-key.txt', '~$slides.pptx', '../outside.pdf', '/etc/report.csv', 'C:\\docs\\file.pdf',
  ];
  const items = paths.map(path => reference(path));
  assert.deepEqual(recommendProjectFiles(items, 'document', '密码'), []);
  assert.deepEqual(recommendProjectFiles(items, 'photo', '身份证'), []);
});

test('document ranking uses a matching excerpt; the folder remains the host boundary', () => {
  const task = '产品介绍 PPT';
  const summary = projectDocumentExcerpt('例会。\n' + '旧内容'.repeat(55) + '。产品介绍与演示步骤。预算另附。', task);
  assert.equal(summary, '产品介绍与演示步骤。');
  const match = {...reference('one.md'), summary};
  const hidden = {...reference('.private/two.md'), summary};
  const recent = reference('周会.txt',99);
  assert.deepEqual(recommendProjectFiles([recent, hidden, match], 'document', task), [match, recent]);
  assert.equal(projectDocumentExcerpt('  \n',task), '');
  assert.equal(projectDocumentExcerpt('产品介绍密码：123456。产品介绍的步骤。', task), '产品介绍的步骤。');
  assert.match(projectDocumentExcerpt('其他事项'.repeat(13) + '产品介绍的步骤。', task).slice(0,26), /产品介绍/);
  assert.equal(projectDocumentExcerpt('# 投影片\n客户反馈', '客户'), '客户反馈');
  assert.equal(projectDocumentExcerpt('Agenda. Product introduction follows. Review.', 'product'), 'Product introduction follows.');
});
