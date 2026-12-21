import {test,expect,type Page} from '@playwright/test';
import {pickResult} from '../scripts/web-search-dev';

const source={title:'PowerPoint guide',url:'https://example.org/slides',text:'An excerpt from the search results.'};
async function setup(page:Page){
  const calls:unknown[]=[];
  const status={fail:false,result:source as typeof source|null};
  let release!:()=>void;
  const wait=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/__web-search/search',async route=>{
    calls.push(route.request().postDataJSON());
    await wait;
    if(status.fail)return route.fulfill({status:503});
    return route.fulfill({body:JSON.stringify({result:status.result})+'\n'});
  });
  await page.goto('/compact.html#/web-search');
  const card=page.locator('[data-widget=web-search]');
  const inline=card.locator('.lite-inline-panel');
  const row=card.locator('[data-example=needs-input]');
  await expect(inline).toBeVisible();
  expect(calls).toEqual([]);
  return {calls,release,status,card,inline,row,chip:row.locator('.ic-sentence-token')};
}

for(const width of [1440,390]) test('typed search inserts once at '+width,async({page})=>{
  await page.setViewportSize({width,height:844});
  const {calls,release,card,chip}=await setup(page);
  const input=card.getByRole('textbox');
  const prompt='帮我在网上搜一下黄山，做一个旅行攻略';
  await input.fill(prompt);
  await expect.poll(()=>calls).toEqual([{query:'黄山',language:'zh-CN'}]);
  if(width===390){
    await chip.click();
    const view=page.locator('.input-controls-popover');
    await expect(view.locator('.ic-web-viewport')).toBeInViewport();
    await expect(view.getByRole('textbox')).toHaveCount(0);
    await expect(view.getByRole('status')).toContainText('黄山');
    await page.keyboard.press('Escape');
  }
  release();
  await expect(input).toHaveValue(prompt+'\n【网页参考】'+source.text+' '+source.url);
  await expect(card.locator('.ic-web-job a')).toHaveAttribute('href',source.url);
  await card.getByRole('button',{name:'撤销插入'}).click();
  await expect(input).toHaveValue(prompt);
  expect(calls).toHaveLength(1);
});

test('failed and unsafe results preserve typed text; retry inserts only the valid source',async({page})=>{
  const {release,status,card}=await setup(page);
  await page.getByRole('button',{name:'EN',exact:true}).click();
  const input=card.getByRole('textbox');
  status.fail=true;
  await input.fill('Look up Kyoto');
  release();
  const job=card.locator('.ic-web-job');
  await expect(job).toContainText('Search interrupted');
  const retry=job.getByRole('button',{name:'Retry'});
  status.fail=false;status.result=null;
  await retry.click();
  await expect(job).toContainText('No matching sources');
  status.result={...source,url:'javascript:alert(1)'};
  await retry.click();
  await expect(job).toContainText('No matching sources');
  await expect(input).toHaveValue('Look up Kyoto');
  status.result=source;
  await retry.click();
  await expect(input).toHaveValue(/Web source/);
});

test('cancel discards late response',async({page})=>{
  const {release,calls,card}=await setup(page);
  const input=card.getByRole('textbox');
  await input.fill('联网查询黄山');
  await expect.poll(()=>calls.length).toBe(1);
  await card.getByRole('button',{name:'取消',exact:true}).click();
  release();
  await expect(card.locator('.ic-web-job')).toContainText('已取消搜索');
  await expect(input).toHaveValue('联网查询黄山');
});

test('only matching public excerpts qualify, with clean destination URLs',()=>{
  const href='https://www.bing.com/ck/a?u=a1'+Buffer.from(source.url+'?utm_source=abc').toString('base64url');
  expect(pickResult([{...source,url:href}],'PowerPoint')).toEqual(source);
  for(const url of ['http://example.com','https://127.0.0.1/','https://a:b@example.com','javascript:alert(1)']){
    expect(pickResult([{...source,url}],'PowerPoint')).toBeNull();
  }
  expect(pickResult([source],'unrelated')).toBeNull();
});
