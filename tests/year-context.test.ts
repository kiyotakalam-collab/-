import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {indexedDB,IDBKeyRange} from 'fake-indexeddb';
import {describe,it,expect,vi} from 'vitest';
import {yearContext} from '../src/year-context';
import {validateYearCatalog,openYearDatabase,questionId,yearProgress,type YearItem} from '../src/years';

const read=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const catalog=validateYearCatalog(read('../public/year-events.json'));
const audit=read('../data/year-context-20261209.json') as {baselineVersion:number;baselineUpdatedAt:string;updatedCount:number;titleUpdatedCount:number;updates:{id:string;previous:Pick<YearItem,'event'|'explanation'|'sources'|'version'>;context:string;reference:{title:string;url:string}}[]};
const previous=new Map(audit.updates.map(u=>[u.id,u.previous]));
const oldCatalog=validateYearCatalog({...catalog,version:audit.baselineVersion,updatedAt:audit.baselineUpdatedAt,items:catalog.items.map(item=>({...item,...previous.get(item.id)}))});

describe('年号の主体・背景補足',()=>{
  it('preserves all 886 fixed IDs, years and classification tags',()=>{
    expect(catalog.items).toHaveLength(886);expect(catalog.version).toBe(5);
    const invariant=catalog.items.map(({id,year,era,region,level,deleted})=>({id,year,era,region,level,deleted}));
    expect(createHash('sha256').update(JSON.stringify(invariant)).digest('hex')).toBe('fe35423259e0dc425a8f88104af078694ce1f615751e5f05f3d1195124eee793');
    expect(new Set(catalog.items.map(item=>item.id)).size).toBe(886);
  });
  it('versions each approved update and retains the original explanation and source information',()=>{
    const byId=new Map(catalog.items.map(item=>[item.id,item]));
    expect(audit.updates).toHaveLength(774);expect(new Set(audit.updates.map(u=>u.id)).size).toBe(774);
    expect(audit.updates.filter(u=>byId.get(u.id)!.event!==u.previous.event)).toHaveLength(180);
    for(const update of audit.updates){
      const item=byId.get(update.id)!;
      expect(item.version).toBe(update.previous.version+1);
      expect(item.explanation).toBe(`補足：${update.context}\n\n${update.previous.explanation}`);
      for(const source of update.previous.sources)expect(item.sources).toContainEqual(source);
      expect(item.sources.some(s=>s.url===update.reference.url)).toBe(true);
      expect(new URL(update.reference.url).hostname).toBe('www.y-history.net');
    }
  });
  it('clarifies Goa and distinguishes similarly named treaties',()=>{
    const goa=catalog.items.find(x=>x.id==='yr-p218-018')!;
    expect(goa.event).toBe('ポルトガルがインドのゴアを占領');expect(goa.year).toBe('1510');
    expect(yearContext(goa)).toContain('アルブケルケ');
    const tianjin=catalog.items.filter(x=>x.event.startsWith('天津条約'));
    expect(tianjin.find(x=>x.year==='1858')?.sources.some(x=>x.url.includes('wh1303-048'))).toBe(true);
    expect(tianjin.find(x=>x.year==='1885')?.sources.some(x=>x.url.includes('wh1302-087'))).toBe(true);
  });
  it('only previews the curated note and never exposes dated explanatory text before answering',()=>{
    expect(yearContext({explanation:'出典：資料。1510年の出来事。'})).toBe('');
    expect(yearContext({explanation:'補足：ポルトガルが占領。\n\n1510年。'})).toBe('ポルトガルが占領。');
    for(const note of ['1510年に占領','１５１０年に占領','紀元前の出来事','前490の戦い','16世紀の出来事'])expect(yearContext({explanation:'補足：'+note})).toBe('');
  });
  it('repeated annotation sync, reopening and old/new restores preserve 3 wrong, 2 correct and due dates',async()=>{
    vi.stubGlobal('indexedDB',indexedDB);vi.stubGlobal('IDBKeyRange',IDBKeyRange);
    const name='year-context-'+crypto.randomUUID();let db=await openYearDatabase(name);
    const id=questionId('yr-p218-018','event-year');
    try{
      await db.applyCatalog(oldCatalog);
      for(const correct of [false,false,false,true,true])await db.addReview(id,correct,'before-context');
      const before=await db.load(),oldBackup=await db.exportBackup();
      await db.applyCatalog(catalog);await db.applyCatalog(catalog);await db.restoreBackup(oldBackup);
      db.close();db=await openYearDatabase(name);
      const after=await db.load();expect(after.events).toEqual(before.events);
      expect(after.orderingEvents).toEqual(before.orderingEvents);
      expect(yearProgress(after.events).get(id)).toEqual(yearProgress(before.events).get(id));
      expect(yearProgress(after.events).get(id)).toMatchObject({wrong:3,correct:2});
      expect(after.catalog.items).toEqual(catalog.items);
      const restored=await openYearDatabase(name+'-restore');
      try{
        const backup=await db.exportBackup();await restored.restoreBackup(oldBackup);await restored.restoreBackup(backup);await restored.restoreBackup(backup);
        expect((await restored.load()).events).toEqual(before.events);expect((await restored.load()).catalog.items).toEqual(catalog.items);
      }finally{restored.close();}
    }finally{db.close();vi.unstubAllGlobals();}
  });
});
