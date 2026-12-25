import type {Session,Line,Report} from '../types/game.ts'
export function evidence(lines:Line[],ids:string[]){
  return lines.filter(line=>line.speaker==='LEARNER' && ids.includes(line.id))
}
export function validTurn(s:Session,text:string){
  return s.status==='IN_PROGRESS' && text.trim().length>0 && text.length<=1000
}
export function revealEvent(before:Session,after:Session){
  return !before.surpriseEvent && !!after.surpriseEvent
}

// Reject a stale report or a broken reference instead of displaying ungrounded scores.
export function matchesSession(s:Session,report:Report){
  if(s.status!=='FINISHED' || report.sessionId!==s.id || report.ending!==s.ending) return false
  if(!Array.isArray(report.assessments)||!report.assessments.length||!report.summary?.trim())return false
  if(new Set(report.assessments.map(a=>a.rubricId)).size!==report.assessments.length)return false
  const learners=new Set(s.messages.filter(line=>line.speaker==='LEARNER').map(line=>line.id))
  return report.assessments.every(({rubricId,score,feedback,evidenceMessageIds:ids})=>
    !!rubricId?.trim() && !!feedback?.trim() && Array.isArray(ids) &&
    new Set(ids).size===ids.length && ids.every(id=>learners.has(id)) &&
    (score===null ? ids.length===0 : Number.isInteger(score) && score>=1 && score<=5 && ids.length>0))
}

export function act(s:Session,eventOpen:boolean){
  if(!s.surpriseEvent)return 'Act I · Confrontation'
  return eventOpen?'Act II · Complication':'Act III · Resolution'
}

export type Status=[label:string,kind:'good'|'mid'|'low'|'none']
export function skillStatus(a?:{score:number|null}):Status{
  if(!a)return ['Not yet assessed','none']
  if(a.score===null)return ['Insufficient evidence','none']
  return a.score>=4?['Evidence found','good']:a.score===3?['Developing','mid']:['To improve','low']
}
