import {test,expect,type Page} from '@playwright/test';

const editor=(page:Page)=>page.locator('.wb-sentence-composer');
const trigger=(page:Page)=>page.locator('.ic-web-trigger');
const excerpt='网页中的公开文字，附带 30 分钟和红色。';
async function setup(page:Page){
  const requests:string[]=[];
  let release!:()=>void;
  const wait=new Promise<void>(r=>{release=r;});
  await page.route('**/__web-search/search',async route=>{
    const {query}=route.request().postDataJSON();
    requests.push(query);
    await wait;
    await route.fulfill({body:JSON.stringify({result:{title:query,text:excerpt,url:'https://example.org/'+encodeURIComponent(query)}})+'\n'});
  });
  await page.goto('/?language=zh');
  await expect(editor(page)).toBeVisible();
  return {requests,release};
}

test('the initiating editor gets the source once without opening a panel and preserves continued typing',async({page})=>{
  const {requests,release}=await setup(page);
  const prompt='帮我联网搜索故宫博物院的简介，写成参观指南';
  await editor(page).fill(prompt);
  await expect.poll(()=>requests).toEqual(['故宫博物院']);
  await expect(page.locator('.ic-web-surface')).toHaveCount(0);
  const continued=prompt+'，适合学生阅读';
  await editor(page).fill(continued);
  release();
  await expect(editor(page)).toHaveAttribute('data-value',continued+'\n【网页参考】'+excerpt+' https://example.org/故宫博物院');
  await expect(editor(page)).toBeFocused();
  await expect(editor(page).locator('[data-kind=color],[data-kind=duration]')).toHaveCount(0);
  await page.getByRole('button',{name:'撤销插入'}).click();
  await expect(editor(page)).toHaveAttribute('data-value',continued);
  await page.waitForTimeout(1100);
  expect(requests).toHaveLength(1);
});

test('chip opens one browser with progress below; closing it keeps the task alive',async({page})=>{
  const {requests,release}=await setup(page);
  await editor(page).fill('Search the web for Kyoto and write a guide');
  await trigger(page).click();
  const panel=page.locator('.ic-web-surface');
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('textbox')).toHaveCount(0);
  await expect(panel.getByRole('status')).toContainText('Kyoto');
  const a=await panel.locator('.ic-web-viewport').boundingBox(),b=await panel.locator('.ic-web-job').boundingBox();
  expect(a!.y+a!.height).toBeLessThanOrEqual(b!.y);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  release();
  await expect(editor(page)).toContainText(excerpt);
  await trigger(page).click();
  await expect(panel.getByRole('status')).toContainText('已插入');
  expect(requests).toEqual(['Kyoto']);
});

test('typing a different query or changing drafts never attaches stale results',async({page})=>{
  const {requests,release}=await setup(page);
  await editor(page).fill('帮我查一下西湖');
  await expect.poll(()=>requests.length).toBe(1);
  await editor(page).fill('上网搜索黄山');
  await expect.poll(()=>requests).toEqual(['西湖','黄山']);
  await page.getByRole('button',{name:'新建演示',exact:true}).first().click();
  await expect(editor(page)).toHaveAttribute('data-value','');
  release();
  await page.waitForTimeout(1050);
  await expect(editor(page)).toHaveAttribute('data-value','');
  await expect(trigger(page)).toHaveCount(0);
});

test('private, negative and incomplete tasks stay offline',async({page})=>{
  const {requests}=await setup(page);
  for(const prompt of ['在项目文件夹搜索合同','不要联网搜索故宫','帮我上网查一下','设计一个搜索框']){
    await editor(page).fill(prompt);
    await page.waitForTimeout(1020);
  }
  expect(requests).toEqual([]);
});
