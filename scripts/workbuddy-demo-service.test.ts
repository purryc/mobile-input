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
  const originalFetch = globalThis.fetch,
    previousKey = process.env.GOOGLE_API_KEY;
  process.env.GOOGLE_API_KEY = "test-only-not-a-credential";
  const oldGPT = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "test-only-gpt";
  const requests: any[] = [];
  let hold = false,
    aborted = false,
    modelStarted!: () => void;
  const started = new Promise<void>((resolve) => (modelStarted = resolve));
  globalThis.fetch = (async (input: any, init: any) => {
    const isGPT = String(input)==="https://api.openai.com/v1/responses";
    if (!isGPT && !String(input).startsWith("https://generativelanguage.googleapis.com/"))
      return originalFetch(input, init);
    const request = JSON.parse(init.body);
    requests.push(request);
    if (isGPT) {
      assert.equal(init.headers.Authorization, "Bearer test-only-gpt");
      assert.equal(request.store,false);
      assert.equal(request.text.format.strict,true);
      assert.equal(request.text.format.schema.additionalProperties,false);
    } else assert.equal(init.headers["x-goog-api-key"], "test-only-not-a-credential");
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
    if (isGPT) return Response.json({status:"completed",output:[{type:"message",content:[{type:"output_text",text:parts[0].text}]}]});
    return new Response(
      JSON.stringify({
        candidates: [{ finishReason: "STOP", content: { parts } }],
      }),
      { headers: { "content-type": "application/json" } },
    );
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
    assert.equal(status.decisionModel, "gpt-6-luna");
    assert.equal(status.textModel,process.env.WORKBUDDY_GPT_MODEL || "gpt-6.3-astra");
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
    if (previousKey === undefined) delete process.env.GOOGLE_API_KEY;
    else process.env.GOOGLE_API_KEY = previousKey;
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('standalone polish uses server credentials, registered actions and protected text without generation',async()=>{
 const original=globalThis.fetch, oldKey=process.env.GOOGLE_API_KEY;
 process.env.GOOGLE_API_KEY='test-only-polish-credential';
 let calls=0,fail=false;
 globalThis.fetch=(async(url:any,init:any)=>{
  if(!String(url).startsWith('https://generativelanguage.googleapis.com/'))return original(url,init);
  calls++;assert.equal(init.headers['x-goog-api-key'],'test-only-polish-credential');
  const body=JSON.parse(init.body),prompt=body.contents[0].parts[0].text;
  assert.ok(!prompt.includes('主题色用红色'));
  assert.ok(!body.generationConfig.responseModalities);
  if(fail)return new Response('',{status:429});
  const text=JSON.parse(prompt.split('Text (JSON encoded): ')[1]).replace('重点说明','着重说明');
  return new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]}));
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
  if(oldKey===undefined)delete process.env.GOOGLE_API_KEY;else process.env.GOOGLE_API_KEY=oldKey;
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
  const original = globalThis.fetch, oldKey = process.env.GOOGLE_API_KEY;
  process.env.GOOGLE_API_KEY = "test-only-question-key";
  let calls = 0;
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith("https://generativelanguage.googleapis.com/")) return original(url,init);
    calls++;
    const prompt = JSON.parse(String(init?.body)).contents[0].parts[0].text;
    assert.match(prompt,/折叠随行/);
    assert.match(prompt,/如何区别两个卖点/);
    assert.doesNotMatch(prompt,/private-file-bytes/);
    return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:"可以分别强调屏幕面积和便携性。"}]}}]});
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
    if (oldKey === undefined) delete process.env.GOOGLE_API_KEY;
    else process.env.GOOGLE_API_KEY = oldKey;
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

test("GPT semantic decisions are scoped, retry overlength copy and reject invented targets", async () => {
  const { interpret } = await import("./workbuddy-semantic");
  const { gptText } = await import("./workbuddy-openai");
  const original = globalThis.fetch;
  const env = {...process.env};
  process.env.OPENAI_API_KEY = "test-only-gpt";
  delete process.env.WORKBUDDY_OFFLINE;
  const calls: any[]=[];
  const req = {text:"主标题精简到四个字以内", current:1, native:"wait", artifact:"slides",
    targets:[{label:"主标题",page:1,text:"这是一份比较长的标题",selected:true}]};
  const signal = new AbortController().signal;
  let target = 0, status=200;
  try {
    globalThis.fetch = (async (url,init)=>{
      if (url === "https://api.openai.com/v1/decisions") return Response.json({answers:[
        {type:"choice",name:"target",choice:"0",confidence:.9},{type:"choice",name:"method",choice:"rewrite",confidence:.9}
      ]});
      assert.equal(url,"https://api.openai.com/v1/responses");
      const body = JSON.parse(String(init?.body));
      calls.push(body);
      assert.equal(body.store,false);
      assert.ok(!JSON.stringify(body).includes("test-only"));
      const action = {kind:"text",target,value:calls.length===1?"这个标题有点长":"短标题"};
      const text = JSON.stringify({route:"edit",actions:[action]});
      return Response.json({status:"completed",output:[{type:"message",content:[{type:"output_text",text}]}]},{status});
    }) as typeof fetch;
    assert.deepEqual(await interpret(req,signal),{route:"edit",actions:[{kind:"text",target:0,value:"短标题"}]});
    assert.equal(calls.length,2);
    target=9;
    await assert.rejects(interpret(req,signal),/确认修改对象/);
    await assert.rejects(interpret({...req,targets:[null]},signal),/对象无效/);
    assert.equal(calls.length,3);
    status=401;
    await assert.rejects(interpret(req,signal),/密钥无效/);
    status=200;
    await gptText([{text:"test"},{inlineData:{mimeType:"application/pdf",data:"YWJj"}},
      {inlineData:{mimeType:"image/png",data:"YWJj"}}],{type:"OBJECT",properties:{title:{type:"STRING"}}},signal);
    const content = calls.at(-1).input[0].content;
    assert.deepEqual(content.map((p:any)=>p.type),["input_text","input_file","input_image"]);
    assert.equal(content[1].file_data,"data:application/pdf;base64,YWJj");
    assert.equal(content[2].image_url,"data:image/png;base64,YWJj");
  } finally {
    globalThis.fetch=original;
    for(const key of ["OPENAI_API_KEY","WORKBUDDY_OFFLINE"]) {
      if(env[key]===undefined) delete process.env[key]; else process.env[key]=env[key];
    }
  }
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
      if(url==="https://api.openai.com/v1/decisions") {
        return Response.json({answers:[
          {type:"choice",name:"target",choice:"0",confidence:.95},
          {type:"choice",name:"method",choice:"字间距",confidence:.96}
        ]});
      }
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
      native: "wait",
      artifact: "slides",
      targets: [{ label: "主标题", text: "展开", page: 1, selected: true }],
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

test("plain-language rewrite generates only the bound text and never accepts an instruction as copy", async () => {
  const { interpret } = await import("./workbuddy-semantic");
  const previous=process.env, fetchBefore=globalThis.fetch;
  const req={text:"文本改成人话",native:"rewrite@1",artifact:"slides",current:4,voice:true,
    targets:[{page:4,label:"主标题",text:"不应发给模型的标题",selected:false},
      {page:4,label:"正文",text:"真正的价值，是让材料顺畅走到可交付成果。",selected:true}]};
  let value="把手头的资料整理好，就能直接交给同事。";
  try {
    process.env={...previous,OPENAI_API_KEY:"test-only-gpt"};
    delete process.env.WORKBUDDY_OFFLINE;
    delete process.env.WORKBUDDY_OPENAI_KEY_SHA256;
    globalThis.fetch=async(url,init)=>{
      assert.equal(url,"https://api.openai.com/v1/responses");
      const payload=JSON.parse(String(init?.body));
      const prompt=JSON.stringify(payload.input);
      assert.ok(prompt.includes(req.targets[1].text));
      assert.ok(!prompt.includes(req.targets[0].text));
      const text=JSON.stringify({value,target:0});
      return Response.json({status:"completed",output:[{type:"message",content:[{type:"output_text",text}]}]});
    };
    const run=()=>interpret(req,new AbortController().signal);
    assert.deepEqual(await run(),{route:"edit",actions:[{target:1,kind:"text",value}]});
    for (value of ["人话","",req.targets[1].text]) await assert.rejects(run(),/原文已保留/);
  } finally {
    process.env=previous;
    globalThis.fetch=fetchBefore;
  }
});

test("Decisions binds a visible target without writing model values and falls back for uncertain answers", async () => {
  const { interpret } = await import("./workbuddy-semantic");
  const original = globalThis.fetch, env = {...process.env};
  process.env.OPENAI_API_KEY = "test-only-gpt";
  delete process.env.WORKBUDDY_OFFLINE;
  delete process.env.WORKBUDDY_GPT_MODEL;
  let method="locate", target="1", confidence=.9;
  const calls:string[]=[];
  const signal = new AbortController().signal;
  const req={text:"找到重量",artifact:"slides",current:1,native:"wait@0",targets:[
    {label:"主标题",page:1,text:"折叠电脑",selected:true},
    {label:"数据 3",page:1,text:"约1.16 kg",selected:false}
  ]};
  try {
    globalThis.fetch=async(url,init)=>{
      const body=JSON.parse(String(init?.body));
      calls.push(body.model);
      if(url==="https://api.openai.com/v1/decisions"){
        assert.equal(body.questions[0].choices.length,3);
        return Response.json({answers:[
          {name:"method",type:"choice",choice:method,confidence:.93},
          {name:"target",type:"choice",choice:target,confidence}
        ]});
      }
      assert.equal(url,"https://api.openai.com/v1/responses");
      return Response.json({status:"completed",output:[{type:"message",content:[
        {type:"output_text",text:'{"route":"clarify","actions":[]}'}
      ]}]});
    };
    assert.deepEqual(await interpret(req,signal),{route:"edit",actions:[{target:1,kind:"locate",value:""}]});
    assert.deepEqual(await interpret({...req,artifact:"document",native:"unknown"},signal),{route:"edit",actions:[{target:1,kind:"locate",value:""}]});
    method="native";
    assert.deepEqual(await interpret({...req,native:"color@0",text:"把重量改红"},signal),{route:"native",target:1,actions:[]});
    assert.deepEqual(calls,Array(3).fill("gpt-6-luna"));
    target="7";
    assert.equal((await interpret(req,signal)).route,"clarify");
    target="1";confidence=.2;
    assert.equal((await interpret(req,signal)).route,"clarify");
    assert.deepEqual(calls.slice(3),["gpt-6-luna","gpt-6.3-astra","gpt-6-luna","gpt-6.3-astra"]);
  }finally{
    globalThis.fetch=original;
    process.env=env;
  }
});

test("Decisions and Responses use the same style and stable object for semantic descriptions", async () => {
  const {slideSemantics,documentSemantics} = await import("../apps/web/src/workbuddy-semantic");
  const {createLiveDeck}=await import("../apps/web/src/presentation/seed");
  const {resolveSlideIntent}=await import("../packages/core/live-deck");
  const {documentTargets}=await import("../packages/core/artifact-result-edit");
  const original = globalThis.fetch;
  const signal = new AbortController().signal;
  const deck = createLiveDeck();
  const document = {id:"doc",model:"test",title:"读书会",kind:"document" as const,markdown:"# 读书会\n\n投票确定书单。\n\n整理会议纪要。"};
  try {
    for (const fallback of [false,true]) {
      globalThis.fetch=async(_url,init)=>{
        const r=JSON.parse(String(init?.body));
        const target=r.targets.findIndex((t:any)=>/1\.16|投票/.test(t.text));
        assert.ok(target>=0);
        return Response.json(fallback ? {route:"edit",actions:[{kind:"color",target,value:"#FF0000"}]} : {route:"native",target,actions:[]});
      };
      const text="把讲重量的那个数字改成红色";
      const intents=await slideSemantics(text,deck,"cover/",[],[resolveSlideIntent(text,deck,"cover/")],signal,true);
      assert.equal(intents?.[0].key,"cover/stat3");
      assert.equal(intents?.[0].value,"#C92A2A");
      const edit=await documentSemantics(document,"把讲投票的那段改成红色",{targets:documentTargets(document)},signal);
      assert.ok(edit && "next" in edit && edit.next.kind==="document");
      assert.equal(edit.targetId,"block-2");
      assert.deepEqual(edit.next.styles,{"1":{color:"#C92A2A"}});
      assert.equal(edit.next.markdown,document.markdown);
    }
  }finally{
    globalThis.fetch=original;
  }
});

test("canvas decisions offer only supported widgets across voice and typing", async () => {
  const { decideEdit } = await import("./workbuddy-decisions");
  const { validSemanticPlan, widgetNames } = await import("../packages/core/workbuddy-semantic");
  const original = globalThis.fetch;
  try {
    for (const voice of [true, undefined] as const) for (const kind of widgetNames) {
      const target = {label:"组件", page:1, selected:true, text:"", widgets:[kind]};
      const request = {artifact:"prototype" as const, voice, text:"我想调一下", current:1, native:"wait", targets:[target]};
      let choices:string[]=[];
      globalThis.fetch=async (_url, init)=>{
        choices=JSON.parse(String(init?.body)).questions[1].choices.map((c:{value:string})=>c.value);
        return Response.json({answers:[
          {name:"target",type:"choice",choice:"0",confidence:1},
          {name:"method",type:"choice",choice:kind,confidence:1},
        ]});
      };
      const {plan}=await decideEdit(request,[{...target,index:0}],"test-only",new AbortController().signal);
      assert.deepEqual(widgetNames.filter(w=>choices.includes(w)),[kind]);
      assert.ok(plan && validSemanticPlan(plan,request));
      assert.deepEqual(plan.actions,[{kind,target:0,value:""}]);
      assert.equal(validSemanticPlan(plan,{...request,targets:[{...target,widgets:[]}]}),false);
      assert.equal(validSemanticPlan(plan,{...request,artifact:"document"}),false);
    }
  } finally {globalThis.fetch=original}
});

test("vague opacity keeps the original value and tool, while unsupported controls stay excluded", async()=>{
  const {slideSemantics}=await import("../apps/web/src/workbuddy-semantic");
  const {createLiveDeck}=await import("../apps/web/src/presentation/seed");
  const {resolveSlideIntent}=await import("../packages/core/live-deck");
  const original=globalThis.fetch;
  const deck=createLiveDeck();
  const signal=new AbortController().signal;
  try {
    for(const voice of [true,false]){
      let text="改透明一点";
      globalThis.fetch=async(_url,init)=>{
        const r=JSON.parse(String(init?.body));
        const index=r.targets.findIndex((t:any)=>t.selected);
        assert.deepEqual(r.targets[index].widgets.sort(),["color","尺寸","圆角","透明度","角度","线宽"].sort());
        return Response.json({route:"edit",actions:[{target:index,kind:"透明度",value:"75"}]});
      };
      const run=()=>slideSemantics(text,deck,"cover/product",[],[resolveSlideIntent(text,deck,"cover/product")],signal,voice);
      assert.equal(await run(),undefined);
      text="透明度调到60%";
      assert.equal(await run(),undefined);
    }
  }finally{globalThis.fetch=original}
});

test("a font request without a family opens the font control on the pointed title", async()=>{
  const {slideSemantics}=await import("../apps/web/src/workbuddy-semantic");
  const {createLiveDeck}=await import("../apps/web/src/presentation/seed");
  const {resolveSlideIntent}=await import("../packages/core/live-deck");
  const original=globalThis.fetch;
  const deck=createLiveDeck();
  const text="换个字体", key="cover/title";
  try {
    globalThis.fetch=async(_url,init)=>{
      const r=JSON.parse(String(init?.body));
      const target=r.targets.findIndex((t:{selected:boolean})=>t.selected);
      return Response.json({route:"edit",actions:[{target,kind:"font",value:""}]});
    };
    for(const voice of [true,false]){
      const result=await slideSemantics(text,deck,key,[],[resolveSlideIntent(text,deck,key)],new AbortController().signal,voice);
      assert.equal(result?.[0].key,key);
      assert.equal(result?.[0].kind,"font");
      assert.equal(result?.[0].value,undefined);
    }
  }finally{globalThis.fetch=original}
});
