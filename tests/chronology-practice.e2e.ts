import {test,expect} from '@playwright/test';
import {bootReduced,seedRetired,savedRetired,noRetiredAreas} from './retired-areas';
test('誤答ノートの旧演習・一覧・結果URLはホームへ戻り、途中記録も削除しない',async({page,context})=>{
 await bootReduced(page,context);await seedRetired(page);const before=await savedRetired(page);
 for(const route of ['list','setup','review','results','add']){await page.goto('/#/chronology-errors/'+route);await noRetiredAreas(page);await expect(page).toHaveURL(/#\/$/);expect(await savedRetired(page)).toEqual(before);}
 await page.evaluate(()=>{history.pushState({view:'chronology-errors'},'','#/chronology-errors/review');history.pushState({view:'portal'},'','#/');});await page.goBack();await noRetiredAreas(page);expect(await savedRetired(page)).toEqual(before);
});
