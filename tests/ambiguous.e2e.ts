import {test,expect} from '@playwright/test';
import {bootReduced,retiredNames,seedRetired,savedRetired,noRetiredAreas} from './retired-areas';
test('曖昧用語の新規DBを作らず、旧DBと履歴を変更しない',async({page,context})=>{
 await bootReduced(page,context);const names=await page.evaluate(()=>indexedDB.databases().then(x=>x.map(d=>d.name)));for(const name of retiredNames)expect(names).not.toContain(name);
 await seedRetired(page);const before=await savedRetired(page);await page.goto('/#/ambiguous/groups');await noRetiredAreas(page);
 await page.locator('[data-nav=mastery]').click();await expect(page.locator('[data-analysis-area]')).toHaveCount(3);await expect(page.locator('[data-analysis-area=ambiguous]')).toHaveCount(0);
 expect(await savedRetired(page)).toEqual(before);await page.reload();expect(await savedRetired(page)).toEqual(before);
});
