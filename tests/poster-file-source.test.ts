import test from 'node:test';
import assert from 'node:assert/strict';
import {createPoster} from '../packages/core/workbuddy-poster';
import {sellingPointFileTargets} from '../packages/core/poster-file-source';
import {captionsFromFile} from '../scripts/poster-file-source';

test('file references resolve caption scope without changing icons or unrelated content',()=>{
  const p=createPoster('折叠PC海报');
  assert.deepEqual(sellingPointFileTargets('左侧的卖点更新可以根据我本地的卖点文件',p),['caption1','caption2','caption3']);
  assert.deepEqual(sellingPointFileTargets('根据本地文件更新第二行卖点',p),['caption2']);
  assert.deepEqual(sellingPointFileTargets('根据这个文档更新',p,'caption3'),['caption3']);
  assert.deepEqual(sellingPointFileTargets('根据文件更新主标题',p,'caption3'),[]);
  assert.deepEqual(sellingPointFileTargets('不用文件，第二行改成折叠随行',p),[]);
  assert.deepEqual(sellingPointFileTargets('左侧卖点改成轻薄',p),[]);
});

test('source extraction verifies quotes and exact requested rows, rejects unsupported and insufficient sources',async()=>{
  const signal=new AbortController().signal;
  const input={prompt:'根据文件更新第二行卖点',targets:['caption2'],file:{name:'卖点.txt',mime:'text/plain',data:Buffer.from('折叠后便于携带。').toString('base64')}};
  let output:any={captions:[{target:'caption2',text:'折叠随行',evidence:'折叠后便于携带。'}],message:''};
  const models={text:Object.assign(async(parts:any[])=>{
    assert.ok(JSON.stringify(parts).includes('折叠后便于携带'));return output;
  },{model:'test'})};
  assert.equal((await captionsFromFile(input,models,signal)).captions[0].text,'折叠随行');
  output.captions[0].text='折叠后随时轻松携带出行';
  await assert.rejects(captionsFromFile(input,models,signal),/超过8个字/);
  output.captions[0].text='折叠随行';
  output.captions[0].evidence='电池续航三天';
  await assert.rejects(captionsFromFile(input,models,signal),/核对/);
  output={captions:[],message:'没有第二条卖点依据'};
  await assert.rejects(captionsFromFile(input,models,signal),/没有第二条/);
  output={captions:[{target:'caption1',text:'折叠随行',evidence:'折叠后便于携带。'}]};
  await assert.rejects(captionsFromFile(input,models,signal),/核对/);
  await assert.rejects(captionsFromFile({...input,file:{...input.file,mime:'application/pdf'}},models,signal),/PDF 内容无效/);
});

test('optional slide explanations require explicit opt-in and remain source grounded',async()=>{
 const signal=new AbortController().signal;
 const input={prompt:'卖点和说明一起更新',targets:['caption1'],file:{name:'reference.txt',mime:'text/plain',data:Buffer.from('展开屏幕可同时对照多份资料。').toString('base64')}};
 let description='展开后可同时对照多份资料。';
 const models={text:Object.assign(async()=>({captions:[{target:'caption1',text:'大屏对照',description,evidence:'展开屏幕可同时对照多份资料。'}],message:''}),{model:'test'})};
 assert.equal((await captionsFromFile(input,models,signal)).captions[0].description,undefined);
 assert.equal((await captionsFromFile({...input,includeDescriptions:true},models,signal)).captions[0].description,description);
 description='';await assert.rejects(captionsFromFile({...input,includeDescriptions:true},models,signal),/说明/);
 description='长'.repeat(37);await assert.rejects(captionsFromFile({...input,includeDescriptions:true},models,signal),/说明/);
});
