import { comparableYear } from './year-chronology';
import type { YearCatalog, YearQuestion } from './years';

/** Only existing, active, exact dates are options. Equivalent date spellings count once. */
export function yearChoicePool(catalog: YearCatalog): Map<number,string> {
  const dates=new Map<number,string>();
  for(const item of catalog.items){
    const year=comparableYear(item.year);
    if(!item.deleted&&year!==null&&!dates.has(year))dates.set(year,item.year);
  }
  return dates;
}
export function canChooseYear(question:YearQuestion,pool:Map<number,string>):boolean {
  const year=comparableYear(question.answer);
  return question.direction==='event-year'&&year!==null&&pool.has(year)&&pool.size>=4;
}
export function yearChoices(question:YearQuestion,pool:Map<number,string>,random:()=>number=Math.random):string[]{
  if(!canChooseYear(question,pool))return [];
  const answer=comparableYear(question.answer)!;
  const nearby=[...pool.keys()].filter(year=>year!==answer).sort((a,b)=>Math.abs(a-answer)-Math.abs(b-answer)||a-b);
  const choices=[question.answer,...nearby.slice(0,3).map(year=>pool.get(year)!)];
  for(let i=choices.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[choices[i],choices[j]]=[choices[j],choices[i]];}
  return choices;
}
/** Session results are independent of lifetime errors, and never mutate saved reviews. */
export function wrongYearQuestions(queue:YearQuestion[],results:ReadonlyMap<string,boolean>):YearQuestion[]{
  const seen=new Set<string>();
  return queue.filter(q=>{
    if(results.get(q.id)!==false||seen.has(q.id))return false;
    seen.add(q.id);return true;
  });
}
