import {describe,it,expect,vi,afterEach} from 'vitest';
import {buildLibraryRows,libraryBriefMasker,libraryNameHidden,readLibraryMode,saveLibraryMode,LIBRARY_MODE_KEY} from '../src/culture-library';
import {makeItem,makeCard,TIME} from './fixtures';
import type {Catalog} from '../src/types';
import type {CultureRelation} from '../src/culture-feature-types';
import {seedCatalog} from '../src/seed';
const fixture=():Catalog=>({schemaVersion:1,version:1,updatedAt:TIME,items:[
 makeItem('author',{canonicalName:'架空著者甲',aliases:['架空の別名','A+B'],description:'架空著者甲（架空の別名、A+B）は『架空作品乙』の著者。'}),
 makeItem('work',{kind:'work',canonicalName:'架空作品乙',aliases:['架空作品別名'],description:'架空作品乙は架空著者甲の作品。'}),
 makeItem('other',{canonicalName:'架空人物丙',description:'『別人の著作』を批判した。'}),
 makeItem('deleted',{kind:'work',canonicalName:'停止作品',deleted:true}),
],cards:[]});
const relation=(patch:Partial<CultureRelation>={}):CultureRelation=>({id:'authored-test',fromId:'author',toId:'work',type:'authored',description:'架空の著作対応',verification:'provisional',sources:[{title:'テスト用'}],...patch});
afterEach(()=>vi.unstubAllGlobals());
describe('culture library names and briefs',()=>{
 it('uses explicit authored relations only and keeps every active item and the source catalog intact',()=>{
  const catalog=fixture(),before=JSON.stringify(catalog);
  const rows=buildLibraryRows(catalog,[relation(),relation({id:'not-author',fromId:'other',type:'influenced'}),relation({id:'deleted-link',toId:'deleted'}),relation({id:'missing',toId:'missing'})]);
  expect(rows.map(row=>row.item.id)).toEqual(['author','work','other']);
  expect(rows[0].right.map(x=>x.text)).toEqual(['架空作品乙']);expect(rows[1].left.map(x=>x.text)).toEqual(['架空著者甲']);
  expect(rows[2].right).toEqual([]);expect(JSON.stringify(catalog)).toBe(before);
 });
 it('reuses explicit cards, deduplicates names and does not infer authors from descriptions or images',()=>{
  const catalog=fixture();catalog.cards=[
   makeCard('a',{knowledgeId:'author',type:'person-work',answer:'架空作品別名'}),
   makeCard('b',{knowledgeId:'author',type:'work-author',question:'『架空作品乙』の作者は？',answer:'架空著者甲'}),
   makeCard('c',{knowledgeId:'work',type:'work-author',question:'『架空作品乙』の作者は？',answer:'架空著者甲'}),
   makeCard('d',{knowledgeId:'author',type:'person-work',answer:'停止作品'}),
   makeCard('e',{knowledgeId:'other',type:'image',question:'『別人の著作』の作者は？',answer:'架空人物丙'}),
   makeCard('f',{knowledgeId:'author',type:'person-work',answer:'削除カード作品',deleted:true}),
  ];const rows=buildLibraryRows(catalog,[]);
  expect(rows[0].right.map(x=>x.text)).toEqual(['架空作品乙']);expect(rows[1].left[0].text).toBe('架空著者甲');expect(rows[2].right).toEqual([]);
 });
 it('does not connect an author to another work quoted in a mismatched question',()=>{
  const catalog=fixture();catalog.cards=[makeCard('wrong-owner',{knowledgeId:'work',type:'work-author',question:'『別作品』の作者は？',answer:'架空著者甲'})];
  expect(buildLibraryRows(catalog,[])[1].left[0].text).toBe('架空作品乙');
 });
 it('masks names and aliases in briefs, including regex punctuation, while preserving the opposite clue',()=>{
  const rows=buildLibraryRows(fixture(),[relation()]),text=rows[0].item.description;
  const people=libraryBriefMasker(rows,'people')(text),works=libraryBriefMasker(rows,'works')(text);
  for(const name of ['架空著者甲','架空の別名','A+B'])expect(people).not.toContain(name);
  expect(people).toContain('架空作品乙');expect(works).not.toContain('架空作品乙');expect(works).toContain('架空著者甲');
  expect(libraryBriefMasker(rows,'works')('『未登録の作品名』について')).toBe('『［作品名］』について');
  expect(libraryBriefMasker(rows,'show')(text)).toBe(text);
  expect(libraryBriefMasker(rows,'people')('あ'.repeat(89)+'架空著者甲')).not.toContain('架空');
  expect(libraryNameHidden(rows[0].left[0],'people')).toBe(true);expect(libraryNameHidden(rows[0].right[0],'people')).toBe(false);
 });
 it('retains the real seed curriculum and displays Homer with existing Iliad/Odyssey cards',()=>{
  const before=JSON.stringify(seedCatalog),rows=buildLibraryRows(seedCatalog,[]),homer=rows.find(row=>row.item.id==='gr-homer')!;
  expect(rows).toHaveLength(seedCatalog.items.filter(x=>!x.deleted).length);
  expect(homer.right.map(x=>x.text)).toContain('イリアス');expect(homer.right.map(x=>x.text)).toContain('オデュッセイア');
  expect(JSON.stringify(seedCatalog)).toBe(before);
 });
 it('persists only display settings, falls back safely for invalid or blocked storage',()=>{
  const saved=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(key:string)=>saved.get(key),setItem:(key:string,value:string)=>saved.set(key,value)});
  expect(readLibraryMode()).toBe('show');saveLibraryMode('people');expect(readLibraryMode()).toBe('people');saveLibraryMode('works');expect(readLibraryMode()).toBe('works');
  expect([...saved.keys()]).toEqual([LIBRARY_MODE_KEY]);saved.set(LIBRARY_MODE_KEY,'bad');expect(readLibraryMode()).toBe('show');
  vi.stubGlobal('localStorage',{getItem:()=>{throw Error('blocked');},setItem:()=>{throw Error('blocked');}});expect(readLibraryMode()).toBe('show');expect(()=>saveLibraryMode('people')).not.toThrow();
 });
});
