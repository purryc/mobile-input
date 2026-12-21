/** A public search is one intent in a draft, never the entire task. Keep citations
 * out of the next recognition pass, including after saving and restoring a draft. */
const citation = /^【(?:网页参考|Web source)】[^\n]*$/gm;
export function taskOnly(text:string) {
  return text.replace(citation,line=>' '.repeat(line.length));
}

const privateSource = /本地|电脑里|文件管理|这份|这个文件|桌面上|我的|我的日程|日历里|项目(?:里|中|内|文件|目录|资料)|网盘|图库|文件夹|附件|内部|内网|知识库|企业微信|飞书|腾讯文档|通讯录|邮箱|个人信息|客户名单|密码|密钥|验证码|身份证|手机号|我[们的]+(?:文件|文档|合同|项目|资料)|\b(?:local|my files?|our (?:files?|project)|attached|attachments?|intranet|internal|private|password|api key|email|knowledge base|workspace|folder|drive)\b/i;
const decline = /(?:不(?:用|要|需要|必|许|想|再)|禁止|取消|停止|别|无需|不能|勿|拒绝).{0,12}(?:搜|查|联网|上网)|(?:不要|不用|别|取消|停止)(?:了|再搜)[。！\s]*$|\b(?:do not|don't|never|no need to|stop|without|avoid|cancel)\b.{0,24}(?:search|look up|brows|internet|online|web)/i;
const ask = /(?:(?:在|去|从|到)?(?:全网|网上|互联网上?|网页上?|网络上?|上网|联网|在线|百度|谷歌|必应|Google|Bing)(?:帮我|给我)?(?:搜索|搜寻|搜集|搜|查找|查询|查阅|查一查|查|检索|找找|找|了解|看看)|搜一搜|搜一下|搜索|搜搜|检索一下|查一下|查一查|查查|搜下|查下|(?:帮我|给我)搜|\b(?:web search|search(?: the (?:web|internet)| online)?(?: for)?|look up|google|find online|browse the web for)\b)/gi;
const sensitive = /@|https?:|www\.|[\\/]|(?:\d[\s-]?){8}|(?:token|secret|sk-)\b/i;

export function webSearchTopic(text:string):string {
  const task=taskOnly(text);
  if(decline.test(task) || privateSource.test(task))return '';
  const matches=[...task.matchAll(ask)];
  const cue=matches.at(-1);
  if(!cue || cue.index===undefined)return '';
  const before=task.slice(0,cue.index).split(/[。！？；\n]/).pop() || '';
  if(/(?:实现|开发|设计|添加|新增|创建|做一个|插入|如何|怎么|怎样|build a|design a|how to)\s*(?:一个|个|支持|the )?$/i.test(before))return '';
  const tail=task.slice(cue.index+cue[0].length);
  if(/^[：:\s]*(?:框|按钮|引擎|功能|控件|组件|入口|图标|历史|记录|栏|页面|插件|接口|结果|bar\b|button\b|engine\b|box\b|widget\b|history\b|results?\b)/i.test(tail))return '';
  const quoted=tail.match(/^[\s:：]*(?:一下|下)?\s*[“「"]([^”」"\n]+)[”」"]/);
  let topic=quoted?.[1] || tail
    .replace(/^[\s:：]*(?:一下关于|一下|一搜|一查|一找|找看|下|看|有关|关于)?\s*/,'')
    .split(/[，,。！？；;!?\n]|(?:然后|并且|顺便|再帮我|并(?:整理|写|做|生成|总结|插入|列出|告诉|用|把)|用来|用于|给我(?:写|做|整理))|\s+(?:and (?:then )?(?:write|prepare|summari[sz]e|make|add|insert|create)|for my|online\b)/i)[0]
    .replace(/(?:的)?(?:相关资料|背景资料|产品介绍|相关信息|资料|简介|是什么|是什么时候|的介绍|的信息|的定义|的资料|的背景|的相关内容|的官网|的相关信息)(?:吧|呢|。)?$/,'')
    .replace(/^(?:关于|有关|information (?:about|on) |an? (?:overview|introduction) (?:of|to) )/i,'')
    .replace(/(?:吧|呢|吗|[。.\s])+$/,'').trim();
  // Topic-first phrasing, e.g. “故宫博物院，帮我上网查一下”.
  if(!topic && /[，,]/.test(before))topic=before.split(/[，,]/).at(-2)?.trim() || '';
  if(topic.length<2 || topic.length>96 || !/[\p{L}\p{N}]/u.test(topic) ||
    sensitive.test(topic) || privateSource.test(topic) ||
    /^(?:搜索|一下|相关|这些|这个|那个|资料|网页|一下资料|资料库|内容|信息|the web|online|this|it|something)$/i.test(topic))return '';
  return topic;
}

export function webInsertion(text:string,reference:{text:string;url:string},english:boolean){
  const excerpt=reference.text.replace(/\s+/g,' ').trim();
  // Decode international paths, keeping reserved delimiters and escaped controls intact.
  const readable=reference.url.replace(/(?:%[89A-Fa-f][\da-fA-F])+/g, chunk=>{
    try {return decodeURIComponent(chunk);} catch{return chunk;}
  });
  return (text && !text.endsWith('\n')?'\n':'')+(english?'【Web source】':'【网页参考】')+excerpt+' '+readable;
}
