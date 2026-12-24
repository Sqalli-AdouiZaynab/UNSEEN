import {useEffect,useRef,type ReactNode} from 'react'
import type {Session} from '../types/game'
import {validTurn} from '../services/game'
import {Office} from './Office'
function Meter({name,value,before}:{name:string,value:number,before?:number}){
 const delta=value-(before??value)
 return <div className="meter" aria-live="polite">{name} <b>{delta!==0&&<span>{delta>0?'+':''}{delta} </span>}{value}/5</b><div>{[1,2,3,4,5].map(i=><i key={i} className={i<=value?'lit':''}/>)}</div></div>
}
export function Stage({s,previous,draft,change,submit,busy,notice,event,dismiss,check}:{
 s:Session;previous?:Session;draft:string;change:(v:string)=>void;submit:()=>void;busy:boolean;notice:ReactNode;event:boolean;dismiss:()=>void;check? :()=>void
}){
 const log=useRef<HTMLDialogElement>(null)
 const field=useRef<HTMLTextAreaElement>(null)
 const panel=useRef<HTMLElement>(null)
 useEffect(()=>{
   if(!busy&&!event&&!check&&matchMedia('(pointer:fine)').matches)field.current?.focus({preventScroll:true})
 },[busy,event,check])
 useEffect(()=>{
   if(s.turnCount>0)panel.current?.scrollIntoView({block:'nearest'})
 },[s.turnCount])
 return <main className="stage">
 <Office frustration={s.frustration} thinking={busy}/>
 <div className="hud"><Meter name="Trust" value={s.trust} before={previous?.trust}/><Meter name="Frustration" value={s.frustration} before={previous?.frustration}/><strong>Turn {s.turnCount}/{s.maxTurns}</strong><button onClick={()=>log.current?.showModal()}>Transcript</button></div>
 <dialog ref={log}><button onClick={()=>log.current?.close()}>Close ×</button><h2>Conversation</h2>
 {s.messages.map(m=><p key={m.id}><b>{m.speaker==='LEARNER'?'You':s.characterName}</b><br/>{m.content}</p>)}</dialog>
 <section ref={panel} className="conversation">
 {s.surpriseEvent&&<details className="event" open={event} onToggle={e=>{if(!e.currentTarget.open)dismiss()}}><summary>New development</summary><p>{s.surpriseEvent}</p></details>}
 <small>{s.characterName}</small><p aria-live="polite" key={s.turnCount}>{s.messages.at(-1)?.content}</p>
 {notice}
 {check?<button onClick={check} disabled={busy}>Check latest turn</button>:<form onSubmit={e=>{e.preventDefault();submit()}}>
 <textarea ref={field} rows={2} aria-label="Your response" placeholder="What do you say?" maxLength={1000} value={draft} readOnly={busy} onChange={e=>change(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();submit()}}}/>
 <button className="primary" disabled={busy||!validTurn(s,draft)}>Send ↑</button></form>}
 <footer>Enter to send · Shift + Enter for a new line <span>{draft.length}/1000</span></footer>
 </section></main>
}
