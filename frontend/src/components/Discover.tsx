import type {Mission,Session} from '../types/game'
import type {ReactNode} from 'react'

export const objective='Rebuild trust with Alex and agree on a way forward before the conflict escalates.'
export const episode='The Breaking Point'
export function Discover({mission,library,s,enter,retry,notice,busy}:{
 mission?:Mission;library:boolean;s?:Session;enter:()=>void;retry:()=>void;notice:ReactNode;busy:boolean
}){
 const finished=s?.status==='FINISHED'
 function brief(){
   enter()
   void import('../scenes/renderOffice.js').catch(()=>{})
 }
 return <main className="discover">
   {library&&<h2>My Library</h2>}
   <section className="cover">
    <div className="coverCopy">
     <small><i className="slash"/> Episode 01 &nbsp; / &nbsp; Workplace conflict</small>
     <h1>The Breaking<br/>Point<span>.</span></h1>
     <p>You got the credit. Alex lost a weekend.<br/>Now you have to face him.</p>
     <div className="actions">
      {s?<button className="primary" onClick={enter}>{finished?'View ending':'Resume mission'} →</button>
        :mission?<button className="primary" onClick={brief} disabled={busy}>▶ &nbsp; Launch episode</button>
        :!busy&&<button onClick={retry}>Retry connection</button>}
      {mission&&<span className="hint">{s?s.turnCount+' / '+s.maxTurns+' turns':mission.maxTurns+' turns max'} &nbsp; · &nbsp; {mission.skills.length} skills</span>}
     </div>
     {notice}
    </div>
    <div className="location">CASABLANCA &nbsp; / &nbsp; MONDAY AFTERNOON</div>
   </section>
   {mission&&<section className="missionInfo">
     <article><small>{library?'Episode progress':'Your objective'}</small>
      <p>{library?(s?finished?'Complete · '+s.ending:'In progress · '+s.turnCount+' turns played':'Ready to play'):objective}</p>
     </article>
     <article><small>Skills in play</small><div className="tags">{mission.skills.map(k=><span key={k.rubricId}>{k.skillName}</span>)}</div></article>
   </section>}
 </main>
}
