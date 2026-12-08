import {normalizeName} from './core';
import type {Catalog,KnowledgeItem} from './types';
import type {CultureRelation} from './culture-feature-types';
export type LibraryMode='show'|'people'|'works';
export interface LibraryName{text:string;kind:'person'|'work'|'term';aliases:string[]}
export interface LibraryRow{item:KnowledgeItem;left:LibraryName[];right:LibraryName[]}
const titles=(text:string)=>[...text.matchAll(/[『「]([^』」]+)[』」]/g)].map(match=>match[1]);
const nameOf=(item:KnowledgeItem):LibraryName=>({text:item.canonicalName,kind:item.kind==='person'?'person':item.kind==='concept'?'term':'work',aliases:item.aliases});
/** Read only explicit authored relations and author/work cards; descriptions never create authorship. */
export function buildLibraryRows(catalog:Catalog,relations:readonly CultureRelation[]):LibraryRow[]{
 const active=catalog.items.filter(item=>!item.deleted),byId=new Map(active.map(item=>[item.id,item]));
 const byName=new Map<string,KnowledgeItem[]>(),deletedNames=new Set<string>();
 for(const item of catalog.items)for(const name of [item.canonicalName,...item.aliases]){
  const key=normalizeName(name);if(item.deleted){deletedNames.add(key);continue;}
  const found=byName.get(key)??[];if(!found.some(x=>x.id===item.id))found.push(item);byName.set(key,found);
 }
 const works=new Map<string,LibraryName[]>(),people=new Map<string,LibraryName[]>();
 const add=(map:Map<string,LibraryName[]>,id:string,name:LibraryName)=>{
  const list=map.get(id)??[];if(!list.some(x=>normalizeName(x.text)===normalizeName(name.text)))list.push(name);map.set(id,list);
 };
 const resolve=(text:string,kind:'person'|'work'):LibraryName|null=>{
  const found=(byName.get(normalizeName(text))??[]).filter(item=>kind==='person'?item.kind==='person':['work','building'].includes(item.kind));
  if(found.length===1)return nameOf(found[0]);
  if(!found.length&&deletedNames.has(normalizeName(text)))return null;
  return {text,kind,aliases:titles(text)};
 };
 for(const relation of relations){
  const from=byId.get(relation.fromId),to=byId.get(relation.toId);
  if(relation.type!=='authored'||from?.kind!=='person'||to?.kind!=='work')continue;
  add(works,from.id,nameOf(to));add(people,to.id,nameOf(from));
 }
 for(const card of catalog.cards){
  const owner=byId.get(card.knowledgeId);if(card.deleted||!owner)continue;
  if(owner.kind==='person'&&card.type==='person-work'){
   const name=resolve(card.answer,'work');if(name&&normalizeName(name.text)!==normalizeName(owner.canonicalName))add(works,owner.id,name);
  }
  if(card.type!=='work-author')continue;
  const quoted=[...new Set(titles(card.question))];
  if(owner.kind==='person'&&[owner.canonicalName,...owner.aliases].some(name=>normalizeName(name)===normalizeName(card.answer))&&quoted.length===1){
   const name=resolve(quoted[0],'work');if(name)add(works,owner.id,name);
  }else if(['work','building'].includes(owner.kind)&&(!quoted.length||quoted.length===1&&[owner.canonicalName,...owner.aliases].some(name=>normalizeName(name)===normalizeName(quoted[0])))){
   const name=resolve(card.answer,'person');if(name)add(people,owner.id,name);
  }
 }
 return active.map(item=>{
  if(item.kind==='person')return {item,left:[nameOf(item)],right:works.get(item.id)??[]};
  const authors=people.get(item.id)??[];
  return authors.length?{item,left:authors,right:[nameOf(item)]}:{item,left:[nameOf(item)],right:[]};
 });
}
export function libraryNameHidden(name:LibraryName,mode:LibraryMode):boolean{
 return mode==='people'&&name.kind==='person'||mode==='works'&&name.kind==='work';
}
/** Mask registered names/aliases and quoted titles before truncation, so the brief does not reveal answers. */
export function libraryBriefMasker(rows:readonly LibraryRow[],mode:LibraryMode):(text:string)=>string{
 const hidden=new Set<string>();
 for(const row of rows)for(const name of [nameOf(row.item),...row.left,...row.right])if(libraryNameHidden(name,mode))for(const value of [name.text,...name.aliases])if(value.trim())hidden.add(value.normalize('NFKC'));
 const escape=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const pattern=hidden.size?new RegExp([...hidden].sort((a,b)=>b.length-a.length).map(escape).join('|'),'giu'):null;
 return text=>{
  let masked=text||'補足説明はまだ登録されていません。';
  if(mode!=='show'){
   masked=masked.normalize('NFKC');if(pattern)masked=masked.replace(pattern,mode==='people'?'［人名］':'［作品名］');
   if(mode==='works')masked=masked.replace(/[『「][^』」]+[』」]/g,'『［作品名］』');
  }
  const chars=Array.from(masked);return chars.length>90?chars.slice(0,90).join('')+'…':masked;
 };
}
export const LIBRARY_MODE_KEY='cultural-history-library-visibility-v1';
export function readLibraryMode():LibraryMode{try{const mode=localStorage.getItem(LIBRARY_MODE_KEY);return mode==='people'||mode==='works'?mode:'show';}catch{return 'show';}}
export function saveLibraryMode(mode:LibraryMode){try{localStorage.setItem(LIBRARY_MODE_KEY,mode);}catch{/* Display still works with storage blocked. */}}
