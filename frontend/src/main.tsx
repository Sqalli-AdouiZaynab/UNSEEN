import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {api,ApiError} from './services/api'
import {matchesSession,revealEvent,validTurn} from './services/game'
import type {Mission,Session,Report} from './types/game'
import {Debrief} from './components/Debrief'
import {Stage} from './scenes/Stage'
import './style.css'

function App(){
 const [mission,setMission]=useState<Mission>()
 const [session,setSession]=useState<Session>()
 const [previous,setPrevious]=useState<Session>()
 const [report,setReport]=useState<Report>()
 const [passport,setPassport]=useState(false)
 const [busy,setBusy]=useState('')
 const [error,setError]=useState('')
 const [draft,setDraft]=useState('')
 const [event,setEvent]=useState(false)
 const [check,setCheck]=useState(false)
 const lock=useRef(false)
 const finished=session?.status==='FINISHED'
 async function run(label:string,job:()=>Promise<void>){
   if(lock.current)return
   lock.current=true;setBusy(label);setError('')
   try{await job()}catch(e){
    setError(e instanceof ApiError ?
      e.status===404?'Session unavailable. Return to Discover to start again.':
      e.status===503?'AI unavailable. Check Ollama and retry. Your last confirmed turn is safe.':
      e.status===400?'Check your message and try again. Use 1 to 1,000 characters.':
      e.status===409?'Session state changed. Check the latest turn before continuing.':e.message
      :'Connection interrupted. Check the local server and try again.')
   }finally{setBusy('');lock.current=false}
 }
 async function evaluate(s:Session){
   const result=await api.report(s.id)
   if(!matchesSession(s,result))throw new ApiError(0,'Could not verify this report against your conversation. Retry the debrief.')
   setReport(result)
 }
 function load(){
  const id=location.hash==='#briefing'?'':location.hash.slice(1)
  void run(id?'Restoring mission':'Loading mission',async()=>{
    if(id){
      const s=await api.read(id);setSession(s);setEvent(!!s.surpriseEvent)
      if(s.status==='FINISHED')await evaluate(s)
    }else{
      const [m]=await api.missions()
      if(!m)throw new ApiError(0,'No mission available.')
      setMission(m)
      if(location.hash==='#briefing')requestAnimationFrame(()=>document.getElementById('briefing')?.scrollIntoView())
    }
  })
 }
 useEffect(()=>{load()},[])
 function start(){
   window.scrollTo(0,0)
   void run('Entering the office',async()=>{
     const s=await api.start()
     history.replaceState(null,'','#'+s.id)
     setSession(s);setPrevious(undefined);setReport(undefined);setPassport(false);setEvent(false);setDraft('');setCheck(false)
     window.scrollTo(0,0)
   })
 }
 function accept(s:Session,next:Session){
   if(next.id!==s.id || next.turnCount<s.turnCount)throw new Error('Unexpected session snapshot')
   setEvent(revealEvent(s,next))
   if(next.turnCount>s.turnCount){setPrevious(s);setDraft('')}
   if(next.status==='FINISHED')window.scrollTo(0,0)
   setSession(next);setCheck(false)
 }
 function submit(s:Session){
   if(!validTurn(s,draft)||check)return
   void run('Alex is thinking',async()=>{
     try{accept(s,await api.send(s.id,draft.trim()))}
     catch(e){
       if(!(e instanceof ApiError)||![400,503].includes(e.status))setCheck(true)
       throw e
     }
   })
 }
 const home=()=>{if(!busy&&(!session||finished||confirm('Leave this conversation? You will need the session link to return.'))){location.replace(location.pathname)}}
 const notice=<div aria-live="polite">{busy&&<div className="wait">{busy}…</div>}{error&&<div role="alert">{error}</div>}</div>
 return <>
 <header><button className="brand" onClick={home} disabled={!!busy}><i/>UNSEEN</button>
 <span className="nav">{!session?'Discover':!finished?'In mission':passport?'Skills passport':'Debrief'}</span>
 {session||location.hash?<button className="link" disabled={!!busy} onClick={home}>Exit to Discover ↗</button>:<small>PLAY THE REAL WORLD.</small>}</header>
 {!session?<main className="discover">
 <section className="hero"><div>
 <small>FEATURED MISSION &nbsp; / &nbsp; 01</small>
 <h1>Workplace<br/>Conflict<span>.</span></h1>
 {mission&&<><p>{mission.title}</p><div className="meta">{mission.characterName} &nbsp; • &nbsp; Up to {mission.maxTurns} turns</div></>}
 {notice}
 <div className="actions">{mission?<><button className="primary" disabled={!!busy} onClick={start}>▶ &nbsp; Start mission</button><a href="#briefing" onClick={e=>{e.preventDefault();document.getElementById('briefing')?.scrollIntoView()}}>Briefing ↓</a></>:error&&<button onClick={load}>Retry connection</button>}</div>
 </div></section>
 {mission&&<section id="briefing"><article><small>MISSION BRIEFING</small><p>{mission.context}</p>
 <button className="primary enter" disabled={!!busy} onClick={start}>Talk to Alex →</button></article>
 <article><small>SKILLS IN PLAY</small><div className="tags">{mission.skills.map(k=><span key={k.rubricId}>{k.skillName}</span>)}</div></article></section>}
 </main>:!finished?<Stage s={session} previous={previous} draft={draft} change={setDraft} submit={()=>submit(session)} busy={!!busy} notice={notice} event={event} dismiss={()=>setEvent(false)} check={check?()=>void run('Checking turn',async()=>accept(session,await api.read(session.id))):undefined}/>
 :report?<Debrief s={session} report={report} passport={passport} toggle={()=>{setPassport(!passport);window.scrollTo(0,0)}} start={start} busy={!!busy} notice={notice}/>:
 <main className="end"><small>MISSION COMPLETE • {session.turnCount} TURNS</small><h1>{session.ending}</h1>
 <small>Trust {session.trust}/5 · Frustration {session.frustration}/5</small>
 <p>{session.messages.at(-1)?.content}</p>{notice}<button disabled={!!busy} className="primary" onClick={()=>void run('Reviewing your decisions',()=>evaluate(session))}>{error?'Retry debrief':'See my debrief'} →</button></main>}
 </>
}
createRoot(document.getElementById('root')!).render(<App/>)
