// Map learning was intentionally retired. Test its replacement contract, not obsolete controls.
import {test,expect} from '@playwright/test';
import {bootReduced,noRetiredAreas} from './retired-areas';
for(const width of [360,393])test(`地図を含む旧エリアの導線を廃止し、2エリアだけを表示 ${width}px`,async({page,context})=>{
 await page.setViewportSize({width,height:851});await bootReduced(page,context,'/#/maps/map');await noRetiredAreas(page);await expect(page).toHaveURL(/#\/$/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('[data-nav=settings]').first().click();await expect(page.locator('main')).not.toContainText('曖昧用語');await expect(page.locator('main')).not.toContainText('地図');
});
