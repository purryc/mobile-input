import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {existsSync} from 'node:fs';
import {controlOptionArtwork} from '../src/choice-widget';
import {renderToStaticMarkup} from 'react-dom/server';
import {ExpertWidget, expertsDefinition, skillsDefinition} from '../src/index';
import {artifactCapabilities} from '../example/artifact-capabilities';

test('every artifact references exactly one valid expert and skill; existing IDs stay available', () => {
  assert.equal(expertsDefinition.options.length, 11);
  assert.equal(skillsDefinition.options.length, 26);
  for (const definition of [expertsDefinition, skillsDefinition]) {
    assert.equal(new Set(definition.options.map(o=>o.id)).size, definition.options.length);
    for (const o of definition.options) assert.ok(o.zh && o.en && o.detail && o.detailEn);
  }
  for (const row of artifactCapabilities) {
    assert.ok(expertsDefinition.options.some(o=>o.id===row.expertId), row.id);
    assert.ok(skillsDefinition.options.some(o=>o.id===row.skillId), row.id);
  }
  for (const id of ['ppt','writer','sales','finance','procurement','delivery']) {
    assert.ok(expertsDefinition.options.some(o=>o.id===id));
  }
});
test('ExpertWidget uses packaged defaults but honors custom host definitions', () => {
  const props = {owner:'draft', language:'en', onEvent() {},
    binding:{id:'expert', kind:'expert' as const, origin:'manual' as const, value:['software-engineer']}};
  const html = renderToStaticMarkup(createElement(ExpertWidget, props));
  assert.match(html, /aria-label="Senior software engineer"[^>]*aria-pressed="true"/);
  const custom = {...expertsDefinition,options:[{id:'custom',zh:'自定义',en:'Custom expert'}]};
  const overridden = renderToStaticMarkup(createElement(ExpertWidget,{...props,definition:custom}));
  assert.match(overridden,/aria-label="Custom expert"/);
  assert.doesNotMatch(overridden,/Senior software engineer/);
});

test('every packaged expert and skill resolves to locally bundled artwork', () => {
  for (const [kind,definition] of [['expert',expertsDefinition],['skills',skillsDefinition]] as const) {
    for (const option of definition.options) {
      const asset=controlOptionArtwork(kind,option.id);
      assert.ok(asset,`${kind}:${option.id} is missing artwork`);
      assert.ok(existsSync(new URL('../public/'+asset,import.meta.url)),asset);
    }
  }
  assert.equal(controlOptionArtwork('expert','host-custom-role'),undefined);
});
