import type {ReactNode} from 'react'
import type {Mission,Report,Session} from '../types/game'
import {Art,episode,PlayButton,progress,synopsis,type Play} from './Mission'
import {SessionRow} from './Library'
import {SkillList} from './Passport'

export function Hub({mission,sessions,report,play,open,library,passport,status}:{
 mission:Mission;sessions:Session[];report?:Report;play:Play;open:(s:Session)=>void;library:()=>void;passport:()=>void;status:ReactNode
}){
 const done=sessions.filter(s=>s.status==='FINISHED')
 const assessed=report?.assessments.filter(a=>a.score!==null).length??0
 const stats=[[done.length,'Sessions completed'],[sessions.reduce((n,s)=>n+s.turnCount,0),'Turns played'],[assessed+' / '+mission.skills.length,'Skills assessed']]
 return <main className="page hub">
  <aside className="panel identity">
   <img className="portrait" src="/characters/player.png" width={220} height={220} alt="Your character, in a yellow hoodie"/>
   <h1>Demo Player</h1>
   <p>Local demo profile</p>
   <nav aria-label="Player sections"><button className="quiet" onClick={passport}>Skills Passport</button><button className="quiet" onClick={library}>My Library</button></nav>
   <p className="hint">No account is connected. Your activity stays in this tab and clears when the local server restarts.</p>
  </aside>
  <div className="stack">
   <section className="panel next"><Art/>
    <div className="stack"><small>{play.text==='Resume'?'Continue your mission':play.text==='Replay'?'Play it differently':'Your first mission'}</small>
     <h2>{episode}</h2><p>{play.text==='Play'?synopsis:progress(sessions)}</p><div className="row"><PlayButton play={play}/></div></div>
   </section>
   <dl className="stats">{stats.map(([value,name])=><div className="panel" key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
   <section className="panel"><div className="row between"><h2>Soft Skills Passport</h2><button className="link" onClick={passport}>Open passport</button></div>
    {status}<SkillList mission={mission} report={report}/></section>
   <section className="panel"><div className="row between"><h2>Mission activity</h2>{sessions.length>0&&<button className="link" onClick={library}>View all</button>}</div>
    {sessions.length?<ul className="sessions">{sessions.slice(0,3).map((s,i)=><SessionRow key={s.id} s={s} n={sessions.length-i} open={open}/>)}</ul>
     :<p>Your sessions will appear here once you start playing.</p>}</section>
  </div>
 </main>
}
