import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { indexedDB, IDBKeyRange } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { comparableYear, chronologyItems } from '../src/year-chronology';
import { openYearDatabase, questionId, selectYearQuestions, validateYearCatalog, yearProgress } from '../src/years';

const read=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
// The later, explicitly requested context edits are tested separately. Keep this import audit exact.
const current=validateYearCatalog(read('../public/year-events.json'));
const contextAudit=read('../data/year-context-20261209.json');
const previous=new Map<string,Partial<typeof current.items[number]>>(contextAudit.updates.map((u:{id:string;previous:Partial<typeof current.items[number]>})=>[u.id,u.previous]));
const catalog=validateYearCatalog({...current,version:contextAudit.baselineVersion,updatedAt:contextAudit.baselineUpdatedAt,items:current.items.map(item=>({...item,...previous.get(item.id)}))});
const audit=read('../data/year-request-20261208-audit.json');
const baseline={...catalog,version:audit.baselineVersion,updatedAt:'2026-11-09T13:38:12.485Z',items:catalog.items.slice(0,audit.baselineCount)};
const filter={direction:'event-year' as const,mode:'all' as const,level:'all' as const,region:'all',era:'all'};

describe('2026-12-08 requested year import',()=>{
  it('keeps all 460 original entries byte-for-byte in canonical JSON, including IDs and item versions',()=>{
    expect(baseline.items).toHaveLength(460);
    expect(createHash('sha256').update(JSON.stringify(baseline.items)).digest('hex')).toBe(audit.baselineItemsSha256);
    expect(catalog.version).toBe(4);
    expect(catalog.items).toHaveLength(audit.newTotal);
    expect(audit.addedCount+audit.baselineCount).toBe(audit.newTotal);
    expect(new Set(catalog.items.map(item=>item.id)).size).toBe(catalog.items.length);
  });
  it('accounts for every supplied atomic event and maps duplicates to their retained IDs',()=>{
    const byId=new Map(catalog.items.map(item=>[item.id,item]));
    expect(audit.decisions).toHaveLength(708);
    expect(audit.inputCandidates).toBe(audit.decisions.length);
    for(const status of ['added','existing','input-duplicate']){
      const key=status==='added'?'addedCount':status==='existing'?'existingMatches':'inputDuplicates';
      expect(audit.decisions.filter((d:{status:string})=>d.status===status)).toHaveLength(audit[key]);
    }
    for(const d of audit.decisions){
      expect(byId.get(d.targetId)).toMatchObject({year:d.registeredYear,event:d.registeredEvent});
      if(d.status==='existing')expect(baseline.items.some(item=>item.id===d.targetId)).toBe(true);
    }
    expect(new Set(audit.decisions.filter((d:{status:string})=>d.status==='added').map((d:{targetId:string})=>d.targetId)).size).toBe(audit.addedCount);
  });
  it('supports BCE questions and keeps approximate dates out of strict ordering',()=>{
    const added=catalog.items.slice(audit.baselineCount);
    const bce=added.find(item=>item.event==='マラトンの戦い')!;
    expect(comparableYear(bce.year)).toBe(-490);
    expect(selectYearQuestions(catalog,[],filter).find(q=>q.item.id===bce.id)?.answer).toBe(bce.year);
    const approximate=added.filter(item=>/頃|世紀/.test(item.year));
    expect(approximate.length).toBeGreaterThan(0);
    for(const item of approximate)expect(comparableYear(item.year)).toBeNull();
    expect(chronologyItems(catalog,filter).every(item=>item.year!=='0')).toBe(true);
    expect(added.find(item=>item.event.includes('シュマルカルデン同盟'))?.year).toBe('1531');
    expect(added.find(item=>item.event.includes('小ドイツ主義'))?.year).toBe('1849');
    expect(added.find(item=>item.event==='突厥による柔然撃破')?.year).toBe('552');
  });
  it('repeated sync, reopening and old/new backup restores preserve 3 wrong, 2 correct and the existing due date',async()=>{
    vi.stubGlobal('indexedDB',indexedDB);vi.stubGlobal('IDBKeyRange',IDBKeyRange);
    const name='year-import-'+crypto.randomUUID();let db=await openYearDatabase(name);
    const id=questionId(baseline.items[0].id,'event-year');
    try{
      await db.applyCatalog(baseline);
      for(const correct of [false,false,false,true,true])await db.addReview(id,correct,'before-import');
      const before=await db.load(),oldBackup=await db.exportBackup();
      await db.applyCatalog(catalog);await db.applyCatalog(catalog);
      await db.restoreBackup(oldBackup);
      expect((await db.load()).events).toEqual(before.events);
      expect(yearProgress((await db.load()).events).get(id)).toEqual(yearProgress(before.events).get(id));
      const backup=await db.exportBackup();db.close();db=await openYearDatabase(name);
      expect((await db.load()).catalog.items).toHaveLength(audit.newTotal);
      expect((await db.load()).events).toEqual(before.events);
      const restored=await openYearDatabase(name+'-restore');
      try{
        await restored.restoreBackup(oldBackup);await restored.restoreBackup(backup);await restored.restoreBackup(backup);
        const after=await restored.load();expect(after.events).toEqual(before.events);
        expect(yearProgress(after.events).get(id)).toMatchObject({wrong:3,correct:2});
        expect(after.catalog.items).toEqual(catalog.items);
        const unseen=selectYearQuestions(after.catalog,after.events,{...filter,mode:'unseen'});
        expect(unseen).toHaveLength(catalog.items.length-1);
      }finally{restored.close();}
    }finally{db.close();vi.unstubAllGlobals();}
  });
});
