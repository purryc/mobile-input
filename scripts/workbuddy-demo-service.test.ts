import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openAIKey } from "./workbuddy-openai";
import { workbuddyDemoMiddleware } from "./workbuddy-demo-service";

test("pinned OpenAI credentials reject overrides and never fall back to a shared file", async () => {
  const saved = process.env;
  const dedicated = "test-only-dedicated";
  const dir = await mkdtemp(join(tmpdir(), "workbuddy-key-test-"));
  const file = join(dir, "test.txt");
  const shared = "sk-" + "dummy".repeat(8);
  try {
    await writeFile(file, shared);
    process.env = {
      ...saved,
      OPENAI_API_KEY: dedicated,
      WORKBUDDY_OPENAI_KEY_SHA256: createHash("sha256").update(dedicated).digest("hex"),
      WORKBUDDY_OPENAI_KEY_FILE: file,
    };
    assert.equal(await openAIKey(), dedicated);
    process.env.OPENAI_API_KEY = "test-only-other";
    assert.equal(await openAIKey(), undefined);
    delete process.env.OPENAI_API_KEY;
    assert.equal(await openAIKey(), undefined);
    delete process.env.WORKBUDDY_OPENAI_KEY_SHA256;
    assert.equal(await openAIKey(), shared);
  } finally {
    process.env = saved;
    await rm(dir, { recursive: true, force: true });
  }
});

test("loopback service calls GPT for documents and editable prototypes, streams outputs, rejects duplicates/origins, aborts on disconnect", async () => {
  const originalFetch = globalThis.fetch;
  const oldGPT = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "test-only-gpt";
  const requests: any[] = [];
  let hold = false,
    aborted = false,
    modelStarted!: () => void;
  const started = new Promise<void>((resolve) => (modelStarted = resolve));
  globalThis.fetch = (async (input: any, init: any) => {
    if (String(input)!=="https://api.openai.com/v1/responses") return originalFetch(input, init);
    const request = JSON.parse(init.body);
    requests.push(request);
    assert.equal(init.headers.Authorization,"Bearer test-only-gpt");
    assert.equal(request.store,false);
    assert.equal(request.text.format.strict,true);
    assert.equal(request.text.format.schema.additionalProperties,false);
    if (hold) {
      modelStarted();
      await new Promise((_resolve, reject) =>
        init.signal.addEventListener(
          "abort",
          () => {
            aborted = true;
            reject(new DOMException("Aborted", "AbortError"));
          },
          { once: true },
        ),
      );
    }
    let parts: any[];
    if (request.text?.format.schema.properties.outputs)
      parts = [
        {
          text: JSON.stringify({
            outputs: [
              {
                kind: "document",
                title: "测试文档",
                instruction: "只用虚构材料",
              },
              { kind: "prototype", title: "测试网页", instruction: "报名页面" },
            ],
          }),
        },
      ];
    else if (request.text?.format.schema.properties.screens)
      parts=[{text:JSON.stringify({platform:"web",brand:"活动",accent:"#287A77",screens:[{title:"报名",subtitle:"周末",layout:"form",action:"完成",destination:1,items:[{label:"姓名",detail:"输入姓名",icon:"user",binding:"name"}]}]})}];
    else parts = [{ text: JSON.stringify({ markdown: "# 测试\n\n虚构文本" }) }];
    return modelReply(JSON.parse(parts[0].text));
  }) as typeof fetch;
  const server = createServer((req, res) =>
    workbuddyDemoMiddleware(req, res, () => {
      res.statusCode = 404;
      res.end();
    }),
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as { port: number },
    url = `http://127.0.0.1:${address.port}`;
  const body = {
    id: crypto.randomUUID(),
    text: "生成虚构文档和网页",
    parameters: [],
    sources: [],
  };
  const post = (data = body, extra = {}) =>
    originalFetch(url + "/api/workbuddy-demo/generate?action=generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
      ...extra,
    });
  try {
    const status = (await (
      await originalFetch(url + "/api/workbuddy-demo/status?action=status")
    ).json()) as any;
    assert.equal(status.configured, true);
    assert.equal(status.liveModel,"gpt-live-1.2");
    assert.equal(status.imageModel,"gpt-image-2");
    assert.equal(status.decisionModel, "gpt-6-luna");
    assert.equal(status.textModel,"gpt-6.3-astra");
    assert.equal(JSON.stringify(status).includes("test-only"), false);
    const response = await post();
    assert.match(response.headers.get("content-type")!, /ndjson/);
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert.equal(events.at(-1).done, true);
    assert.deepEqual(
      events.filter((e) => e.artifact).map((e) => e.artifact.kind),
      ["document", "prototype"],
    );
    assert.equal(events.find(e=>e.artifact?.kind==="prototype").artifact.prototype.screens[0].layout,"form");
    assert.equal(requests.at(-1).text.format.schema.properties.screens.items.additionalProperties,false);
    assert.equal((await post()).status, 400);
    assert.equal(
      (
        await post(
          { ...body, id: crypto.randomUUID() },
          { headers: { origin: "https://untrusted.example" } },
        )
      ).status,
      400,
    );
    assert.equal(requests.length, 3);
    hold = true;
    const controller = new AbortController();
    const pending = post(
      { ...body, id: crypto.randomUUID() },
      { signal: controller.signal },
    )
      .then((r) => r.text())
      .catch(() => "aborted");
    await started;
    controller.abort();
    await pending;
    for (let i = 0; i < 50 && !aborted; i++)
      await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(aborted, true);
  } finally {
    globalThis.fetch = originalFetch;
    if(oldGPT===undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY=oldGPT;
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('standalone polish uses server credentials, registered actions and protected text without generation',async()=>{
 const original=globalThis.fetch, oldKey=process.env.OPENAI_API_KEY;
 process.env.OPENAI_API_KEY='test-only-polish-credential';
 let calls=0,fail=false;
 globalThis.fetch=(async(url:any,init:any)=>{
  if(!String(url).startsWith('https://api.openai.com/v1/responses'))return original(url,init);
  calls++;assert.equal(init.headers.Authorization,'Bearer test-only-polish-credential');
  const body=JSON.parse(init.body),prompt=body.input[0].content[0].text;
  assert.ok(!prompt.includes('主题色用红色'));
  assert.equal(body.model,"gpt-6.3-astra");
  if(fail)return new Response('',{status:429});
  const text=JSON.parse(prompt.split('Text (JSON encoded): ')[1]).replace('重点说明','着重说明');
  return modelReply({text});
 }) as typeof fetch;
 const server=createServer((req,res)=>workbuddyDemoMiddleware(req,res,()=>res.end()));
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=`http://127.0.0.1:${(server.address() as {port:number}).port}/api/workbuddy-demo/polish`;
 const body={id:crypto.randomUUID(),owner:'draft-a',text:'请帮我整理一个完整的产品发布方案，重点说明目标用户的价值，主题色用红色。',selection:{start:0,end:0},action:'task-points'};
 const post=(data:any,headers={})=>original(url,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(data)});
 try{
  const response=await post(body),data=await response.json() as any;
  assert.equal(response.status,200);assert.match(data.text,/着重说明/);assert.match(data.text,/主题色用红色/);assert.equal(data.id,body.id);
  assert.ok(!JSON.stringify(data).includes('credential'));
  assert.equal((await post(body)).status,400);
  assert.equal((await post({...body,id:'unknown-action',action:'execute'})).status,400);
  assert.equal((await post({...body,id:'cross-origin'},{origin:'https://untrusted.example'})).status,400);
  assert.equal(calls,1);
  fail=true;assert.equal((await post({...body,id:'failed'})).status,400);
 }finally{
  globalThis.fetch=original;
  if(oldKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldKey;
  server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));
 }
});

// Exercise emitted ESM with plain Node, without tsx's extension resolution.
test("hosted API dependency graph loads in plain Node ESM", async () => {
  const ts = await import("typescript");
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const { tmpdir } = await import("node:os");
  const { pathToFileURL } = await import("node:url");
  const { execFileSync } = await import("node:child_process");
  const root = process.cwd(), output = await fs.mkdtemp(path.join(tmpdir(), "xiaoyi-esm-"));
  const visited = new Set<string>();
  async function emit(source: string) {
    if (visited.has(source)) return;
    visited.add(source);
    const code = ts.transpileModule(await fs.readFile(source, "utf8"), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    }).outputText;
    const dest = path.join(output, path.relative(root, source)).replace(/\.ts$/, ".js");
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, code);
    for (const item of ts.preProcessFile(code, true, true).importedFiles) {
      if (!item.fileName.startsWith(".")) continue;
      const resolved = ts.resolveModuleName(item.fileName, source, { moduleResolution: ts.ModuleResolutionKind.Bundler }, ts.sys).resolvedModule;
      assert.ok(resolved, item.fileName);
      await emit(resolved.resolvedFileName);
    }
  }
  try {
    await fs.writeFile(path.join(output, "package.json"), '{"type":"module"}');
    await emit(path.join(root, "api/workbuddy-demo/[action].ts"));
    const env = { ...process.env };
    delete env.NODE_OPTIONS;
    const url = pathToFileURL(path.join(output, "api/workbuddy-demo/[action].js")).href;
    execFileSync(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(url)})`], { env, stdio: "pipe" });
  } finally { await fs.rm(output, { recursive: true, force: true }); }
});

test("poster questions forward the active poster text and exclude unrelated payload fields", async () => {
  const original = globalThis.fetch, oldKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "test-only-question-key";
  let calls = 0;
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith("https://api.openai.com/v1/responses")) return original(url,init);
    calls++;
    const prompt = JSON.parse(String(init?.body)).input[0].content[0].text;
    assert.match(prompt,/折叠随行/);
    assert.match(prompt,/如何区别两个卖点/);
    assert.doesNotMatch(prompt,/private-file-bytes/);
    return modelReply({text:"可以分别强调屏幕面积和便携性。"});
  };
  const server = createServer((req,res) => workbuddyDemoMiddleware(req,res,()=>res.end()));
  try {
    await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));
    const url = `http://127.0.0.1:${(server.address() as {port:number}).port}/api/workbuddy-demo/poster-question`;
    const post = (input:unknown) => original(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});
    const body = {question:"如何区别两个卖点？",objects:"第二行卖点：折叠随行",history:"",attachment:"private-file-bytes"};
    assert.equal((await post({...body,objects:{}})).status,400);
    const response = await post(body);
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{answer:"可以分别强调屏幕面积和便携性。"});
    assert.equal(calls,1);
  } finally {
    globalThis.fetch = original;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = oldKey;
    server.closeAllConnections();
    await new Promise<void>(resolve=>server.close(()=>resolve()));
  }
});

test("local flow recognizer orders a single row and declines ambiguous layouts", async () => {
  const { flowNodes } = await import("./slide-flow");
  const line = (text:string,x:number,y=.5) => ({text,x,y,confidence:.98,height:.08});
  const nodes = [line("收集",.1),line("制作",.5),line("交付",.9)];
  assert.deepEqual(flowNodes([line("业务流程图",.2,.18), ...nodes.slice().reverse()]), ["收集","制作","交付"]);
  assert.deepEqual(flowNodes([...nodes,line("另外",.4,.7)]), []);
  assert.deepEqual(flowNodes([{...nodes[0],confidence:.2}, nodes[1]]), []);
  assert.deepEqual(flowNodes([]), []);
});

test("Live negotiates audio only, hides session metadata and uses the same widget choices for voice and typing", async () => {
  const { startLiveSession } = await import("./workbuddy-live-session");
  const { interpret } = await import("./workbuddy-semantic");
  const original = globalThis.fetch,
    env = { ...process.env };
  process.env.OPENAI_API_KEY = "test-only-gpt";
  delete process.env.WORKBUDDY_OFFLINE;
  delete process.env.WORKBUDDY_GPT_MODEL;
  const signal = new AbortController().signal;
  const calls: string[] = [];
  const sdp =
    "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n";
  try {
    globalThis.fetch = async (url, init) => {
      const body = JSON.parse(String(init?.body));
      if (url === "https://api.openai.com/v1/live/sessions") {
        assert.equal(body.session.model, "gpt-live-1.2");
        assert.equal(body.session.store, false);
        assert.deepEqual(body.session.delegation, { type: "client" });
        assert.deepEqual(body.transport, { type: "webrtc", sdp });
        return Response.json({
          session: { id: "private" },
          transport: { sdp: "v=0\r\nanswer" },
        });
      }
      calls.push(body.model);
      assert.equal(url, "https://api.openai.com/v1/responses");
      const text = JSON.stringify({
        route: "edit",
        actions: [{ kind: "字间距", target: 0, value: "" }],
      });
      return Response.json({
        status: "completed",
        output: [{ type: "message", content: [{ type: "output_text", text }] }],
      });
    };
    await assert.rejects(
      startLiveSession({ sdp: sdp + "m=video 9" }, signal),
      /无效/,
    );
    assert.deepEqual(
      await startLiveSession({ sdp, session: { model: "other" } }, signal),
      { sdp: "v=0\r\nanswer" },
    );
    const command = {
      text: "这个字贴得太紧了，我想调一下",
      current: 1,

      artifact: "slides",
      targets: [{ label: "主标题", text: "展开", page: 1, selected: true, allowed:["字间距"] }],
    };
    assert.equal(
      (await interpret({ ...command, voice: true }, signal)).route,
      "edit",
    );
    assert.equal((await interpret(command, signal)).route, "edit");
    await assert.rejects(
      interpret({ ...command, artifact: "document", voice: true }, signal),
      /无效/,
    );
    assert.deepEqual(calls, ["gpt-6-luna", "gpt-6-luna"]);
  } finally {
    globalThis.fetch = original;
    process.env = env;
  }
});

function modelReply(plan: unknown) {
  return Response.json({status:"completed",output:[{type:"message",
    content:[{type:"output_text",text:JSON.stringify(plan)}]}]});
}

test("Luna sees current page only, delegates whole turns to Astra and fails closed",async t=>{
  const {interpret}=await import("./workbuddy-semantic");
  const saved=process.env;
  process.env={...saved,OPENAI_API_KEY:"test-only",WORKBUDDY_EDIT_BASE_URL:"http://localhost:1234",
    WORKBUDDY_EDIT_MODEL:"ignored",WORKBUDDY_OFFLINE:"0"};
  delete process.env.WORKBUDDY_OPENAI_KEY_SHA256;
  t.after(()=>{process.env=saved});
  const signal=new AbortController().signal;
  const req={text:"主标题改红色",native:"delete@0",artifact:"slides",current:4,
    targets:[1,4].map(page=>({page,text:"内文"+page,label:"主标题",selected:page===4,allowed:["text","color"]}))};
  const red={route:"edit",actions:[{target:1,others:[],kind:"color",value:"#C92A2A"}]};
  const deep={route:"deep",actions:[]};
  const rewritten={route:"edit",actions:[{target:1,others:[],kind:"text",value:"直接交付"}]};
  const queue:Response[]=[];
  const calls:string[]=[];
  t.mock.method(globalThis,"fetch",async(url:string,init:RequestInit)=>{
    assert.equal(url,"https://api.openai.com/v1/responses");
    const r=JSON.parse(String(init.body));
    const fast=r.model==="gpt-6-luna";
    calls.push(r.model);
    assert.equal(r.store,false);
    assert.equal(r.reasoning.effort,fast?"low":"high");
    assert.equal(r.text.format.strict,true);
    assert.equal(r.text.format.schema.properties.route.enum.includes("deep"),fast);
    const prompt=r.input[0].content[0].text;
    assert.equal(prompt.includes("delete@0"),false);
    assert.equal(prompt.includes("内文1"),!fast);
    assert.ok(prompt.includes("内文4"));
    assert.ok(!prompt.includes("test-only"));
    return queue.shift()!;
  });
  for(const artifact of ["slides","prototype","document"]){
    queue.push(modelReply(red));
    assert.deepEqual(await interpret({...req,artifact},signal),red);
  }
  queue.push(modelReply(deep),modelReply(rewritten));
  assert.deepEqual(await interpret({...req,voice:true,text:"文本改成人话"},signal),rewritten);
  assert.deepEqual(calls,[...Array(4).fill("gpt-6-luna"),"gpt-6.3-astra"]);
  const other={route:"edit",actions:[{kind:"color",target:0,value:"#012345"}]};
  queue.push(modelReply(deep),modelReply(other));
  assert.deepEqual(await interpret({...req,text:"第一页标题改色"},signal),other);
  for(const invalid of [other,{route:"native",actions:[]},{route:"deep",actions:red.actions},
      {route:"edit",actions:[{kind:"delete",target:1,value:""}]}]){
    queue.push(modelReply(invalid));
    await assert.rejects(interpret(req,signal));
  }
  queue.push(modelReply(deep),modelReply({route:"deep",actions:[]}));
  await assert.rejects(interpret(req,signal));
  queue.push(new Response(null,{status:401}));
  await assert.rejects(interpret(req,signal),/密钥无效/);
  const count=calls.length;
  await assert.rejects(interpret({...req,targets:[null]},signal),/对象无效/);
  process.env.WORKBUDDY_OFFLINE="1";
  await assert.rejects(interpret(req,signal),/模型未连接/);
  assert.equal(calls.length,count);
  assert.equal(queue.length,0);
});

test("every slide and prototype command uses the returned model operation, including explicit voice edits",async t=>{
  const {slideSemantics}=await import("../apps/web/src/workbuddy-semantic");
  const {createLiveDeck}=await import("../apps/web/src/presentation/seed");
  const {widgetNames,validSemanticPlan}=await import("../packages/core/workbuddy-semantic");
  const deck=createLiveDeck();
  const signal=new AbortController().signal;
  let calls=0;
  t.mock.method(globalThis,"fetch",async(url:string,init:RequestInit)=>{
    assert.equal(url,"/api/workbuddy-demo/interpret");
    const r=JSON.parse(String(init.body));
    calls++;
    assert.ok(!("native" in r));
    const target=r.targets.findIndex((v:any)=>v.selected);
    const key=r.targets[target];
    const picture=key.label==="图片";
    assert.ok(key.allowed.includes("透明度"));
    assert.equal(key.allowed.includes("font"),!picture);
    const action=picture ? {kind:"透明度",value:"delta:-15"} :
      r.text==="换个字体" ? {kind:"font",value:""} : {kind:"color",value:"#001234"};
    return Response.json({route:"edit",actions:[{...action,target}]});
  });
  for(const voice of [true,false]){
    const run=async (text:string,key:string)=>(await slideSemantics(text,deck,key,[],signal,voice))[0];
    assert.equal((await run("主标题改为红色","cover/title")).value,"#001234");
    assert.equal((await run("改透明一点","cover/product")).parameter,85);
    assert.equal((await run("换个字体","cover/title")).value,undefined);
  }
  assert.equal(calls,6);
  for(const kind of widgetNames){
    const plan={route:"edit" as const,actions:[{kind,target:0,value:""}]};
    const target={label:"组件",page:1,selected:true,text:"",allowed:[kind]};
    const request={artifact:"prototype" as const,current:1,text:"调整",targets:[target]};
    assert.ok(validSemanticPlan(plan,request));
    assert.ok(!validSemanticPlan(plan,{...request,targets:[{...target,allowed:[]}]}));
    assert.ok(!validSemanticPlan(plan,{...request,artifact:"document"}));
  }
});

test("reference files, photo generation and reference edits use only OpenAI",async t=>{
  const {gptImage,gptText}=await import("./workbuddy-openai");
  const saved=process.env;
  process.env={...saved,OPENAI_API_KEY:"test-only"};
  delete process.env.WORKBUDDY_OPENAI_KEY_SHA256;
  t.after(()=>{process.env=saved});
  const signal=new AbortController().signal;
  const photo={inlineData:{mimeType:"image/jpeg",data:"/9j/"}};
  const paths:string[]=[];
  t.mock.method(globalThis,"fetch",async(url:string,init:RequestInit)=>{
    const uri=new URL(url);
    assert.equal(uri.origin,"https://api.openai.com");
    paths.push(uri.pathname);
    if(uri.pathname.endsWith("/responses")){
      const content=JSON.parse(String(init.body)).input[0].content;
      assert.equal(content[1].file_data,"data:application/pdf;base64,YWJj");
      assert.equal(content[2].image_url,"data:image/jpeg;base64,/9j/");
      return modelReply({title:"test"});
    }
    if(init.body instanceof FormData) assert.equal(init.body.getAll("image[]").length,2);
    else assert.equal(JSON.parse(String(init.body)).model,"gpt-image-2");
    return Response.json({data:[{b64_json:"/9j/"}]});
  });
  await gptText([{text:"test"},{inlineData:{mimeType:"application/pdf",data:"YWJj"}},photo],
    {type:"OBJECT",properties:{title:{type:"STRING"}}},signal);
  await gptImage([{text:"test"}],signal);
  await gptImage([photo,photo,{text:"test"}],signal);
  assert.deepEqual(paths,["/v1/responses","/v1/images/generations","/v1/images/edits"]);
});

test("confirmed layout and flow materials use Astra and reject invalid nodes",async t=>{
  const saved=process.env;
  process.env={...saved,OPENAI_API_KEY:"test-only",WORKBUDDY_OFFLINE:"0"};
  delete process.env.WORKBUDDY_OPENAI_KEY_SHA256;
  t.after(()=>{process.env=saved});
  const server=createServer((req,res)=>workbuddyDemoMiddleware(req,res,()=>res.end()));
  await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>{server.closeAllConnections();server.close()});
  const address=server.address();
  assert.ok(address && typeof address!=="string");
  const url="http://127.0.0.1:"+address.port+"/api/workbuddy-demo/";
  const post=globalThis.fetch;
  const scan=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64");
  const nodes=[{title:"准备",note:"收集资料"},{title:"交付",note:""}];
  const results=[{layout:"columns"},{layout:"clarify"},{nodes},{nodes:[...nodes,{title:"",note:""}]}];
  t.mock.method(globalThis,"fetch",async(endpoint:string,init:RequestInit)=>{
    assert.equal(endpoint,"https://api.openai.com/v1/responses");
    const call=JSON.parse(String(init.body));
    assert.equal(call.model,"gpt-6.3-astra");
    const parts=call.input[0].content;
    if(results.length>2)assert.match(parts[0].text,/"strokes"/);
    else assert.equal(parts[1].image_url,"data:image/png;base64,"+scan.toString("base64"));
    return modelReply(results.shift());
  });
  const sketch={prompt:"我来画一下",columnSample:true,strokes:[[[0,0],[1,1]]],
    objects:[{label:"标题",id:"title",box:{x:40,y:40,width:80,height:36}}]};
  for(const layout of ["columns","clarify"]){
    const r=await post(url+"slide-layout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(sketch)});
    assert.deepEqual(await r.json(),{layout});
  }
  for (const expected of [["准备\n收集资料","交付"],[]]){
    const r=await post(url+"slide-flow",{method:"POST",headers:{"Content-Type":"image/png"},body:scan});
    assert.deepEqual(await r.json(),{nodes:expected});
  }
  assert.equal(results.length,0);
});
