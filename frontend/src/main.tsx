import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {api,ApiError} from './services/api'
import {matchesSession,revealEvent,validTurn} from './services/game'
import type {Mission,Session,Report} from './types/game'
import {Debrief} from './components/Debrief'
import {Office} from './scenes/Office'
import {reaction} from './services/story'
import {Stage} from './scenes/Stage'
import {Discover,episode} from './components/Discover'
import {Mixer,Modal} from './components/Controls'
import {cue,unlock} from './services/sound'
import {warmVoice} from './services/speech'
import './style.css'
import './cinema.css'
import './direction.css'
import './speech.css'
import {useDialogue,SpeechBubble} from './components/Dialogue'

const endings={
 RESOLVED:['Conflict resolved','You and Alex found a way forward.'],
 ESCALATED:['Conflict escalated','The conversation broke down.'],
 UNRESOLVED:['Still unresolved','Time ran out before you reached an agreement.']
}
function Evaluating(){
 const [seconds,setSeconds]=useState(0)
 useEffect(()=>{
   const started=Date.now()
   const timer=setInterval(()=>setSeconds(Math.floor((Date.now()-started)/1000)),1000)
   return ()=>clearInterval(timer)
 },[])
 return <div className="wait">Checking your words against the skill criteria. This can take a few minutes. <span aria-hidden>{seconds}s</span></div>
}

function App(){
 const voice=useDialogue()
 const [mission,setMission]=useState<Mission>()
 const [session,setSession]=useState<Session>()
 const [previous,setPrevious]=useState<Session>()
 const [report,setReport]=useState<Report>()
 const [evaluating,setEvaluating]=useState(false)
 const [reportError,setReportError]=useState('')
 const pending=useRef<string | null>(null)
 const [passport,setPassport]=useState(false)
 const [busy,setBusy]=useState('')
 const [error,setError]=useState('')
 const [draft,setDraft]=useState('')
 const [event,setEvent]=useState(false)
 const [opening,setOpening]=useState(false)
 const [check,setCheck]=useState(false)
 const [page,go]=useState<'discover'|'library'|'play'|'review'>(location.hash.length>1&&location.hash!=='#briefing'?'play':'discover')
 const [profile,showProfile]=useState(false)
 const lock=useRef(false)
 const finished=session?.status==='FINISHED'
 async function run(label:string,job:()=>Promise<void>){
   if(lock.current)return
   lock.current=true;setBusy(label);setError('')
   try{await job()}catch(e){
    if(e instanceof ApiError&&e.status===404&&location.hash){
      history.replaceState(null,'',location.pathname)
      setSession(undefined);setPrevious(undefined);setDraft('');setCheck(false);setReport(undefined);go('discover')
    }
    setError(e instanceof ApiError ?
      e.status===404?'Session unavailable. Start a new mission or retry the connection.':
      e.status===503?'No verified response was available. Your last confirmed turn is safe. Please retry.':
      e.status===422?'Please address Alex about the proposal. Edit your message and try again. No turn was recorded.':
      e.status===400?'Check your message and try again. Use 1 to 1,000 characters.':
      e.status===409?'Session state changed. Check the latest turn before continuing.':'Request failed. Check the connection and retry.'
      :'Connection interrupted. Check the local server and try again.')
   }finally{setBusy('');lock.current=false}
 }
 async function evaluate(s:Session){
   if(pending.current===s.id)return
   pending.current=s.id
   setEvaluating(true);setReportError('')
   try{
     const result=await api.report(s.id)
     if(pending.current!==s.id)return
     if(!matchesSession(s,result))throw new Error('Unverified evidence')
     setReport(result)
   }catch{
     if(pending.current===s.id)setReportError('The debrief could not be verified. Your completed mission is safe. Retry the debrief.')
   }finally{
     if(pending.current===s.id){pending.current=null;setEvaluating(false)}
   }
 }
 useEffect(()=>{
   if(session?.status==='FINISHED')void evaluate(session)
 },[session])
 function load(){
  const id=location.hash==='#briefing'?'':location.hash.slice(1)
  void run(id?'Restoring mission':'Loading mission',async()=>{
    if(id){
      const s=await api.read(id);setSession(s);setEvent(!!s.surpriseEvent)
      if(s.status==='FINISHED')go('review')
    }else{
      const [m]=await api.missions()
      if(!m)throw new ApiError(0,'No mission available.')
      setMission(m)
    }
  })
 }
 useEffect(()=>{load()},[])
 function start(){
   voice.stop()
   if(!voice.muted)warmVoice()
   window.scrollTo(0,0)
   void run('Entering the office',async()=>{
     const s=await api.start()
     pending.current=null;setEvaluating(false);setReportError('')
     history.replaceState(null,'','#'+s.id);go('play');setOpening(true)
     setSession(s);setPrevious(undefined);setReport(undefined);setPassport(false);setEvent(false);setDraft('');setCheck(false)
     window.scrollTo(0,0)
   })
 }
 function accept(s:Session,next:Session){
   if(next.id!==s.id || next.turnCount<s.turnCount)throw new Error('Unexpected session snapshot')
   setEvent(revealEvent(s,next))
   if(next.turnCount>s.turnCount){
     setPrevious(s);setDraft('')
     const line=next.messages.at(-1)
     if(line?.speaker==='CHARACTER')voice.say('Alex',line.content)
   }
   if(next.status==='FINISHED'){
     window.scrollTo(0,0)
   }else if(revealEvent(s,next))cue('event')
   setSession(next);setCheck(false)
 }
 function submit(s:Session,text=draft){
   if(lock.current||!validTurn(s,text)||check)return
   setDraft(text)
   cue('send')
   void run('Alex is thinking',async()=>{
     try{
       const request=api.send(s.id,text.trim())
       voice.say('You',text.trim())
       accept(s,await request)
     }
     catch(e){
       voice.stop()
       if(!(e instanceof ApiError)||![400,422,503].includes(e.status))setCheck(true)
       throw e
     }
   })
 }
 function navigate(to:'discover'|'library'|'play'){
   if(lock.current)return
   voice.stop();setError('');showProfile(false);go(to);setOpening(false)
   history.replaceState(null,'',to==='play'&&session?'#'+session.id:location.pathname)
   if(to!=='play'&&!mission)load()
   window.scrollTo(0,0)
 }
 function review(asPassport:boolean){
   if(!session||!finished||lock.current)return
   voice.stop();showProfile(false);setPassport(asPassport);go('review');setError('')
   history.replaceState(null,'','#'+session.id)
   window.scrollTo(0,0)
   if(reportError)void evaluate(session)
 }
 const playing=!!session&&!finished&&page==='play'
 const notice=<div aria-live="polite">{busy&&<div className="wait">{busy}…</div>}{error&&<div role="alert">{error}</div>}</div>
 const end=session?.ending?endings[session.ending]:null
 const passportLink=<button disabled={!!busy} onClick={()=>review(true)}>Skills Passport</button>
 return <div className={playing?'inGame':'platform'}
   onPointerDownCapture={unlock} onKeyDownCapture={unlock}
   >
  <header>
   <button className="brand" disabled={!!busy||playing} onClick={()=>navigate('discover')}><i/>UNSEEN</button>
   {playing?<span className="gameTitle">01 &nbsp; / &nbsp; {episode}</span>:<>
    <nav><button disabled={!!busy} aria-current={page==='discover'?'page':undefined} onClick={()=>navigate('discover')}>Discover</button>
    <button disabled={!!busy} aria-current={page==='library'?'page':undefined} onClick={()=>navigate('library')}>My Library</button>
    {finished&&passportLink}</nav>
    <span className="slogan">PLAY THE REAL WORLD.</span>
   </>}
   <Mixer/>
   {!playing&&<button className="avatar" onClick={()=>showProfile(true)} aria-label="Player profile">DP</button>}
  </header>
  {profile&&<Modal title="Demo Player" label="Local profile" close={()=>showProfile(false)}>
    <p>This visit is local to this tab. No account is connected. Keep your session link private. Restarting Spring clears the session.</p>
    <div className="objective"><small>Episode 01 · {episode}</small>
     {session?finished?session.ending:'Turn '+session.turnCount+' / '+session.maxTurns:'Ready to play'}</div>
    <div className="actions"><button disabled={!!busy} onClick={()=>navigate('library')}>My Library</button>
    {finished?passportLink:<span>Skills Passport unlocks at the ending.</span>}</div>
  </Modal>}
  {page==='discover'||page==='library'?<Discover mission={mission} library={page==='library'} s={session} enter={session?()=>navigate('play'):start} retry={load} notice={notice} busy={!!busy}/>:
  !session?<main className="report">{notice}{error&&<button onClick={load}>Retry connection</button>}</main>:
  playing?<Stage s={session} voice={voice} opening={opening} previous={previous} draft={draft} change={setDraft} submit={text=>submit(session,text)} busy={!!busy} notice={notice} event={event} dismiss={()=>setEvent(false)} check={check?()=>void run('Checking turn',async()=>accept(session,await api.read(session.id))):undefined} leave={()=>navigate('library')}/>:
  page==='review'&&report?<Debrief s={session} report={report} passport={passport} toggle={()=>review(!passport)} start={start} busy={!!busy} notice={notice}/>:
  end&&<main className="end finale" key={session.id}>
   <SpeechBubble voice={voice} alex={session.messages.at(-1)?.content??''}/>
   <Office speaker={voice.speaker} mouth={voice.mouth} shot="ending" reaction={reaction(session,previous)} frustration={session.frustration} paused={false} turn={session.turnCount} trust={session.trust}/>
   <section>
   <small>Episode 01 complete &nbsp; / &nbsp; {session.turnCount} of {session.maxTurns} turns</small>
   <h1>{end[0]}</h1>
   <small>Trust {session.trust}/5 · Frustration {session.frustration}/5</small>
   <p>{end[1]}</p>
   {notice}
   {evaluating&&<Evaluating/>}
   {reportError&&<div role="alert">{reportError}</div>}
   <div className="actions">
    <button disabled={!!busy||page==='review'&&evaluating&&!passport} className="primary" onClick={()=>review(false)}>{reportError?'Retry debrief':page==='review'&&evaluating&&!passport?'Opening when ready':'View debrief'} →</button>
    {passportLink}
    <button disabled={!!busy} onClick={start}>Replay mission</button>
    <button disabled={!!busy} onClick={()=>navigate('library')}>Return to Library</button>
   </div>
   </section>
  </main>}
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
