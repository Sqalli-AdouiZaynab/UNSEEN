import type {Mission,Session,Report} from '../types/game.ts'
export class ApiError extends Error {
  status:number
  constructor(status:number,message:string){super(message);this.status=status}
}
async function request<T>(path:string,method='GET',content?:string):Promise<T>{
  const response=await fetch('/api/'+path,{method,cache:'no-store',
    headers:content===undefined?{}:{'Content-Type':'application/json'},
    body:content===undefined?undefined:JSON.stringify({content}),
    signal:AbortSignal.timeout(path.endsWith('/report') ? 330000 : content === undefined ? 15000 : 150000)})
  if(!response.ok){
    const problem=await response.json().catch(()=>null)
    throw new ApiError(response.status,problem?.detail || 'Cannot reach the mission server. Check the Spring Boot launcher and retry.')
  }
  return response.json()
}
const sessionPath=(id:string)=>'sessions/'+encodeURIComponent(id)
export const api={
  missions:()=>request<Mission[]>('missions'),
  start:()=>request<Session>('sessions','POST'),
  read:(id:string)=>request<Session>(sessionPath(id)),
  send:(id:string,text:string)=>request<Session>(sessionPath(id)+'/messages','POST',text),
  report:(id:string)=>request<Report>(sessionPath(id)+'/report')
}
