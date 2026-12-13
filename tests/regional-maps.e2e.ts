import {test,expect} from '@playwright/test';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {bootReduced,seedRetired,savedRetired,noRetiredAreas} from './retired-areas';
test('公開ビルドとSWに廃止教材を含めず、旧地図DBは保持する',async({page,context})=>{
 const worker=readFileSync('dist/sw.js','utf8');
 for(const name of ['historical-maps.json','historical_map_inventory.json','map-city-expansion-v1.json','map-land.geojson','map-licenses','ambiguous-terms.json','chronology-errors.json']){expect(existsSync('dist/'+name)).toBe(false);expect(worker).not.toContain(name);expect(existsSync('public/'+name)).toBe(true);}
 const script=readdirSync('dist/assets').find(x=>x.endsWith('.js'))!;expect(readFileSync('dist/assets/'+script,'utf8')).not.toContain('地図を学習する');
 await bootReduced(page,context);await seedRetired(page);const before=await savedRetired(page);
 await page.goto('/#/maps/region');await noRetiredAreas(page);expect(await savedRetired(page)).toEqual(before);
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>undefined));await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();await noRetiredAreas(page);expect(await savedRetired(page)).toEqual(before);
});
