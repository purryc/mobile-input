import test from "node:test";
import assert from "node:assert/strict";
import {
  generateDemo,
  validateDemoGeneration,
  type DemoModels,
  type DemoGenerationInput,
  type DemoGenerationEvent,
} from "./workbuddy-demo-generation";
import { resolveLiveParameters } from "./live-workbuddy";
const body = (
  text = "制作两页演示和一份文档及一个网页原型",
): DemoGenerationInput => ({
  id: crypto.randomUUID(),
  text,
  parameters: [],
  sources: [],
});
const page = {
  label: "封面",
  title: "测试成果",
  body: "测试正文",
  notes: "讲稿",
  layout: "cover",
  photoIds: [],
  background: "#FFFFFF",
  primary: "#146C64",
  textColor: "#222222",
};
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const prototype={platform:"web",brand:"活动",accent:"#287A77",screens:[{title:"报名",subtitle:"周末",layout:"form",action:"完成",destination:1,items:[{label:"姓名",detail:"输入姓名",icon:"user",binding:"name"}]}]};
function models(kinds = ["slides", "document", "prototype"]): DemoModels {
  return {
    text: Object.assign(
      async (_parts: unknown[], schema: any) =>
        schema.properties.outputs
          ? {
              outputs: kinds.map((kind) => ({
                kind,
                title: "测试" + kind,
                instruction: "按用户要求",
              })),
            }
          : schema.properties.screens ? prototype : schema.properties.markdown
            ? { markdown: "# 文档\n\n正文" }
            : {
                title: "测试成果",
                pages: [page, { ...page, label: "结尾", title: "结尾" }],
              },
      { model: "test-text" },
    ),
    imageName: "test-image",
    image: async () => ({ mime: "image/png", data: png }),
  };
}
test("standalone generation emits actual typed artifacts and completion, using shared slide color projection", async () => {
  const input = body("主题色用红色，做两页演示和文档及原型");
  input.parameters = resolveLiveParameters(input.text, []);
  const events: DemoGenerationEvent[] = [];
  await generateDemo(input, models(), new AbortController().signal, (e) =>
    events.push(e),
  );
  const artifacts = events.flatMap((e) =>
    "artifact" in e ? [e.artifact] : [],
  );
  assert.deepEqual(
    artifacts.map((a) => a.kind),
    ["slides", "document", "prototype"],
  );
  assert.equal(
    artifacts[0].kind === "slides" && artifacts[0].deck.pages[0].primary,
    "#C92A2A",
  );
  assert.equal(artifacts[2].model, "test-text");
  assert.deepEqual(artifacts[2].kind==="prototype" && artifacts[2].prototype, prototype);
  assert.deepEqual(events.at(-1), { done: true });
});
test("a document-only request does not run image or slide generation", async () => {
  const model = models(["document"]);
  model.image = async () => {
    throw Error("must not be called");
  };
  const events: DemoGenerationEvent[] = [];
  await generateDemo(
    body("写一份方案，参考产品照片"),
    model,
    new AbortController().signal,
    (e) => events.push(e),
  );
  assert.equal(events.filter((e) => "artifact" in e).length, 1);
  assert.equal(
    events.some((e) => "artifact" in e && e.artifact.kind === "document"),
    true,
  );
});
test("stop suppresses late model results and completion", async () => {
  const control = new AbortController(),
    model = models(["prototype"]),
    events: DemoGenerationEvent[] = [];
  const text=model.text;
  model.text = async (parts,schema:any,signal) => {
    const result=await text(parts,schema,signal);
    if(schema.properties.screens)control.abort();
    return result;
  };
  await assert.rejects(
    generateDemo(body(), model, control.signal, (e) => events.push(e)),
    { name: "AbortError" },
  );
  assert.equal(
    events.some((e) => "artifact" in e || "done" in e),
    false,
  );
});
test("partial outputs survive later prototype failure, with no fake done event", async () => {
  const model = models(["document", "prototype"]),
    events: DemoGenerationEvent[] = [];
  const text=model.text;
  model.text=async(parts,schema:any,signal)=>{
    if(schema.properties.screens)throw Error("prototype quota");
    return text(parts,schema,signal);
  };
  await assert.rejects(
    generateDemo(body(), model, new AbortController().signal, (e) =>
      events.push(e),
    ),
    /quota/,
  );
  assert.equal(events.filter((e) => "artifact" in e).length, 1);
  assert.equal(
    events.some((e) => "done" in e),
    false,
  );
});
test("invalid plans, unsupported materials, mismatched bytes and duplicated assets fail closed", async () => {
  const input = body();
  input.sources = [
    {
      asset: {
        id: crypto.randomUUID(),
        name: "a.txt",
        kind: "document",
        scope: "全文",
        mime: "text/plain",
        size: 3,
      },
      base64: "YWJj",
    },
  ];
  assert.doesNotThrow(() => validateDemoGeneration(input));
  input.sources[0].asset.size = 4;
  assert.throws(() => validateDemoGeneration(input), /材料/);
  input.sources[0].asset.size = 3;
  input.sources.push(input.sources[0]);
  assert.throws(() => validateDemoGeneration(input), /材料/);
  await assert.rejects(
    generateDemo(
      body(),
      models(["slides", "slides"]),
      new AbortController().signal,
      () => {},
    ),
    /成果类型/,
  );
  const model = models(["document"]);
  model.text = async () => ({
    outputs: [{ kind: "execute", title: "x", instruction: "" }],
  });
  await assert.rejects(
    generateDemo(body(), model, new AbortController().signal, () => {}),
    /成果类型/,
  );
});

test("unsupported posters cannot call image generation and invalid navigation never reaches the editor",async()=>{
 const model=models(["unsupported"]);
 model.image=async()=>{throw Error("image generation called")};
 await assert.rejects(generateDemo(body("生成一张海报"),model,new AbortController().signal,()=>{}),/暂不生成/);
 const {readPrototype}=await import("./workbuddy-prototype");
 for(const patch of [{destination:2},{title:"<script>run()</script>"},{layout:"iframe"},{items:[]}]){
   assert.throws(()=>readPrototype({...prototype,screens:[{...prototype.screens[0],...patch}]}),/原型/);
 }
});

test("all mobile component names round-trip to their exact owner, with bounded resizing", async()=>{
  const {createPrototypeDeck}=await import("./prototype-canvas");
  const {resolveSlideIntent}=await import("../../tests/fixtures/legacy-edit-fixture");
  const {slideTargets,ownerKey}=await import("./live-deck");
  const {parameterPatch}=await import("./slide-parameters");
  const base=prototype.screens[0];
  const items=[base.items[0],{...base.items[0],binding:"second"}];
  const deck=createPrototypeDeck({...prototype,platform:"mini",screens:[{...base,items},{...base,items,layout:"list"}]} as import("./workbuddy-prototype").Prototype,"预约");
  for(const page of deck.pages){
    const registry=slideTargets(page);
    for(const {id,value} of registry.items){
      const name=registry.label(id)!;
      const key=ownerKey(page.id,id);
      for(const phrase of [name+"改成红色","删除"+name]){
        const result=resolveSlideIntent(phrase,deck,ownerKey(page.id,"action"));
        assert.equal(result.key,key,phrase);
        assert.equal(result.kind,phrase.startsWith("删除")?"delete":"color",phrase);
      }
      if(value.component==="button"){
        const box=parameterPatch(value,"size",{width:990,height:90,locked:true}).box!;
        assert.ok(box.x+box.width<=360);
      }
    }
  }
});

test("prototype art uses service bytes, falls back to local SVG and respects opt-out and cancellation",async()=>{
  const {createPrototypeDeck}=await import("./prototype-canvas");
  for(const mode of ["photo","error","vector","none","cancel"]){
    const model=models(["prototype"]), control=new AbortController();
    const text=model.text;
    model.text=async(parts,schema:any,signal)=>schema.properties.screens ? {
      ...prototype, photo:"https://invalid.example/",
      art:{medium:mode==="error"||mode==="cancel"?"photo":mode,theme:"linen",scene:"morning",motif:"coffee",mark:"<script>"}
    }:text(parts,schema,signal);
    let calls=0;
    model.image=async()=>{
      calls++;
      if(mode==="cancel")control.abort();
      if(mode==="error")throw Error("no image");
      return {mime:"image/png",data:png};
    };
    const events: DemoGenerationEvent[]=[];
    const run=generateDemo(body(),model,control.signal,e=>events.push(e));
    if(mode==="cancel"){
      await assert.rejects(run,{name:"AbortError"});
      assert.equal(events.some(e=>"artifact" in e),false);
      continue;
    }
    await run;
    assert.equal(calls,mode==="photo"||mode==="error"?1:0);
    const result=events.find(e=>"artifact" in e);
    assert.ok(result && "artifact" in result && result.artifact.kind==="prototype");
    const page=createPrototypeDeck(result.artifact.prototype,"活动").pages[0];
    assert.equal(page.prototype?.mark,"");
    const image=page.objects.find(o=>o.type==="image");
    if(mode==="none")assert.equal(image,undefined);
    else if(mode==="photo")assert.equal(image?.entries[0].value.src,"data:image/png;base64,"+png);
    else assert.match(image?.entries[0].value.src??"",/^data:image\/svg/);
  }
});
