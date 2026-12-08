import {test,expect,type Page,type BrowserContext} from '@playwright/test';
import type {YearCatalog,YearReview} from '../src/years';
const catalog:YearCatalog={schemaVersion:1,version:50,updatedAt:'2026-12-08T00:00:00.000Z',items:['紀元前490','紀元前480','紀元前478','紀元前449','1300頃'].map((year,i)=>({id:'choice-fixture-'+i,year,event:'架空の出来事'+i,region:i===0?'対象地域':'他地域',era:'架空時代',level:2,explanation:'テスト専用の説明',sources:[],version:1,deleted:false}))};
async function events(page:Page):Promise<YearReview[]>{return page.evaluate(async()=>{
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('world-history-year-test');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 try{return await new Promise<YearReview[]>((resolve,reject)=>{const r=db.transaction('reviews').objectStore('reviews').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}finally{db.close();}
});}
async function boot(page:Page,context:BrowserContext){
 await context.route('**/year-events.json*',route=>route.fulfill({json:catalog}));
 await page.goto('/');await page.locator('[data-enter-area=years]').click();
 await expect(page.locator('.chronology-stats').first()).toContainText('5');
 await page.locator('.mobile-nav [data-year-nav=quiz]').click();
}
for(const width of [360,393])test(`4択自動採点・二重タップ防止・誤答だけ再テスト・履歴保持 ${width}px`,async({page,context})=>{
 await page.setViewportSize({width,height:851});await boot(page,context);
 await page.locator('[name=format]').selectOption('choice');
 await expect(page.locator('.year-setup-bottom strong')).toHaveText('4');
 await page.locator('[name=mode]').selectOption('unseen');await page.locator('[name=region]').selectOption('対象地域');
 await page.locator('#year-options [type=submit]').click();
 await expect(page.locator('[data-year-choice]')).toHaveCount(4);await expect(page.locator('.year-answer')).toHaveCount(0);
 const options=await page.locator('[data-year-choice]').allTextContents();expect(new Set(options).size).toBe(4);
 const wrong=page.locator('[data-year-choice]').filter({hasText:'紀元前480'});
 await wrong.evaluate(button=>{(button as HTMLButtonElement).click();(button as HTMLButtonElement).click();});
 await expect(page.locator('.year-answer')).toContainText('× 不正解');await expect(page.locator('.year-answer')).toContainText('紀元前490');
 await expect.poll(async()=>(await events(page)).length).toBe(1);
 await expect(page.locator('[data-year-choice]:enabled')).toHaveCount(0);
 await page.locator('[data-year-action=next]').click();await expect(page.locator('.year-retest')).toContainText('1問');
 await page.locator('[data-year-action=retest]').click();await expect(page.locator('.year-prompt')).toContainText('架空の出来事0');
 await page.locator('[data-year-choice="紀元前490"]').click();await expect(page.locator('.year-answer')).toContainText('○ 正解');
 await page.locator('[data-year-action=next]').click();await expect(page.locator('.chronology-finished')).toContainText('今回の誤答はありません');await expect(page.locator('[data-year-action=retest]')).toHaveCount(0);
 const saved=await events(page);expect(saved.map(e=>e.correct).sort()).toEqual([false,true]);expect(new Set(saved.map(e=>e.sessionId)).size).toBe(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.reload();expect(await events(page)).toEqual(saved);await page.locator('[data-enter-area=years]').click();
 await page.locator('.mobile-nav [data-year-nav=history]').click();await expect(page.locator('main')).toContainText('累積正答 1 ／ 累積誤答 1');
});
test('一問一答の誤答のみ再テストと、選択肢不足・途中離脱の保護',async({page,context})=>{
 await boot(page,context);await page.locator('[name=region]').selectOption('対象地域');await page.locator('#year-options [type=submit]').click();
 await page.locator('[data-year-action=reveal]').click();await page.locator('[data-year-action=wrong]').click();
 await page.locator('[data-year-action=retest]').click();await expect(page.locator('.year-prompt')).toContainText('架空の出来事0');
 await page.locator('[data-year-action=reveal]').click();await page.locator('[data-year-action=correct]').click();
 expect((await events(page)).map(e=>e.correct).sort()).toEqual([false,true]);
 await page.locator('[data-year-action=stop]').click();await page.locator('[name=format]').selectOption('choice');await page.locator('#year-options [type=submit]').click();
 await page.locator('[data-year-action=stop]').click();expect(await events(page)).toHaveLength(2);
 await context.route('**/year-events.json*',route=>route.fulfill({json:{...catalog,version:51,items:catalog.items.map((item,i)=>({...item,version:2,deleted:i>1}))}}));
 await page.locator('header [data-nav=settings]').click();await page.locator('[data-year-action=sync]').click();await expect(page.locator('.chronology-tools')).toContainText('教材v51');
 await page.locator('header [data-nav=portal]').click();await page.locator('[data-enter-area=years]').click();await page.locator('.mobile-nav [data-year-nav=quiz]').click();await expect(page.locator('#year-options [type=submit]')).toBeDisabled();await expect(page.locator('#year-options')).toContainText('4つ必要');
 expect(await events(page)).toHaveLength(2);
});
