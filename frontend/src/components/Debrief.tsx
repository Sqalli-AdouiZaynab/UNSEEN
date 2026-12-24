import type {ReactNode} from 'react'
import type {Session,Report} from '../types/game'
import {evidence} from '../services/game'
export function Debrief({s,report,passport,toggle,start,busy,notice}:{s:Session;report:Report;passport:boolean;toggle:()=>void;start:()=>void;busy:boolean;notice:ReactNode}){
 return <main className={'report '+(passport?'passport':'')}>
 <small>UNSEEN / {passport?'PRACTICE RECORD':'MISSION DEBRIEF'}</small>
 <h1>{passport?'Skills passport':report.ending.toLowerCase()}</h1>
 <h2>{s.missionTitle}</h2><small>{report.ending} &nbsp; / &nbsp; {s.turnCount} TURNS</small>
 <p>{report.summary}</p>
 <div className="actions"><button className="primary" disabled={busy} onClick={toggle}>{passport?'Back to debrief':'View skills passport →'}</button>
 {passport?<button onClick={()=>window.print()}>Print / Save PDF</button>:<button disabled={busy} onClick={start}>Replay mission</button>}</div>{notice}
 <section className="cards">{report.assessments.map(a=>{
 const quotes=evidence(s.messages,a.evidenceMessageIds)
 return <article key={a.rubricId}><small>{a.score===null?'Insufficient evidence':a.score+' / 5'}</small><h2>{a.skillName}</h2>
 {a.score!==null&&<div className="bar"><i style={{width:a.score*20+'%'}}/></div>}<p>{a.feedback}</p>
 {quotes.length>0&&<details open={passport}><summary>Your evidence ({quotes.length})</summary>{quotes.map(q=><blockquote key={q.id}>“{q.content}”</blockquote>)}</details>}</article>
 })}</section>
 <p className="note">AI-assisted practice feedback only. This is not a certification. Review your quoted responses before sharing.</p>
 </main>
}
