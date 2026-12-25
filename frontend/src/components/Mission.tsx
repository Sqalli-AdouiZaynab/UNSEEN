import type {ReactNode} from 'react'
import type {Ending,Mission,Session} from '../types/game'

export const episode='The Breaking Point'
export const label='Episode 01 / Workplace conflict'
export const synopsis='You got the credit. Alex lost a weekend. Now you have to face him.'
export const objective='Rebuild trust with Alex and agree on a way forward before the conflict escalates.'
export const outcome:Record<Ending,string>={RESOLVED:'Resolved',ESCALATED:'Escalated',UNRESOLVED:'Unresolved'}

export type Play={text:'Play'|'Resume'|'Replay';go:()=>void;disabled:boolean}
export function PlayButton({play,children}:{play:Play;children?:ReactNode}){
 return <button className="primary" disabled={play.disabled} onClick={play.go}><span aria-hidden>▶</span>{children??play.text}</button>
}
export function Art(){
 return <img className="art" src="/office.jpg" width={1280} height={732} alt="The open-plan office where The Breaking Point takes place"/>
}
export function progress(sessions:Session[]){
 const open=sessions.find(s=>s.status!=='FINISHED')
 if(open)return 'In progress, turn '+open.turnCount+' of '+open.maxTurns
 const last=sessions.find(s=>s.ending)
 return last?.ending?'Last result: '+outcome[last.ending]:'Not played yet'
}
export function Skills({mission}:{mission:Mission}){
 return <ul className="chips" aria-label="Skills in play">{mission.skills.map(k=><li className="chip" key={k.rubricId}>{k.skillName}</li>)}</ul>
}

export function MissionDetails({mission,sessions,play,report,notice}:{mission:Mission;sessions:Session[];play:Play;report?:()=>void;notice:ReactNode}){
 return <main className="page mission">
  <Art/>
  <div className="columns">
   <div className="stack">
    <small>{label}</small>
    <h1>{episode}</h1>
    <p className="lead">{synopsis}</p>
    <h2>Your objective</h2>
    <p>{objective}</p>
    <h2>The situation</h2>
    <p>{mission.context}</p>
    <h2>Skills in play</h2>
    <Skills mission={mission}/>
   </div>
   <aside className="panel stack">
    <div className="who"><img className="portrait" src="/characters/alex.png" width={72} height={72} alt=""/>
     <div><strong>{mission.characterName}</strong><p>Your colleague in this mission</p></div></div>
    <dl><div><dt>Status</dt><dd>{progress(sessions)}</dd></div><div><dt>Length</dt><dd>Up to {mission.maxTurns} turns</dd></div></dl>
    <PlayButton play={play}/>
    {report&&<button className="quiet" onClick={report}>View last report</button>}
    {notice}
   </aside>
  </div>
 </main>
}
