import {describe,it,expect,vi,afterEach} from 'vitest';
import {sortYearList,yearListGroup,yearListDate,readYearListHidden,saveYearListHidden,YEAR_LIST_VISIBILITY_KEY} from '../src/year-list';
import type {YearItem} from '../src/years';
const item=(year:string,id=year):YearItem=>({id,year,event:'架空の出来事',region:'架空地域',era:'架空時代',level:2,explanation:'',sources:[],version:1,deleted:false});
afterEach(()=>vi.unstubAllGlobals());
describe('year catalogue presentation',()=>{
 it('sorts BCE and CE numerically in both directions without mutating data or conflating equal dates',()=>{
  const items=[item('1900'),item('紀元前490'),item('紀元前480'),item('1900','second'),{...item('2000'),deleted:true},item('1300頃')];
  const before=JSON.stringify(items);
  expect(sortYearList(items,'oldest').map(x=>x.id)).toEqual(['紀元前490','紀元前480','1900','second','1300頃']);
  expect(sortYearList(items,'newest').map(x=>x.id)).toEqual(['1900','second','紀元前480','紀元前490','1300頃']);
  expect(JSON.stringify(items)).toBe(before);
 });
 it('groups exact years at century boundaries and keeps ranges and estimates separate',()=>{
  expect(yearListGroup('紀元前490')).toBe('紀元前5世紀');expect(yearListGroup('紀元前100')).toBe('紀元前1世紀');
  expect(yearListGroup('1900')).toBe('19世紀');expect(yearListGroup('1901')).toBe('20世紀');
  expect(yearListGroup('1300頃')).toBe('概数・期間');expect(yearListGroup('1400〜1500')).toBe('概数・期間');
 });
 it('keeps approximate dates literal and formats BCE or 年 suffixes without duplication',()=>{
  expect(yearListDate('前490年')).toEqual({prefix:'紀元前',value:'490',suffix:'年'});
  expect(yearListDate('1900年')).toEqual({prefix:'',value:'1900',suffix:'年'});
  expect(yearListDate('14世紀末')).toEqual({prefix:'',value:'14世紀末',suffix:''});
 });
 it('persists only the list display preference and tolerates blocked storage',()=>{
  const saved=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(key:string)=>saved.get(key)??null,setItem:(key:string,value:string)=>saved.set(key,value)});
  expect(readYearListHidden()).toBe(false);saveYearListHidden(true);expect(readYearListHidden()).toBe(true);
  expect([...saved.keys()]).toEqual([YEAR_LIST_VISIBILITY_KEY]);saveYearListHidden(false);expect(readYearListHidden()).toBe(false);
  vi.stubGlobal('localStorage',{getItem:()=>{throw Error('blocked');},setItem:()=>{throw Error('blocked');}});
  expect(readYearListHidden()).toBe(false);expect(()=>saveYearListHidden(true)).not.toThrow();
 });
});
