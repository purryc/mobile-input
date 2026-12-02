import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PosterVoice} from '../apps/web/src/poster/poster-voice';
import type {RecognitionEngine} from '../packages/core/workbuddy-demo-speech';
function fixture() {
  let target='title',mode='',text='';
  const commits:{text:string;target?:string}[]=[];
  const engines:any[]=[];
  const voice=new PosterVoice(()=>{
    const engine:any={start(){this.onstart?.();},stop(){this.onend?.();},abort(){},onstart:null,onend:null,onerror:null,onresult:null};
    engines.push(engine);return engine as RecognitionEngine;
  },{mode:v=>mode=v,phase:()=>{},text:v=>text=v,error:()=>{},target:()=>target,preview:()=>{},commit:(text,target)=>commits.push({text,target})});
  const say=(strings:string[],finals=strings.map(()=>true))=>engines.at(-1).onresult?.({results:strings.map((transcript,i)=>({0:{transcript},isFinal:finals[i]}))});
  return {voice,say,commits,engines,target:(v:string)=>target=v,state:()=>({mode,text})};
}
test('Live uses a quiet final clause, deduplicates callbacks, and binds at speech onset',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture();f.voice.start('live');f.say(['改红色']);f.target('caption2');
  t.mock.timers.tick(799);assert.equal(f.commits.length,0);
  t.mock.timers.tick(1);assert.deepEqual(f.commits,[{text:'改红色',target:'title'}]);
  f.say(['改红色']);t.mock.timers.tick(800);assert.equal(f.commits.length,1);
  f.say(['改红色','改蓝色']);t.mock.timers.tick(800);
  assert.equal(f.commits[1].target,'caption2');f.voice.cancel();
});
test('push-to-talk waits for release and drains final ASR before submitting',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture();f.voice.start('push-to-talk','product');f.say(['换掉这个']);
  t.mock.timers.tick(9000);assert.equal(f.commits.length,0);
  f.engines[0].stop=function(){f.say(['换掉这个','我截图给你']);this.onend();};
  await f.voice.release();assert.deepEqual(f.commits,[{text:'换掉这个我截图给你',target:'product'}]);
  await f.voice.release();assert.equal(f.commits.length,1);
});
test('interim revisions and incomplete values remain unsent',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture();f.voice.start('live');f.say(['把标题改成']);t.mock.timers.tick(900);
  f.say(['把标题改成','红'],[true,false]);t.mock.timers.tick(900);
  assert.equal(f.commits.length,0);
  f.say(['把标题改成','展开新未来']);t.mock.timers.tick(800);
  assert.equal(f.commits[0].text,'把标题改成展开新未来');f.voice.cancel();
});
test('cancelling invalidates timers and callbacks while retaining unsubmitted text',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture();f.voice.start('live');f.say(['标题改红色']);
  const late=f.engines[0].onresult;f.voice.cancel();
  late({results:[{0:{transcript:'标题改蓝色'},isFinal:true}]});t.mock.timers.tick(2000);
  assert.equal(f.commits.length,0);assert.deepEqual(f.state(),{mode:'off',text:'标题改红色'});
});
test('release timeout preserves provisional text; a new session cannot inherit old callbacks',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture();f.voice.start('push-to-talk','title');f.say(['标题改红色'],[false]);
  f.engines[0].stop=()=>{};
  const done=f.voice.release();t.mock.timers.tick(1800);await done;
  assert.equal(f.commits.length,0);assert.equal(f.state().text,'标题改红色');
  f.voice.start('live');f.say(['第二行卖点改蓝色']);t.mock.timers.tick(800);
  assert.equal(f.commits.length,1);f.voice.cancel();
});
test('Live remains listening through repeated silent recognition restarts',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture();f.voice.start('live');
  for(let i=0;i<5;i++){f.engines.at(-1).onend();t.mock.timers.tick(180);}
  assert.equal(f.state().mode,'live');assert.equal(f.engines.length,6);
  f.say(['标题改红色']);t.mock.timers.tick(800);assert.equal(f.commits.length,1);f.voice.cancel();
});
