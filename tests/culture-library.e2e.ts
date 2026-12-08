import {test,expect,type Page,type BrowserContext} from '@playwright/test';
import {seedCatalog} from '../src/seed';
async function records(page:Page){return page.evaluate(async()=>{
 const db=await new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open('cultural-history-master');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
 const get=<T>(r:IDBRequest<T>)=>new Promise<T>((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
 try{const t=db.transaction(['meta','events'],'readonly');const [catalog,events]=await Promise.all([get(t.objectStore('meta').get('catalog')),get(t.objectStore('events').getAll())]);return {catalog,events};}finally{db.close();}
});}
async function library(page:Page){await expect(page.locator('[data-enter-area=culture], .mobile-nav [data-nav=library]').first()).toBeVisible();if(await page.locator('[data-enter-area=culture]').isVisible())await page.locator('[data-enter-area=culture]').click();await page.locator('.mobile-nav [data-nav=library]').click();}
async function boot(page:Page,context:BrowserContext){
 await context.route('**/catalog-delta.json*',route=>route.fulfill({json:{schemaVersion:1,version:seedCatalog.version,updatedAt:seedCatalog.updatedAt,items:[],cards:[]}}));
 await context.route('**/culture-relations.json*',route=>route.fulfill({json:{schemaVersion:1,version:1,updatedAt:seedCatalog.updatedAt,relations:[],comparisonSets:[]}}));
 await page.goto('/');await library(page);
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open('cultural-history-master');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
  await new Promise<void>((ok,no)=>{const t=db.transaction('events','readwrite');[false,false,false,true,true].forEach((correct,i)=>t.objectStore('events').put({id:'culture-library-old-'+i,cardId:'gr-homer-iliad-author',correct,reviewedAt:`2026-12-01T00:00:0${i}.000Z`,sessionId:'old'}));t.oncomplete=()=>ok();t.onerror=()=>no(t.error);});db.close();
 });
}
for(const width of [360,393])test(`文化史一覧の人名・作品の3切替と履歴保持 ${width}px`,async({page,context})=>{
 await page.setViewportSize({width,height:851});await boot(page,context);const before=await records(page);
 await expect(page.locator('.culture-library-row')).toHaveCount(50);await page.locator('[data-action=library-more]').click();await expect(page.locator('.culture-library-row')).toHaveCount(100);
 await page.locator('#library-search').fill('ホメロス');const row=page.locator('[data-culture-library-id=gr-homer]');
 await expect(row).toContainText('ホメロス');await expect(row).toContainText('イリアス');await expect(row).toContainText('オデュッセイア');
 await page.locator('[data-library-mode=people]').click();await expect(page.locator('#library-search')).toHaveValue('ホメロス');
 await expect(row).not.toContainText('ホメロス');await expect(row).toContainText('イリアス');
 const person=row.locator('.culture-library-column').first().locator('button');await expect(person).toHaveAccessibleName('人名を表示');
 await person.click();await expect(person).toContainText('ホメロス');await expect(row.locator('details')).not.toHaveAttribute('open','');
 await person.focus();await page.keyboard.press('Enter');await expect(person).toHaveAttribute('data-masked','true');
 await person.click();await page.locator('[data-library-mode=people]').click();await expect(person).toHaveAttribute('data-masked','true');
 await page.locator('[data-library-mode=works]').click();await expect(row).toContainText('ホメロス');await expect(row).not.toContainText('イリアス');await expect(row).not.toContainText('オデュッセイア');
 const work=row.locator('.culture-library-column').nth(1).locator('button').first();await work.click();await expect(work).toHaveAttribute('data-masked','false');await work.click();await expect(work).toHaveAttribute('data-masked','true');
 await page.locator('[data-library-mode=show]').click();await expect(row).toContainText('イリアス');await row.locator('summary').click();await expect(row.locator('.linked-cards')).toBeVisible();
 expect(await records(page)).toEqual(before);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('[data-library-mode=works]').click();await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>undefined));await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();await library(page);
 await expect(page.locator('[data-library-mode=works]')).toHaveAttribute('aria-pressed','true');await page.locator('#library-search').fill('ホメロス');await expect(page.locator('[data-culture-library-id=gr-homer]')).not.toContainText('イリアス');
 expect(await records(page)).toEqual(before);
});
