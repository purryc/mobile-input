import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";

type Line = {text:string; x:number; y:number; height:number; confidence:number};

// Only infer a simple left-to-right chain. Fall back to the source for branches,
// competing rows, uncertain labels or long prose.
export function flowNodes(lines: Line[]): string[] {
  const row = lines.map(l=>({...l,text:l.text.trim().replace(/^[|｜[【]+|[|｜\]】]+$/g,"")}))
    .filter(l=>/[\p{L}\p{N}]/u.test(l.text) && !/流程图$/.test(l.text));
  if (row.length < 2 || row.length > 6 ||
      row.some(l=>l.confidence < .55 || Array.from(l.text).length>10)) return [];
  row.sort((a,b)=>a.x-b.x);
  const mid = row.reduce((s,l)=>s+l.y,0)/row.length;
  if (row.some((l,i)=>Math.abs(l.y-mid)>Math.max(l.height,.05) ||
    (i>0 && l.x-row[i-1].x<.09))) return [];
  return row.map(l=>l.text);
}

export async function scanFlow(req: IncomingMessage,res: ServerResponse) {
  if (req.headers["content-type"] !== "image/png") throw Error("请使用 PNG 扫描图");
  const parts: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16*1024*1024) throw Error("扫描区域过大，请裁剪后重试");
    parts.push(chunk);
  }
  const image = Buffer.concat(parts);
  if (image.length < 24 || image.readUInt32BE(0)!==0x89504e47 ||
      image.readUInt32BE(16)>2400 || image.readUInt32BE(20)>2400) throw Error("扫描图无效");
  const script = fileURLToPath(new URL("./slide-flow.swift",import.meta.url));
  const lines = await new Promise<Line[]>((resolve,reject)=>{
    const job=execFile("/usr/bin/swift",[script],{timeout:12000,maxBuffer:256*1024},(err,stdout)=>{
      if (err) return reject(Error("本机识别不可用"));
      try { resolve(JSON.parse(stdout)); } catch { reject(Error("无法读取流程图")); }
    });
    res.once("close",()=>{if (!res.writableEnded) job.kill();});
    job.stdin?.on("error",()=>{});
    job.stdin?.end(image);
  });
  res.setHeader("Content-Type","application/json");
  res.end(JSON.stringify({nodes:flowNodes(lines)}));
}
