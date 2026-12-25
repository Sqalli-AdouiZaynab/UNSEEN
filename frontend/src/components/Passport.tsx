import type {ReactNode} from 'react'
import type {Mission,Report,Session} from '../types/game'
import {evidence,skillStatus} from '../services/game'
import {Logo} from './Brand'
import {episode,outcome,PlayButton,type Play} from './Mission'

export function Chip({of}:{of:ReturnType<typeof skillStatus>}){
 return <span className={'chip '+of[1]}>{of[0]}</span>
}
export function SkillList({mission,report}:{mission:Mission;report?:Report}){
 return <ul className="skillList">{mission.skills.map(k=>{
  const a=report?.assessments.find(a=>a.rubricId===k.rubricId)
  return <li key={k.rubricId}><strong>{k.skillName}</strong><Chip of={skillStatus(a)}/>
   <div className="score" aria-hidden><i style={{width:(a?.score??0)*20+'%'}}/></div><span>{a?.score?a.score+' / 5':'No score'}</span></li>
 })}</ul>
}
export function Passport({mission,s,report,play,status}:{mission:Mission;s?:Session;report?:Report;play:Play;status:ReactNode}){
 const scored=report?.assessments.filter(a=>a.score!==null)??[]
 const missing=report?.assessments.filter(a=>a.score===null)??[]
 return <main className="page passport">
  <div className="printOnly"><Logo/><p>Player: Demo Player<br/>Mission: {episode}, with {mission.characterName}<br/>{s&&'Turns used: '+s.turnCount+' of '+s.maxTurns}</p></div>
  <div className="row between">
   <div><h1>Soft Skills Passport</h1><p>A practice record, not a certification.</p></div>
   {report&&<button className="primary" onClick={()=>window.print()}>Export report</button>}
  </div>
  {s?.ending&&<p className="source">Based on {episode}. Outcome: {outcome[s.ending]} after {s.turnCount} turns.</p>}
  {report&&s?<>
   <p className="lead">{report.summary}</p>
   {scored.map(a=><article className="panel skill" key={a.rubricId}>
    <div className="row"><h2>{a.skillName}</h2><Chip of={skillStatus(a)}/><b>{a.score} / 5</b></div>
    <div className="steps">
     <div><small>1. You said</small>{evidence(s.messages,a.evidenceMessageIds).map(q=><blockquote key={q.id}>“{q.content}”</blockquote>)}</div>
     <div><small>2. Try next</small><p>{a.feedback}</p></div>
    </div>
   </article>)}
   {missing.length>0&&<section><h2>Insufficient evidence</h2>
    <p>Your messages did not show enough to assess these skills. This is not a low score.</p>
    <ul className="chips">{missing.map(a=><li className="chip none" key={a.rubricId}>{a.skillName}</li>)}</ul></section>}
   <p className="hint">How to read this: feedback comes from one simulated conversation, with AI assistance. It has not been scientifically validated. Review your quotes before sharing.</p>
  </>:<>
   {status}
   <section className="panel"><h2>Skills in {episode}</h2><SkillList mission={mission}/></section>
   {!s&&<section className="blank"><h2>No assessment yet</h2><p>Finish a mission to see which skills your own words demonstrate.</p><PlayButton play={play}/></section>}
  </>}
 </main>
}
