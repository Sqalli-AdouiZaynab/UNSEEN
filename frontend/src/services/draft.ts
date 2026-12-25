export type Draft={title:string;category:string;story:string;objective:string;name:string;mood:string;personality:string;skills:string[];behaviour:string;turns:string;event:string}
export const blank:Draft={title:'',category:'Workplace conflict',story:'',objective:'',name:'',mood:'Calm',personality:'',skills:[],behaviour:'',turns:'8',event:''}

// The Admin demo keeps one draft in this browser tab. Nothing is sent to the server.
const KEY='unseen-admin-draft'
export function readDraft():Draft|null{
 try{
   const saved:unknown=JSON.parse(sessionStorage.getItem(KEY)??'null')
   if(!saved||typeof saved!=='object')return null
   const d={...blank,...saved}
   const valid=(Object.keys(blank) as (keyof Draft)[]).every(k=>k==='skills'?Array.isArray(d.skills)&&d.skills.every(s=>typeof s==='string'):typeof d[k]==='string')
   return valid?d:null
 }catch{return null}
}
export function saveDraft(d:Draft|null){
 try{
   if(d)sessionStorage.setItem(KEY,JSON.stringify(d))
   else sessionStorage.removeItem(KEY)
   return true
 }catch{return false}
}
export function missing(d:Draft){
 const required:[string,string][]=[['Game title',d.title],['What happened',d.story],['Player objective',d.objective],['Character name',d.name],['Personality',d.personality],['Observable behaviour',d.behaviour]]
 const list=required.filter(([,value])=>!value.trim()).map(([label])=>label)
 if(!d.skills.length)list.push('At least one skill')
 const turns=Number(d.turns)
 if(!Number.isInteger(turns)||turns<1||turns>20)list.push('Turn limit from 1 to 20')
 return list
}
