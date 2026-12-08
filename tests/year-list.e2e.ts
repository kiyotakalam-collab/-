import {test,expect,type Page,type BrowserContext} from '@playwright/test';
import type {YearCatalog} from '../src/years';
const catalog:YearCatalog={schemaVersion:1,version:50,updatedAt:'2026-12-08T00:00:00.000Z',items:['紀元前490','紀元前480','1900','1901','1300頃',...Array.from({length:51},(_,i)=>String(1000+i))].map((year,i)=>({id:'list-fixture-'+i,year,event:i===0?'架空の出来事A':i===1?'架空の出来事B':'架空の出来事'+i,region:i<2?'地区A':'地区B',era:i<2?'架空の古代':'架空の近代',level:2,explanation:'試験専用の解説',sources:[{title:'試験専用出典',url:'https://example.org/test'}],version:1,deleted:false}))};
async function saved(page:Page){return page.evaluate(async()=>{
 const db=await new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open('world-history-year-test');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
 try{return await new Promise<unknown[]>((ok,no)=>{const r=db.transaction('reviews').objectStore('reviews').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}finally{db.close();}
});}
async function boot(page:Page,context:BrowserContext){
 await context.route('**/year-events.json*',route=>route.fulfill({json:catalog}));await page.goto('/');await page.locator('[data-enter-area=years]').click();
 await expect(page.locator('.chronology-stats').first()).toContainText('56');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open('world-history-year-test');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
  await new Promise<void>((ok,no)=>{const t=db.transaction('reviews','readwrite');[false,false,false,true,true].forEach((correct,i)=>t.objectStore('reviews').put({id:'existing-list-'+i,questionId:'list-fixture-0::event-year',correct,at:`2026-12-01T00:00:0${i}.000Z`,sessionId:'old'}));t.oncomplete=()=>ok();t.onerror=()=>no(t.error);});db.close();
 });
 await page.locator('.mobile-nav [data-year-nav=list]').click();
}
for(const width of [360,393])test(`年号一覧の全体切替・個別タップ・条件保持・履歴保護 ${width}px`,async({page,context})=>{
 await page.setViewportSize({width,height:851});await boot(page,context);const before=await saved(page);
 await expect(page.locator('.year-catalog-row')).toHaveCount(50);await expect(page.locator('#year-list-options')).toBeHidden();
 await expect(page.locator('.year-date-button').first()).toContainText('490');await expect(page.locator('.year-century-heading').first()).toHaveText('紀元前5世紀');
 await page.locator('[data-year-list-visibility=hide]').click();await expect(page.locator('.chronology-list-year')).toHaveCount(0);
 const first=page.locator('[data-year-list-reveal=list-fixture-0]');await expect(first).toHaveAccessibleName('架空の出来事Aの年号を表示');
 await first.click();await expect(first).toContainText('紀元前490年');await expect(first).toHaveAccessibleName('架空の出来事Aの年号：紀元前490。タップで隠す');
 await expect(page.locator('[data-year-list-reveal=list-fixture-1]')).toContainText('？');await expect(page.locator('.year-catalog-row[open]')).toHaveCount(0);
 await first.focus();await page.keyboard.press('Enter');await expect(first).toContainText('？');
 await first.click();await page.locator('[data-year-list-visibility=hide]').click();await expect(page.locator('.chronology-list-year')).toHaveCount(0);
 await page.locator('[data-year-list-visibility=show]').click();await expect(page.locator('.chronology-list-year')).toHaveCount(50);
 await page.locator('#year-list-order').selectOption('newest');await expect(page.locator('.year-date-button').first()).toContainText('1901');
 await page.locator('[data-year-action=list-filters]').click();await page.locator('[name=listRegion]').selectOption('地区A');
 await expect(page.locator('.year-catalog-row')).toHaveCount(2);await page.locator('[data-year-list-visibility=hide]').click();await expect(page.locator('[name=listRegion]')).toHaveValue('地区A');
 await page.locator('#year-search').fill('出来事A');await expect(page.locator('.year-catalog-row')).toHaveCount(1);await expect(page.locator('.chronology-list-year')).toHaveCount(0);
 await page.locator('.year-entry-title').click();await expect(page.locator('.year-entry-body')).toBeVisible();await expect(page.locator('.year-entry-body')).toContainText('試験専用出典');
 expect(await saved(page)).toEqual(before);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>undefined));await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();
 await page.locator('[data-enter-area=years]').click();await page.locator('.mobile-nav [data-year-nav=list]').click();
 await expect(page.locator('[data-year-list-visibility=hide]')).toHaveAttribute('aria-pressed','true');await expect(page.locator('.chronology-list-year')).toHaveCount(0);
 await page.locator('[data-year-action=list-more]').click();await expect(page.locator('.year-catalog-row')).toHaveCount(56);await expect(page.locator('.chronology-list-year')).toHaveCount(0);
 await expect(page.locator('.year-century-heading').last()).toHaveText('概数・期間');await page.locator('[data-year-list-reveal=list-fixture-4]').click();await expect(page.locator('[data-year-list-reveal=list-fixture-4]')).toContainText('1300頃');
 expect(await saved(page)).toEqual(before);
});
