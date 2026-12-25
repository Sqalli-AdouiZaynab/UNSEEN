import {useState,type ReactNode} from 'react'
import type {Session} from '../types/game'
import {Icon} from './Brand'
import {Art,episode,outcome,PlayButton,progress,type Play} from './Mission'

const filters=['All','In progress','Completed'] as const
export function SessionRow({s,n,open}:{s:Session;n:number;open:(s:Session)=>void}){
 return <li className="session">
  <div><strong>Session {n}</strong><p>{episode}</p></div>
  <span className={'chip '+(s.ending==='RESOLVED'?'good':s.ending==='ESCALATED'?'low':'mid')}>{s.ending?outcome[s.ending]:'In progress'}</span>
  <p>{s.turnCount} of {s.maxTurns} turns, trust {s.trust}/5, frustration {s.frustration}/5</p>
  <button className="quiet" aria-label={(s.ending?'View report for session ':'Resume session ')+n} onClick={()=>open(s)}>{s.ending?'View report':'Resume'}</button>
 </li>
}
export function Library({sessions,play,details,open,notice}:{sessions:Session[];play:Play;details:()=>void;open:(s:Session)=>void;notice:ReactNode}){
 const [filter,choose]=useState<typeof filters[number]>('All')
 const rows=sessions.map((s,i)=>({s,n:sessions.length-i})).filter(({s})=>filter==='All'||(filter==='Completed')===(s.status==='FINISHED'))
 return <main className="page library">
  <h1>My Library</h1>
  {notice}
  <section className="panel owned">
   <Art/>
   <div className="stack"><h2>{episode}</h2><p>{progress(sessions)}</p>
    <div className="row"><PlayButton play={play}/><button className="quiet" onClick={details}>Details</button></div></div>
  </section>
  {sessions.length?<section>
   <div className="row between"><h2>Session history</h2>
    <div className="chips" role="group" aria-label="Filter sessions">{filters.map(f=><button className="chip" key={f} aria-pressed={f===filter} onClick={()=>choose(f)}>{f}</button>)}</div></div>
   {rows.length?<ul className="sessions">{rows.map(({s,n})=><SessionRow key={s.id} s={s} n={n} open={open}/>)}</ul>
    :<p className="blank">No {filter.toLowerCase()} sessions.</p>}
   <p className="hint">History covers this browser tab and clears when the local server restarts.</p>
  </section>:<section className="blank">
   <Icon/><h2>No sessions yet</h2><p>Play {episode} to see your sessions and reports here.</p>
  </section>}
 </main>
}
