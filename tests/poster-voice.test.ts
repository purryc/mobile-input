import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PosterVoice} from '../apps/web/src/poster/poster-voice';
import {livePauseMs} from '../apps/web/src/presentation/LiveRecognition';
import type {RecognitionEngine} from '../packages/core/workbuddy-demo-speech';
function fixture(pauseMs?: (text:string)=>number) {
  let target='title',mode='',text='';
  const commits:{text:string;target?:string}[]=[];
  const engines:any[]=[];
  const voice=new PosterVoice(()=>{
    const engine:any={start(){this.onstart?.();},stop(){this.onend?.();},abort(){},onstart:null,onend:null,onerror:null,onresult:null};
    engines.push(engine);return engine as RecognitionEngine;
  },{mode:v=>mode=v,phase:()=>{},text:v=>text=v,error:()=>{},target:()=>target,preview:()=>{},pauseMs,speaking:pauseMs?()=>{}:undefined,commit:(text,target)=>commits.push({text,target})});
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
test('Live canvas waits for continuation, ignores delayed punctuation and locks only the next real utterance',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture(livePauseMs);f.voice.start('live');
  const deltas:string[]=[];
  const emit=(delta:string)=>{deltas.push(delta);f.say(deltas)};
  emit('字太挤了');t.mock.timers.tick(1000);
  f.target('image');emit('我来调。');t.mock.timers.tick(300);
  assert.deepEqual(f.commits,[{text:'字太挤了我来调。',target:'title'}]);
  emit('。');t.mock.timers.tick(1600);
  assert.equal(f.commits.length,1);
  assert.equal(f.state().text,'');
  f.target('button');emit('按钮文字改为下一步');
  t.mock.timers.tick(700);f.engines[0].onspeechstart();
  t.mock.timers.tick(500);assert.equal(f.commits.length,1);
  f.engines[0].onspeechend();t.mock.timers.tick(450);emit(' ');t.mock.timers.tick(350);
  assert.deepEqual(f.commits.at(-1),{text:'按钮文字改为下一步',target:'button'});
  emit('主标题改成');t.mock.timers.tick(3000);
  assert.equal(f.commits.length,2);
  emit('红色');t.mock.timers.tick(1300);
  assert.equal(f.commits.at(-1)?.text,'主标题改成红色');
  f.voice.cancel();
});
test('an empty breath expires on the next onset, but a late first word stays on the original target',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let now=0;t.mock.method(performance,'now',()=>now);
  const f=fixture(livePauseMs);f.voice.start('live');
  const e=f.engines[0];
  e.onspeechstart();e.onspeechend();
  now=750;f.target('product');e.onspeechstart();e.onspeechend();
  now=1550;f.target('body');f.say(['改透明一点。']);t.mock.timers.tick(110);
  assert.deepEqual(f.commits,[{text:'改透明一点。',target:'product'}]);
  f.voice.cancel();
});
test('Live silence depends on timing and punctuation, never on the requested action',()=>{
  assert.equal(livePauseMs('主标题改成红色。',900),100);
  for(const text of ['改成蓝色','按钮文字改为下一步','按钮文字改为下一','字太挤了','第二页']){
    assert.equal(livePauseMs(text,900),250);
    assert.equal(livePauseMs(text),1300);
  }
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
