import type {ReactNode} from 'react'
import type {Session,Report} from '../types/game'
import {evidence,skillStatus} from '../services/game'
import {Logo} from './Brand'
import {episode,outcome} from './Mission'
import {Chip} from './Passport'
export function Debrief({s,report,passport,start,busy,notice}:{s:Session;report:Report;passport:()=>void;start:()=>void;busy:boolean;notice:ReactNode}){
 return <main className="page report">
 <Logo/>
 <small>Mission debrief</small>
 <h1>{outcome[report.ending]}</h1>
 <p>{episode}, {s.turnCount} turns. Trust {s.trust}/5, frustration {s.frustration}/5.</p>
 <p className="lead">{report.summary}</p>
 <div className="row"><button className="primary" disabled={busy} onClick={passport}>View skills passport</button>
 <button className="quiet" disabled={busy} onClick={start}>Replay mission</button></div>{notice}
 <section className="cards">{report.assessments.map(a=>{
 const quotes=evidence(s.messages,a.evidenceMessageIds)
 return <article className="panel" key={a.rubricId}><div className="row between"><h2>{a.skillName}</h2><Chip of={skillStatus(a)}/></div>
 {a.score!==null&&<><div className="score" aria-hidden><i style={{width:a.score*20+'%'}}/></div><b>{a.score} / 5</b></>}<p>{a.feedback}</p>
 {quotes.length>0&&<details><summary>Your evidence ({quotes.length})</summary>{quotes.map(q=><blockquote key={q.id}>“{q.content}”</blockquote>)}</details>}</article>
 })}</section>
 <p className="hint">AI-assisted practice feedback only. This is not a certification. Review your quoted responses before sharing.</p>
 </main>
}
