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
  if(!report.assessments?.length || !report.summary?.trim()) return false
  const learners=new Set(s.messages.filter(line=>line.speaker==='LEARNER').map(line=>line.id))
  return report.assessments.every(({score,evidenceMessageIds:ids})=>
    Array.isArray(ids) && ids.every(id=>learners.has(id)) &&
    (score===null || (Number.isInteger(score) && score>=1 && score<=5 && ids.length>0)))
}
