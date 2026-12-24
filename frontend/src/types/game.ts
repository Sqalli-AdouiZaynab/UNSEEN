export type Skill = {rubricId:string; skillName:string}
export type Mission = {id:string; title:string; context:string; characterName:string; maxTurns:number; skills:Skill[]}
export type Line = {id:string; sequenceNumber:number; speaker:'CHARACTER'|'LEARNER'; content:string}
export type Ending = 'RESOLVED'|'ESCALATED'|'UNRESOLVED'
export type Session = {
  id:string; missionId:string; missionTitle:string; missionContext:string; characterName:string
  status:'CREATED'|'IN_PROGRESS'|'FINISHED'; ending:Ending|null; turnCount:number; maxTurns:number
  trust:number; frustration:number; surpriseEvent:string|null; messages:Line[]
}
export type Report = {sessionId:string; ending:Ending; summary:string; assessments:(Skill & {
  score:number|null; feedback:string; evidenceMessageIds:string[]
})[]}
