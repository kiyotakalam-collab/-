import {expect,type Page,type BrowserContext} from '@playwright/test';
import {readFileSync} from 'node:fs';
const years=JSON.parse(readFileSync(new URL('../public/year-events.json',import.meta.url),'utf8'));
export const retiredNames=['world-history-map-master','world-history-ambiguous-terms'];
export const notebookKey='world-history-chronology-errors-v1';
export async function bootReduced(page:Page,context:BrowserContext,route='/'){
 await context.route('**/year-events.json*',r=>r.fulfill({json:years}));
 await context.route('https://raw.githubusercontent.com/**/catalog-delta.json*',r=>r.abort());
 await context.route('https://raw.githubusercontent.com/**/culture-relations.json*',r=>r.abort());
 await page.goto(route);await expect(page.locator('[data-enter-area]')).toHaveCount(2);
}
export async function seedRetired(page:Page){await page.evaluate(async({names,key})=>{
 for(const name of names){
  const db=await new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{r.result.createObjectStore('meta');r.result.createObjectStore('events',{keyPath:'id'});};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
  await new Promise<void>((ok,no)=>{const t=db.transaction(['meta','events'],'readwrite');t.objectStore('meta').put({version:7,keep:true},'catalog');[false,false,false,true,true].forEach((correct,i)=>t.objectStore('events').put({id:'old-'+i,correct,at:`2026-12-01T00:00:0${i}.000Z`}));t.oncomplete=()=>ok();t.onerror=()=>no(t.error);});db.close();
 }
 localStorage.setItem(key,JSON.stringify({notes:[{id:'protected-note',wrongCount:3,correctCount:2}],session:{position:2,keep:true}}));
},{names:retiredNames,key:notebookKey});}
export async function savedRetired(page:Page){return page.evaluate(async({names,key})=>{
 const saved:Record<string,unknown>={notebook:localStorage.getItem(key)};
 for(const name of names){const db=await new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
  const t=db.transaction(['meta','events']);const get=(r:IDBRequest)=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});saved[name]=await Promise.all([get(t.objectStore('meta').getAll()),get(t.objectStore('events').getAll())]);db.close();
 }return saved;
},{names:retiredNames,key:notebookKey});}
export async function noRetiredAreas(page:Page){
 await expect(page.locator('[data-enter-area]')).toHaveCount(2);
 await expect(page.locator('[data-enter-area=culture]')).toBeVisible();await expect(page.locator('[data-enter-area=years]')).toBeVisible();
 await expect(page.locator('main')).not.toContainText('曖昧用語');await expect(page.locator('main')).not.toContainText('誤答ノート');await expect(page.locator('main')).not.toContainText('地図を学習');
}
