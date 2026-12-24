import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";

export async function posterSubjects(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (process.platform !== "darwin")
    throw Error("本机主体识别需要 macOS 14 或更高版本。");
  if (req.headers["content-type"] !== "image/png")
    throw Error("请重新截取 PNG 图片。");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > 16 * 1024 * 1024) throw Error("截图过大，请缩小选区后重试。");
    chunks.push(Buffer.from(part));
  }
  const script = fileURLToPath(
    new URL("./poster-subjects.swift", import.meta.url),
  );
  const output = await new Promise<string>((resolve, reject) => {
    const child = execFile(
      "/usr/bin/swift",
      [script],
      { timeout: 30000, maxBuffer: 24 * 1024 * 1024 },
      (error, stdout) => {
        if (error) reject(Error("主体识别未完成，请重新框选产品后重试。"));
        else resolve(stdout);
      },
    );
    res.once("close", () => {
      if (!res.writableEnded) child.kill();
    });
    child.stdin?.on("error", () => {}); // Process termination is reported by the callback.
    child.stdin?.end(Buffer.concat(chunks));
  });
  res.setHeader("Content-Type", "application/json");
  res.end(output);
}
