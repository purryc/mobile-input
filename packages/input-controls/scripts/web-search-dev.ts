import type {IncomingMessage,ServerResponse} from 'node:http';
import {isIP} from 'node:net';
import type {Browser} from 'playwright';
import type {WebReference} from '../src/web-search-widget';

let jobs=0;
function source(raw:string){
  try {
    let url=new URL(raw);
    if(url.hostname.endsWith('.bing.com') && url.pathname==='/ck/a'){
      const dest=url.searchParams.get('u');
      if(!dest?.startsWith('a1')) return null;
      url=new URL(Buffer.from(dest.slice(2),'base64url').toString());
    }
    if(url.protocol!=='https:' || url.username || url.password || !url.hostname.includes('.') ||
       isIP(url.hostname) || /(^|\.)(bing\.com|localhost|local|internal|lan|home|test|invalid)$/.test(url.hostname))return null;
    for(const key of [...url.searchParams.keys()]){
      if(/^(utm_|token|auth|access_token|session|signature|code$|key$|msclkid)/i.test(key))url.searchParams.delete(key);
    }
    return url.href;
  }catch{return null;}
}

// Read an organic result excerpt only. Never open arbitrary links or execute page instructions.
export function pickResult(rows:WebReference[],query:string) {
  const terms=query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  for(const row of rows){
    const url=source(row.url);
    const title=row.title.trim().slice(0,180);
    const text=row.text.replace(/\s+/g,' ').replace(/(?:阅读更多|Read more)\s*$/i,'').trim().slice(0,360);
    if(!url || !title || text.length<12)continue;
    const content=(title+' '+text).toLowerCase();
    if(!terms.length || !terms.every(word=>content.includes(word))) continue;
    return {url,title,text};
  }
  return null;
}

// Loopback Vite only. A job owns an empty, disposable browser. No account, arbitrary
// address, cookies, file transfer, model or remote control endpoint is exposed.
export async function webSearchDev(req:IncomingMessage,res:ServerResponse,next:()=>void){
  if(!req.url?.startsWith('/__web-search/'))return next();
  const host=req.headers.host || '';
  if(req.method!=='POST' || req.url!=='/__web-search/search' ||
    !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||'') ||
    !/^(127\.0\.0\.1|localhost):\d+$/.test(host) || req.headers.origin!=='http://'+host ||
    req.headers['sec-fetch-site']!=='same-origin' || req.headers['content-type']!=='application/json'){
    res.writeHead(403).end();return;
  }
  let query:string,language:string;
  try{
    let body='';
    req.setEncoding('utf8');
    for await(const chunk of req){
      body+=chunk;
      if(body.length>1000)throw new Error();
    }
    const input=JSON.parse(body);
    query=input.query.trim();
    if(!query || query.length>180 || /[\r\n]/.test(query))throw new Error();
    language=input.language==='en'?'en-US':'zh-CN';
  }catch{res.writeHead(400).end();return;}
  if(jobs>=3){res.writeHead(429).end();return;}
  jobs++;
  let browser:Browser|undefined;
  const close=()=>{void browser?.close().catch(()=>{});};
  const timer=setTimeout(close,21000);
  res.once('close',close);
  res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'});
  res.flushHeaders();
  const send=(data:unknown)=>{if(!res.destroyed)res.write(JSON.stringify(data)+'\n');};
  try{
    const {chromium}=await import('playwright');
    if(res.destroyed)return;
    browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,timeout:8000});
    if(res.destroyed)return;
    const page=await browser.newPage({locale:language,viewport:{width:900,height:540},
      acceptDownloads:false,serviceWorkers:'block',permissions:[]});
    await page.context().route('**/*',route=>{
      const u=new URL(route.request().url());
      return u.protocol==='https:' && /(^|\.)(bing\.com|bing\.net|wikipedia\.org|wikimedia\.org)$/.test(u.hostname)
        ?route.continue():route.abort();
    });
    const cdp=await page.context().newCDPSession(page);
    let lastFrame=0;
    let painted=false;
    await cdp.send('Page.enable');
    await cdp.send('Page.setLifecycleEventsEnabled',{enabled:true});
    cdp.on('Page.lifecycleEvent',({name})=>{
      if(name==='init')painted=false;
      if(name==='firstContentfulPaint')painted=true;
    });
    cdp.on('Page.screencastFrame',({sessionId,data})=>{
      void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
      if(!painted || Date.now()-lastFrame<180 || res.writableLength>200000)return;
      lastFrame=Date.now();
      send({frame:'data:image/jpeg;base64,'+data});
    });
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:68,maxWidth:720,maxHeight:432});
    // Prefer the opening passage of an exact article for this product overview.
    // A search results page, disambiguation page or error is never a citation.
    const wiki=new URL('https://'+language.slice(0,2)+'.wikipedia.org/w/index.php');
    wiki.searchParams.set('search',query);
    send({step:'searching'});
    const article=await page.goto(wiki.href,{waitUntil:'domcontentloaded',timeout:7000}).catch(()=>null);
    if(article?.ok() && new URL(page.url()).hostname===wiki.hostname){
      send({step:'reading'});
      // Read the visible lead after layout, not hidden metadata or navigation text.
      const lead=page.locator('.mw-parser-output p').filter({hasText:/./}).first();
      await lead.scrollIntoViewIfNeeded({timeout:1400}).catch(()=>{});
      await page.waitForLoadState('load',{timeout:1200}).catch(()=>{});
      const overview=await page.evaluate(()=>{
        if(document.querySelector('#disambigbox, #disambig, .mw-search-results'))return null;
        const title=document.querySelector('h1')?.innerText.trim();
        const url=document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href || location.href;
        const text=Array.from(document.querySelectorAll<HTMLElement>('.mw-parser-output p'))
          .find(p=>!p.closest('table,aside') && p.innerText.trim().length>=30)?.innerText;
        return title && text ? {title,url,text:text.replace(/\[\d+\]/g,'').split(/(?<=[。！？])|(?<=[.!?])\s/)[0]} : null;
      });
      if(overview && overview.title.toLowerCase()===query.toLowerCase() && new URL(overview.url).pathname.startsWith('/wiki/')){
        const result=pickResult([overview],query);
        if(result){send({result});return;}
      }
    }
    send({step:'searching'});
    const target=new URL('https://www.bing.com/search');
    target.searchParams.set('q',query);
    const response=await page.goto(target.href,{waitUntil:'domcontentloaded',timeout:9000});
    if(!response?.ok())throw new Error();
    const rows=page.locator('#b_results li.b_algo');
    await rows.first().waitFor({timeout:4000}).catch(()=>{});
    if(!await rows.count() && await page.locator('iframe[src*="captcha"],#b_captcha,#challenge-form').count())throw new Error();
    send({step:'reading'});
    const results=await rows.evaluateAll(items=>items.slice(0,10).map(item=>{
      const link=item.querySelector<HTMLAnchorElement>('h2 a');
      return {title:link?.innerText || '',url:link?.href || '',text:item.querySelector<HTMLElement>('p')?.innerText || ''};
    }));
    send({result:pickResult(results,query)});
  }catch{send({error:true});}
  finally{
    clearTimeout(timer);
    res.off('close',close);
    res.end();
    await browser?.close().catch(()=>{});
    jobs--;
  }
}
