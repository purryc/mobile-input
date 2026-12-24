import { openAIKey } from "./workbuddy-openai.js";

export const liveModel = "gpt-live-1.2";

// The client can only negotiate the microphone and event channel. Never pass
// client-supplied instructions, delegation settings or credentials upstream.
export async function startLiveSession(input: unknown, signal: AbortSignal) {
  const sdp = (input as { sdp?: unknown })?.sdp;
  if (
    typeof sdp !== "string" ||
    sdp.length > 64000 ||
    !/^v=0\r?\n/.test(sdp) ||
    !/^m=audio /m.test(sdp) ||
    !/^m=application /m.test(sdp) ||
    /^m=(?!audio |application )/m.test(sdp)
  )
    throw Error("无效的语音连接请求");
  if (process.env.WORKBUDDY_OFFLINE === "1") throw Error("当前为离线模式");
  const key = await openAIKey();
  if (!key) throw Error("请先配置服务端 GPT 密钥");
  const response = await fetch("https://api.openai.com/v1/live/sessions", {
    method: "POST",
    signal,
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + key,
    },
    body: JSON.stringify({
      session: {
        model: liveModel,
        store: false,
        delegation: { type: "client" },
        speech_eagerness: "low",
        instructions:
          "你是小艺 Work 演示文稿编辑器的静默听写端。只听取用户的编辑指令。始终保持安静，不要问候、回答、复述、确认或委派任务。编辑由应用处理。",
      },
      transport: { type: "webrtc", sdp },
    }),
  }).catch(() => {
    throw Error("无法连接 GPT Live，请重试");
  });
  if (!response.ok) throw Error(`GPT Live 连接失败（${response.status}）`);
  const result = await response.json().catch(() => null);
  const answer = result?.transport?.sdp;
  if (typeof answer !== "string" || !answer.startsWith("v=0"))
    throw Error("GPT Live 没有返回连接信息");
  return { sdp: answer };
}
