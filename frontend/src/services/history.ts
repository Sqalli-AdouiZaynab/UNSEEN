import type {Session} from '../types/game.ts'

// Session ids are kept for this browser tab only. The backend stays the source of every result.
const KEY='unseen-sessions'
export function readHistory():string[]{
 try{
   const ids:unknown=JSON.parse(sessionStorage.getItem(KEY)??'[]')
   return Array.isArray(ids)?ids.filter(id=>typeof id==='string'):[]
 }catch{return []}
}
export function saveHistory(list:Session[]){
 try{sessionStorage.setItem(KEY,JSON.stringify(list.map(s=>s.id)))}catch{/* History is optional when storage is blocked. */}
}
export function upsert(list:Session[],s:Session){
 return list.some(x=>x.id===s.id)?list.map(x=>x.id===s.id?s:x):[s,...list]
}
