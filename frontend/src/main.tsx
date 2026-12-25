import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {api,ApiError} from './services/api'
import {matchesSession,revealEvent,validTurn} from './services/game'
import type {Mission,Session,Report} from './types/game'
import {Debrief} from './components/Debrief'
import {Office} from './scenes/Office'
import {reaction} from './services/story'
import {Stage} from './scenes/Stage'
import {Discover} from './components/Discover'
import {Library} from './components/Library'
import {Hub} from './components/Hub'
import {Passport} from './components/Passport'
import {episode,MissionDetails,type Play} from './components/Mission'
import {Mixer} from './components/Controls'
import {Account,Footer} from './components/Account'
import {Admin,isAdmin} from './components/Admin'
import {readHistory,saveHistory,upsert} from './services/history'
import {cue,unlock} from './services/sound'
import {warmVoice} from './services/speech'
import './style.css'
import './cinema.css'
import './direction.css'
import './speech.css'
import './brand.css'
import './platform.css'
import './admin.css'
import {Icon} from './components/Brand'
import {useDialogue,SpeechBubble} from './components/Dialogue'

const endings={
 RESOLVED:['Conflict resolved','You and Alex found a way forward.'],
 ESCALATED:['Conflict escalated','The conversation broke down.'],
 UNRESOLVED:['Still unresolved','Time ran out before you reached an agreement.']
}
const tabs={discover:'Discover',library:'My Library',passport:'Skills Passport',hub:'Player Hub'}
type Tab=keyof typeof tabs
type Page=Tab|'mission'|'play'|'review'
const inTab:Partial<Record<Page,Tab>>={mission:'discover',review:'library'}
// Platform pages use their name as the hash. Anything else is a session id.
function readHash():{page:Page;id?:string}{
 const hash=location.hash.slice(1)
 if(!hash||hash==='briefing')return {page:'discover'}
 if(hash==='mission'||hash in tabs)return {page:hash as Page}
 return {page:'play',id:hash}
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

function App({admin}:{admin:()=>void}){
 const voice=useDialogue()
 const [mission,setMission]=useState<Mission>()
 const [session,setSession]=useState<Session>()
 const [previous,setPrevious]=useState<Session>()
 const [sessions,setSessions]=useState<Session[]>([])
 const [reports,setReports]=useState<Record<string,Report>>({})
 const [evaluating,setEvaluating]=useState(false)
 const [reportError,setReportError]=useState('')
 const pending=useRef<string | null>(null)
 const [busy,setBusy]=useState('')
 const [error,setError]=useState('')
 const [draft,setDraft]=useState('')
 const [event,setEvent]=useState(false)
 const [opening,setOpening]=useState(false)
 const [check,setCheck]=useState(false)
 const [page,go]=useState<Page>(()=>readHash().page)
 const here=useRef(location.hash)
 const lock=useRef(false)
 const finished=session?.status==='FINISHED'
 const report=session&&reports[session.id]
 // The Passport and Hub show the open result, or the latest one while another mission is running.
 const record=finished?session:sessions.find(s=>s.status==='FINISHED')
 function visit(to:Page,id?:string){
   const hash=id?'#'+id:to==='discover'?'':'#'+to
   if(hash!==here.current)history.pushState(null,'',hash||location.pathname)
   here.current=hash;go(to);window.scrollTo(0,0)
 }
 function select(s:Session){
   if(s.id===session?.id)return
   setSession(s);setPrevious(undefined);setDraft('');setCheck(false);setEvent(false)
 }
 async function run(label:string,job:()=>Promise<void>){
   if(lock.current)return
   lock.current=true;setBusy(label);setError('')
   try{await job()}catch(e){
    const {id}=readHash()
    if(e instanceof ApiError&&e.status===404&&id){
      history.replaceState(null,'',location.pathname);here.current=''
      const rest=sessions.filter(s=>s.id!==id)
      setSessions(rest);saveHistory(rest)
      setSession(undefined);setPrevious(undefined);setDraft('');setCheck(false);go('discover')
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
     if(!matchesSession(s,result))throw new Error('Unverified evidence')
     setReports(all=>({...all,[s.id]:result}))
   }catch{
     if(pending.current===s.id)setReportError('The debrief could not be verified. Your completed mission is safe. Retry the debrief.')
   }finally{
     if(pending.current===s.id){pending.current=null;setEvaluating(false)}
   }
 }
 useEffect(()=>{
   if(record&&!reports[record.id])void evaluate(record)
 },[record?.id])
 function load(){
  const {id}=readHash()
  void run(id?'Restoring mission':'Loading mission',async()=>{
    const [m]=await api.missions()
    if(!m)throw new ApiError(0,'No mission available.')
    setMission(m)
    const known=readHistory()
    const ids=id&&!known.includes(id)?[id,...known]:known
    // Sessions live in the server's memory. Drop the ones it no longer knows.
    const found=(await Promise.all(ids.map(x=>api.read(x).catch(e=>{
      if(e instanceof ApiError&&e.status===404)return null
      throw e
    })))).filter(s=>s!==null)
    setSessions(found);saveHistory(found)
    const current=id?found.find(s=>s.id===id):found[0]
    if(id&&!current)throw new ApiError(404,'Session unavailable.')
    if(current){
      setSession(current);setEvent(!!current.surpriseEvent&&current.status!=='FINISHED')
      if(id&&current.status==='FINISHED')go('review')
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
     const list=upsert(sessions,s)
     setSessions(list);saveHistory(list)
     visit('play',s.id);setOpening(true)
     setSession(s);setPrevious(undefined);setEvent(false);setDraft('');setCheck(false)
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
   setSession(next);setSessions(list=>upsert(list,next));setCheck(false)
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
 function navigate(to:Page){
   if(lock.current)return
   voice.stop();setError('');setOpening(false);visit(to)
   if(!mission)load()
 }
 function resume(s:Session){
   if(lock.current)return
   voice.stop();setError('');setOpening(false);select(s);visit('play',s.id)
 }
 function review(s:Session){
   if(lock.current)return
   voice.stop();setError('');select(s);visit('review',s.id)
   if(reportError||!reports[s.id])void evaluate(s)
 }
 function openAdmin(){
   if(lock.current)return
   voice.stop();history.pushState(null,'','#admin');window.scrollTo(0,0);admin()
 }
 const openSession=(s:Session)=>s.status==='FINISHED'?review(s):resume(s)
 // Browser Back and Forward. A turn in progress keeps its page.
 const back=useRef(()=>{})
 back.current=()=>{
   if(lock.current){history.pushState(null,'',here.current||location.pathname);return}
   voice.stop()
   if(isAdmin()){admin();return}
   setError('');setOpening(false)
   here.current=location.hash
   const {page:to,id}=readHash()
   const s=id&&sessions.find(s=>s.id===id)
   if(s)select(s)
   go(s&&s.status==='FINISHED'?'review':to)
   if(id&&!s||!mission)load()
 }
 useEffect(()=>{
   const onBack=()=>back.current()
   window.addEventListener('popstate',onBack)
   return ()=>window.removeEventListener('popstate',onBack)
 },[])
 const active=sessions.find(s=>s.status!=='FINISHED')
 const play:Play=active?{text:'Resume',go:()=>resume(active),disabled:!!busy}:
   {text:sessions.length?'Replay':'Play',go:()=>{start();void import('./scenes/renderOffice.js').catch(()=>{})},disabled:!!busy}
 const playing=!!session&&!finished&&page==='play'
 const notice=<div aria-live="polite">{busy&&<div className="wait">{busy}…</div>}{error&&<div role="alert">{error}</div>}</div>
 const end=session?.ending?endings[session.ending]:null
 const reportStatus=<>{notice}{evaluating&&<Evaluating/>}{reportError&&<div role="alert">{reportError} {record&&<button onClick={()=>void evaluate(record)}>Retry</button>}</div>}</>
 const current=inTab[page]??page
 return <div className={playing?'inGame':'platform'}
   onPointerDownCapture={unlock} onKeyDownCapture={unlock}
   >
  <header>
   <button className="brand" disabled={!!busy||playing} onClick={()=>navigate('discover')} aria-label="UNSEEN home"><Icon/></button>
   {playing?<span className="gameTitle">01 &nbsp; / &nbsp; {episode}</span>:<>
    <nav aria-label="Main">{(Object.keys(tabs) as Tab[]).map(to=><button key={to} disabled={!!busy} aria-current={current===to?'page':undefined} onClick={()=>navigate(to)}>{tabs[to]}</button>)}</nav>
   </>}
   <Mixer/>
   {!playing&&<Account name="Demo Player" status="Local profile" image="/characters/player.png" disabled={!!busy} items={[
    {text:'Player Hub',go:()=>navigate('hub')},{text:'Skills Passport',go:()=>navigate('passport')},{text:'Sign in or create account',go:()=>{voice.stop();location.href='/account.html'}},{text:'Admin (demo preview)',go:openAdmin}]}/>}
  </header>
  {page!=='play'&&page!=='review'&&mission?
   page==='library'?<Library sessions={sessions} play={play} details={()=>navigate('mission')} open={openSession} notice={notice}/>:
   page==='hub'?<Hub mission={mission} sessions={sessions} report={record&&reports[record.id]} play={play} open={openSession} library={()=>navigate('library')} passport={()=>navigate('passport')} status={reportStatus}/>:
   page==='passport'?<Passport mission={mission} s={record} report={record&&reports[record.id]} play={play} status={reportStatus}/>:
   page==='mission'?<MissionDetails mission={mission} sessions={sessions} play={play} report={record&&(()=>review(record))} notice={notice}/>:
   <Discover mission={mission} sessions={sessions} play={play} details={()=>navigate('mission')} notice={notice}/>:
  !session||page!=='play'&&page!=='review'?<main className={'page '+(error?'':'loading')}>{!error&&<Icon/>}{notice}{error&&<button onClick={load}>Retry connection</button>}</main>:
  playing?<Stage s={session} voice={voice} opening={opening} previous={previous} draft={draft} change={setDraft} submit={text=>submit(session,text)} busy={!!busy} notice={notice} event={event} dismiss={()=>setEvent(false)} check={check?()=>void run('Checking turn',async()=>accept(session,await api.read(session.id))):undefined} leave={()=>navigate('library')}/>:
  page==='review'&&report?<Debrief s={session} report={report} passport={()=>navigate('passport')} start={start} busy={!!busy} notice={notice}/>:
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
    <button disabled={!!busy||page==='review'&&evaluating} className="primary" onClick={()=>review(session)}>{reportError?'Retry debrief':page==='review'&&evaluating?'Opening when ready':'View debrief'}</button>
    <button disabled={!!busy} onClick={()=>navigate('passport')}>Skills Passport</button>
    <button disabled={!!busy} onClick={start}>Replay mission</button>
    <button disabled={!!busy} onClick={()=>navigate('library')}>Return to library</button>
   </div>
   </section>
  </main>}
  {page!=='play'&&<Footer/>}
 </div>
}
// Admin replaces the player app, so player sessions and reports are never in memory beside it.
function Root(){
 const [admin,setAdmin]=useState(isAdmin)
 return admin?<Admin exit={()=>setAdmin(false)}/>:<App admin={()=>setAdmin(true)}/>
}
createRoot(document.getElementById('root')!).render(<Root/>)
