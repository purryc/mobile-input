import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import {controlKinds, parameterKinds} from '../../../packages/input-controls/src/types';
import inputContract from '../content/input-controls-contract.json';
import controlsPackage from '../../../packages/input-controls/package.json';
import coverage from '../content/extraction-coverage.json';
import bindings from '../content/component-bindings.json';
import definitions from '../../../docs/input-design-contract/definitions.json';
const root=path.resolve(import.meta.dirname,'../../..');
test('every registry ID is reviewed and shared variants reference one real owner',()=>{
 const records=coverage.records as Record<string,{kind:string;sharedOwner:string|null}>;
 assert.deepEqual(Object.keys(records).sort(),[...new Set([...definitions.components.map(c=>c.id),...Object.keys(bindings)])].sort());
 for(const [id,c] of Object.entries(records))if(c.sharedOwner)assert.ok(c.sharedOwner in bindings,id);
 for(const [id,b] of Object.entries(bindings)){assert.match(b.source,/^packages\/(?:ui|input-controls)\/src\//,id);assert.ok(readFileSync(path.join(root,b.source),'utf8').length);}
});
test('shared display imports never point into applications or perform product IO',()=>{
 for(const file of readdirSync(path.join(root,'packages/ui/src')).filter(f=>/\.tsx?$/.test(f))){
  const source=readFileSync(path.join(root,'packages/ui/src',file),'utf8');
  const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  for(const statement of ast.statements)if(ts.isImportDeclaration(statement)){
   const name=(statement.moduleSpecifier as ts.StringLiteral).text;
   assert.ok(name.startsWith('./')||name.startsWith('../../core/')||name==='../../../docs/liquid-glass-tokens.json'||['react','react-dom','lucide-react'].includes(name),file+': '+name);
  }
  assert.doesNotMatch(source,/\b(localStorage|sessionStorage|WebSocket|MobileNative|fetch|getUserMedia)\b/,file);
 }
});
test('product adapters never import documentation or A2UI',()=>{
 for(const file of readdirSync(path.join(root,'apps/web/src')).filter(f=>/\.tsx?$/.test(f))){
  const source=readFileSync(path.join(root,'apps/web/src',file),'utf8');
  assert.doesNotMatch(source,/from\s+['"][^'"]*(?:design-system|@a2ui)/,file);
 }
});


test('desktop registry tracks the installable package without borrowing design or runtime evidence', () => {
  assert.equal(inputContract.version, controlsPackage.version);
  assert.deepEqual(inputContract.kinds, [...controlKinds]);
  assert.equal(bindings['input-sketch'].zh, '桌面·手绘批注');
  assert.equal(bindings['input-sketch'].en, 'Desktop · Freehand annotation');
  assert.deepEqual([...parameterKinds], ['opacity', 'corner-radius', 'angle', 'font-size', 'spacing', 'stroke-width', 'size']);
  const controls = Object.entries(bindings).filter(([, entry]) => entry.source.startsWith('packages/input-controls/'));
  assert.deepEqual(controls.map(([id]) => id).sort(), controlKinds.map(kind => 'input-' + kind).sort());
  assert.equal(new Set(controls.map(([, entry]) => entry.export)).size, controlKinds.length);
  for (const kind of parameterKinds) {
    const entry = bindings[('input-' + kind) as keyof typeof bindings];
    assert.equal(entry.source, 'packages/input-controls/src/' + kind + '-widget.tsx');
    assert.equal('design' in entry, false);
    assert.equal('adoption' in entry && entry.adoption, 'standalone-react-preview');
    const snippet = readFileSync(path.join(root, 'packages/input-controls/example/integration', kind + '.tsx'), 'utf8');
    assert.ok(snippet.includes(entry.export), kind);
  }
});
