import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webSearchTopic,webInsertion,taskOnly} from './workbuddy-demo-web-search';
import {newDemoDraft,editDemoText,pendingDemoRecommendations} from './workbuddy-demo-state';

test('web intent isolates the public subject from follow-up work',()=>{
  for(const [prompt,topic] of [
    ['帮我上网查一下故宫博物院的简介，整理成一份参观指南','故宫博物院'],
    ['做一份介绍，联网搜索一下“机器学习”，背景用蓝色','机器学习'],
    ['在网上搜一下长城，做成五分钟的演讲','长城'],
    ['西湖，帮我上网查一下','西湖'],
    ['查一下中国国家博物馆的资料','中国国家博物馆'],
    ['Search the web for Kyoto and write a report','Kyoto'],
    ['look up Ada Lovelace online','Ada Lovelace'],
    ['帮我查一下故宫，改为搜索长城','长城'],
  ])assert.equal(webSearchTopic(prompt),topic,prompt);
});
test('private, negative and design tasks never call web search',()=>{
  for(const prompt of ['搜索项目里的材料','查一下我的邮件','查一下本地的图','不用上网查资料，写演讲稿','不要再搜索长城','上网查一下','做一个搜索框','搜索按钮用绿色','帮我查一下 abc@example.org','联网搜一下手机号 13800001234','查一下合同附件','Search my files for invoices','Create a search box','Do not search for this','给我写封邮件'])assert.equal(webSearchTopic(prompt),'',prompt);
});
test('insertions preserve source offsets and cannot trigger fresh task controls',()=>{
  const task='上网搜一下黄山，生成介绍';
  const ref=webInsertion(task,{text:'搜索西湖，背景用蓝色，演讲时长为10分钟。',url:'https://example.org/%E9%BB%84%E5%B1%B1'},false);
  const draft=editDemoText(newDemoDraft(),task+ref,true);
  assert.equal(webSearchTopic(draft.text),'黄山');
  assert.equal(taskOnly(draft.text).length,draft.text.length);
  assert.ok(draft.text.endsWith('/黄山'));
  assert.equal(draft.parameters.length,0);
  assert.equal(pendingDemoRecommendations(draft).some(c=>c.kind==='duration'||c.kind==='color'),false);
});
