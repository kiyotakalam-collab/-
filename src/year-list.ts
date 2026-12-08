import {comparableYear} from './year-chronology';
import type {YearItem} from './years';
export type YearListOrder='oldest'|'newest';
/** Never infer an exact date for an estimate or range. Keep those in a separate final group. */
export function sortYearList(items:readonly YearItem[],order:YearListOrder):YearItem[]{
  const indexed=items.filter(item=>!item.deleted).map(item=>({item,year:comparableYear(item.year)}));
  indexed.sort((a,b)=>a.year===null?(b.year===null?0:1):b.year===null?-1:(a.year-b.year)*(order==='oldest'?1:-1));
  return indexed.map(row=>row.item);
}
export function yearListGroup(raw:string):string{
  const year=comparableYear(raw);
  return year===null?'概数・期間':`${year<0?'紀元前':''}${Math.floor((Math.abs(year)-1)/100)+1}世紀`;
}
export function yearListDate(raw:string):{prefix:string;value:string;suffix:string}{
  const year=comparableYear(raw);
  return year===null?{prefix:'',value:raw,suffix:''}:{prefix:year<0?'紀元前':'',value:String(Math.abs(year)),suffix:'年'};
}
export const YEAR_LIST_VISIBILITY_KEY='world-history-year-list-hide-years';
export function readYearListHidden():boolean{
  try{return localStorage.getItem(YEAR_LIST_VISIBILITY_KEY)==='true';}catch{return false;}
}
export function saveYearListHidden(hidden:boolean):void{
  try{localStorage.setItem(YEAR_LIST_VISIBILITY_KEY,String(hidden));}catch{/* The in-memory switch still works when storage is unavailable. */}
}
