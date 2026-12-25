import {useEffect,useRef,useState,type ReactNode} from 'react'
import type {Session} from '../types/game'
import {act,validTurn} from '../services/game'
import {ambience,cue} from '../services/sound'
import {Modal} from '../components/Controls'
import {offers,reaction,deskDraft,type Shot} from '../services/story'
import {objective} from '../components/Discover'
import {Office} from './Office'
import {SpeechBubble,type Dialogue} from '../components/Dialogue'

function Meter({name,value,before}:{name:string,value:number,before?:number}){
 const delta=value-(before??value)
 return <div className="meter" aria-live="polite">{name} <b>{delta!==0&&<em key={value}>{delta>0?'+':''}{delta} </em>}{value}/5</b>
   <div className="track"><i style={{width:value*20+'%'}}/></div></div>
}
function Thinking({listening}:{listening:boolean}){
 const [seconds,set]=useState(0)
 useEffect(()=>{const t=setInterval(()=>set(s=>s+1),1000);return ()=>clearInterval(t)},[])
 return <div role="status" className="thinking"><i/> {listening?'Alex is listening.':'Alex is considering your words…'} <span aria-hidden>{seconds}s</span>
  {!listening&&seconds>=12&&<span>Still waiting for the local model.</span>}</div>
}
export function Stage({s,voice,opening,previous,draft,change,submit,busy,notice,event,dismiss,check,leave}:{
 opening:boolean;voice:Dialogue
 s:Session;previous?:Session;draft:string;change:(v:string)=>void;submit:(text?:string)=>void;busy:boolean;notice:ReactNode;event:boolean;dismiss:()=>void;check? :()=>void;leave:()=>void
}){
 const field=useRef<HTMLTextAreaElement>(null)
 const [menu,open]=useState<'pause'|'transcript'|null>(null)
 const [intro,showIntro]=useState(opening&&s.turnCount===0&&!draft)
 const [selected,pointAt]=useState('')
 const [desk,inspect]=useState(false)
 const [editing,edit]=useState(!!draft)
 const [custom,remember]=useState(draft)
 const [intent,choose]=useState('')
 const submitted=useRef(false)
 const [retry,setRetry]=useState(false)
 useEffect(()=>{
   if(busy&&!check)submitted.current=true
   if(!busy&&submitted.current){
     submitted.current=false
     if(draft&&!check){edit(true);setRetry(true)}
   }
 },[busy,check,draft])
 const alex=s.messages.at(-1)?.content??''
 function approach(){showIntro(false);voice.say('Alex',alex)}
 useEffect(()=>{if(menu)voice.stop()},[menu,voice.stop])
 const development=s.surpriseEvent?.replace('Alex and the learner','you and Alex')
 const shot:Shot=event?'message':busy?'listen':desk?'desk':intro?'opening':editing?'compose':'reply'
 const response=reaction(s,previous)
 const title=act(s,event)
 const left=s.maxTurns-s.turnCount
 const choices=offers(s)
 function compose(intent:string,line:string){
   if(busy||menu||check||event)return
   choose(intent);change(line);inspect(false);edit(true)
 }
 function back(){
   setRetry(false)
   if(!intent)remember(draft)
   change('');edit(false);choose('')
 }
 useEffect(()=>{
   if(!selected)return
   const t=setTimeout(()=>pointAt(''),2100)
   return ()=>clearTimeout(t)
 },[selected])
 useEffect(()=>{ambience(!menu);return ()=>ambience(false)},[menu])
 useEffect(()=>{
   if(!busy&&editing&&!menu&&!event)field.current?.focus({preventScroll:true})
 },[busy,editing,menu,event])
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
    if(document.querySelector('dialog[open]')||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.key==='Escape'){
     e.preventDefault()
     if(event)dismiss()
     else if(intro)open('pause')
     else if(desk)inspect(false)
     else if(editing&&!busy&&!check)back()
     else open('pause')
    }else if(!busy&&!check&&!editing&&!menu&&!event&&!intro&&!desk&&['1','2','3'].includes(e.key)){
      e.preventDefault();compose(...choices[Number(e.key)-1])
    }
   }
   window.addEventListener('keydown',key)
   return ()=>window.removeEventListener('keydown',key)
 })
 useEffect(()=>{
   if(s.turnCount>0){edit(false);setRetry(false);remember('');choose('');inspect(false)}
 },[s.turnCount])
 const decision=!intro&&!event&&!desk&&!busy&&!check
 return <main className={'stage sequence '+shot} data-reaction={response}>
  <Office speaker={voice.speaker} mouth={voice.mouth} shot={shot} reaction={response} frustration={s.frustration} paused={!!menu} turn={s.turnCount} trust={s.trust} selected={selected}/>
  {!intro&&!desk&&<SpeechBubble voice={voice} alex={busy&&!check?'':alex}/>}
  <div className="hud">
   <div className="chapter"><small key={title}>{title}</small>
    <span>{s.turnCount}/{s.maxTurns} turns · {left} left</span></div>
   <Meter name="Trust" value={s.trust} before={previous?.trust}/>
   <Meter name="Frustration" value={s.frustration} before={previous?.frustration}/>
   <button onClick={()=>open('transcript')}>Transcript</button>
   <button onClick={()=>open('pause')} title="Pause (Esc)" aria-label="Pause">Ⅱ</button>
  </div>
  {intro?<>
   <button className="pin alexPin" data-pin="Alex" onClick={approach}>Talk to Alex <span>→</span></button>
   {['Mina','Sam','Lina'].map((name,i)=><button key={name} data-pin={name} className={'pin neighbor n'+i} aria-label={'Wave to '+name} onClick={()=>pointAt(name)}>{selected===name?name+' 👋':['♥','♪','☺'][i]}</button>)}
   <section className="arrival">
    <small>Casablanca · Monday afternoon</small>
    <h2>Two days late.</h2>
    <p>Alex spent the weekend finishing your proposal. You got all the credit.</p>
    <button onClick={approach}>Approach Alex →</button>
   </section>
  </>:event?<section className="dispatch" role="region" aria-label="Incoming message">
    <small>Act II · Incoming message</small><h2>From the manager</h2>
    <p aria-live="assertive">{development}</p>
    <button className="primary" onClick={dismiss}>Face Alex →</button>
  </section>:desk?<section className="dispatch paper">
    <small>Client proposal · Handoff</small><h2>Two days late</h2>
    <p>Alex finished the proposal over the weekend. The manager credited you alone.</p>
    <button className="primary" onClick={()=>compose('Refer to the proposal',deskDraft(s))}>Refer to the proposal →</button>
    <button onClick={()=>inspect(false)}>Back</button>
  </section>:<>
   <div className="aim">{development?'Agree on who will handle the revision.':'Rebuild trust with Alex.'}</div>
   <section className="conversation">
    {busy&&!check?<Thinking listening={voice.speaker==='You'}/>:notice}
    {check&&<button onClick={check} disabled={busy}>Check latest turn</button>}
    {decision&&(!editing?<div className="paths">
     <small>{left===1?'Final thought':'Thought mode'} · Tap to say it</small>
     {choices.map(([name,line],i)=><div className="thought" key={name}>
       <button className="say" onClick={()=>submit(line)}><b>{name}</b>{line}</button>
       <button className="revise" aria-label={'Edit '+name} title={'Edit ('+(i+1)+')'} onClick={()=>compose(name,line)}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4"/></svg>
       </button>
     </div>)}
     <div className="alternatives">
      <button onClick={()=>compose('',custom)}>{custom?'Resume draft':'Your own words'}</button>
      <button onClick={()=>{voice.stop();inspect(true)}}>Inspect proposal</button>
     </div>
    </div>:<div className="delivery">
     <small>{intent||'Your own words'} · Edit or say it</small>
     <form onSubmit={e=>{e.preventDefault();if(!busy&&!menu)submit()}}>
      <textarea ref={field} rows={3} aria-label="Your response" placeholder="What do you say?" maxLength={1000} value={draft} onChange={e=>change(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(!menu&&!e.repeat)submit()}}}/>
      <div><button type="button" onClick={back}>← Choices</button><button className="primary" disabled={!validTurn(s,draft)}>{retry?'Retry message':'Say it'} &rarr;</button></div>
     </form>
    </div>)}
   </section>
  </>}
  {menu&&<Modal label="Episode 01" title={menu==='pause'?'Paused':'Transcript'} close={()=>open(null)}>
    {menu==='pause'?<>
     <div className="objective"><small>Objective</small>{objective}</div>
     <p>Turn {s.turnCount} of {s.maxTurns}. The mission can end from turn five.{busy?' Your submitted turn is still processing.':''}</p>
     <div className="actions"><button className="primary" onClick={()=>open(null)}>Resume</button>
     <button disabled={busy} onClick={leave}>Exit to library</button></div>
    </>:<>
     {development&&<div className="objective"><small>New development</small>{development}</div>}
     {s.messages.map(m=><p key={m.id}><b>{m.speaker==='LEARNER'?'You':s.characterName}</b><br/>{m.content}</p>)}
    </>}
  </Modal>}
 </main>
}
