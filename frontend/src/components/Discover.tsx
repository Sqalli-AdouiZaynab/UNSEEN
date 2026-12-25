import type {ReactNode} from 'react'
import type {Mission,Session} from '../types/game'
import {Logo} from './Brand'
import {Art,episode,label,PlayButton,progress,Skills,type Play} from './Mission'

export function Discover({mission,sessions,play,details,notice}:{mission:Mission;sessions:Session[];play:Play;details:()=>void;notice:ReactNode}){
 return <main className="page discover">
  <section className="hero">
   <Art/>
   <div className="stack">
    <Logo/>
    <small>{label}</small>
    <h1>The Breaking<br/>Point<span>.</span></h1>
    <p className="lead">You got the credit. Alex lost a weekend.<br/>Now you have to face him.</p>
    <Skills mission={mission}/>
    <div className="row"><PlayButton play={play}>{play.text==='Play'?'Launch episode':play.text}</PlayButton>
     <button className="quiet" onClick={details}>Details</button>
     <span className="hint">{mission.maxTurns} turns max</span></div>
    {notice}
   </div>
  </section>
  <section>
   <h2>Missions</h2>
   <div className="tiles">
    <button className="tile" onClick={details}><Art/><strong>{episode}</strong><span>{progress(sessions)}</span></button>
    <div className="tile empty"><p>One mission is available in this version.</p></div>
   </div>
  </section>
 </main>
}
