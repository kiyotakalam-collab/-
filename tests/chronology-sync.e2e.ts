import {test,expect} from '@playwright/test';
import {bootReduced,notebookKey,noRetiredAreas} from './retired-areas';
test('起動・フォーカス・通信復帰でも廃止機能を同期せず、誤答ノートを保持する',async({page,context})=>{
 const requests:string[]=[];page.on('request',request=>{if(/historical-maps|map-land|map-city-expansion|ambiguous-terms|chronology-errors\.json|script\.google\.com/.test(request.url()))requests.push(request.url());});
 await bootReduced(page,context);const data=JSON.stringify({notes:[{id:'old',wrongCount:3,correctCount:2}],savedSession:{index:2}});await page.evaluate(({key,data})=>localStorage.setItem(key,data),{key:notebookKey,data});
 await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('online'));});
 await page.goto('/#/chronology-errors');await noRetiredAreas(page);await expect(page).toHaveURL(/#\/$/);
 expect(await page.evaluate(key=>localStorage.getItem(key),notebookKey)).toBe(data);expect(requests).toEqual([]);
});
