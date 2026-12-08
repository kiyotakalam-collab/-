import {describe,it,expect} from 'vitest';
import {canChooseYear,yearChoicePool,yearChoices,wrongYearQuestions} from '../src/year-practice';
import {questionId,selectYearQuestions,type YearCatalog} from '../src/years';
import {comparableYear} from '../src/year-chronology';
const catalog:YearCatalog={schemaVersion:1,version:1,updatedAt:'2026-12-08T00:00:00.000Z',items:['紀元前490','前490年','紀元前480','紀元前478','紀元前449','1300頃','1900'].map((year,i)=>({id:'sample-'+i,year,event:'架空の出来事'+i,region:'テスト地域',era:'テスト時代',level:2,explanation:'',sources:[],version:1,deleted:i===6}))};
const questions=selectYearQuestions(catalog,[],{direction:'event-year',mode:'all',level:'all',region:'all',era:'all'});
describe('year multiple choice and session retest',()=>{
 it('creates four distinct existing years, canonicalizes aliases, keeps BCE and excludes deleted/approximate dates',()=>{
  const pool=yearChoicePool(catalog),q=questions[0];expect(pool.size).toBe(4);
  const options=yearChoices(q,pool,()=>0);expect(options).toHaveLength(4);expect(options).toContain(q.answer);
  expect(new Set(options.map(comparableYear)).size).toBe(4);
  expect(options.every(x=>catalog.items.some(item=>!item.deleted&&item.year===x))).toBe(true);
  expect(options).not.toContain('1900');expect(options).not.toContain('1300頃');
 });
 it('returns no choices for ranges, estimates, reverse questions, or fewer than four distinct dates',()=>{
  const pool=yearChoicePool(catalog);expect(canChooseYear(questions[5],pool)).toBe(false);
  expect(yearChoices({...questions[0],answer:'1400〜1500'},pool)).toEqual([]);
  expect(yearChoices({...questions[0],direction:'year-event'},pool)).toEqual([]);
  expect(yearChoices(questions[0],new Map([...pool].slice(0,3)))).toEqual([]);
 });
 it('picks the closest existing dates and shuffles without replacing the answer',()=>{
  const pool=new Map([[1,'1'],[100,'100'],[101,'101'],[102,'102'],[103,'103'],[500,'500']]);
  const q={...questions[0],answer:'101'};
  expect(new Set(yearChoices(q,pool,()=>.5))).toEqual(new Set(['100','101','102','103']));
 });
 it('retests only unique wrong answers from this session, excluding correct and unanswered items',()=>{
  const [a,b,c]=questions,results=new Map([[a.id,false],[b.id,true]]);
  expect(wrongYearQuestions([a,b,c,a],results)).toEqual([a]);
  expect(questionId(a.item.id,'event-year')).toBe(a.id);
  results.set(a.id,true);expect(wrongYearQuestions(questions,results)).toEqual([]);
 });
});
