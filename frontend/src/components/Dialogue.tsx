import {useCallback,useEffect,useRef,useState} from 'react'
import {playSpeech,type Line,type Speaker} from '../services/speech'
import {readMix} from '../services/sound'

type Status='loading'|'speaking'|'silent'|'unavailable'
type Caption=Line&{status:Status,index:number,mouth?:()=>number}
export function useDialogue(){
 const [caption,set]=useState<Caption>()
 const [muted,mute]=useState(()=>readMix().muted)
 const mutedRef=useRef(muted)
 const [queued,queue]=useState('')
 const active=useRef<{speaker:Speaker,controller:AbortController}|undefined>(undefined)
 const next=useRef('')
 const stop=useCallback(()=>{
   active.current?.controller.abort()
   active.current=undefined
   next.current='';queue('')
   set(c=>c&&{...c,status:'silent',index:-1,mouth:undefined})
 },[])
 useEffect(()=>{
   window.speechSynthesis?.getVoices()
   const change=(e:Event)=>{
     const value=(e as CustomEvent<boolean>).detail
     mutedRef.current=value
     if(value)stop()
     mute(value)
   }
   const hide=()=>{if(document.hidden)stop()}
   window.addEventListener('unseen-mute',change)
   document.addEventListener('visibilitychange',hide)
   window.addEventListener('pagehide',stop)
   return ()=>{
     window.removeEventListener('unseen-mute',change)
     document.removeEventListener('visibilitychange',hide)
     window.removeEventListener('pagehide',stop)
     active.current?.controller.abort()
   }
 },[stop])
 function say(speaker:Speaker,text:string){
   if(!text)return
   if(speaker==='Alex'&&active.current?.speaker==='You'){
     next.current=text;queue(text);return
   }
   stop()
   if(mutedRef.current||document.hidden||document.querySelector('dialog[open]')){
     set({speaker,text,status:'silent',index:-1});return
   }
   const controller=new AbortController()
   active.current={controller,speaker}
   const {signal}=controller
   set({speaker,text,status:'loading',index:-1})
   function finish(status:Status){
     if(signal.aborted)return
     active.current=undefined
     if(next.current)say('Alex',next.current)
     else set({speaker,text,status,index:-1})
   }
   void playSpeech({speaker,text},{signal,
     start:mouth=>{if(!signal.aborted)set({speaker,text,status:'speaking',index:-1,mouth})},
     word:index=>{if(!signal.aborted)set(c=>c&&{...c,index})}
   }).then(()=>finish('silent'),()=>finish('unavailable'))
 }
 function skip(){
   const text=next.current
   stop()
   if(text)say('Alex',text)
 }
 return {caption,muted,queued,say,skip,stop,
   speaker:caption?.status==='speaking'?caption.speaker:undefined,mouth:caption?.mouth}
}
export type Dialogue=ReturnType<typeof useDialogue>

export function SpeechBubble({voice,alex}:{voice:Dialogue,alex:string}){
 const {caption,muted,queued}=voice
 const current=caption&&(caption.speaker==='Alex'?caption.text===alex:
    !!queued||!alex)
 const {speaker,text,status,index}:Caption=current?caption:{speaker:'Alex',text:alex,status:'silent',index:-1}
 const playing=status==='loading'||status==='speaking'
 const mark=useRef<HTMLElement>(null)
 const paragraph=useRef<HTMLParagraphElement>(null)
 useEffect(()=>{
   const p=paragraph.current,w=mark.current
   if(!p)return
   if(!w){p.scrollTop=0;return}
   if(w.offsetTop<p.scrollTop||w.offsetTop+w.offsetHeight>p.scrollTop+p.clientHeight)
     p.scrollTop=w.offsetTop-p.clientHeight/2
 },[index,text])
 if(!text)return null
 const end=index<0?0:index+(text.slice(index).match(/^\S+/)?.[0].length??0)
 return <aside className={'speech '+speaker} data-pin={speaker} data-status={status}>
   <div>
    <strong>{speaker}</strong>
    <span>{muted?'Muted':status==='loading'?'Preparing voice':status==='speaking'?'Speaking':status==='unavailable'?'Voice unavailable':''}</span>
    {!muted&&<button onClick={playing?voice.skip:()=>voice.say(speaker,text)} aria-label={playing?'Skip speech':'Replay speech'}>
     {playing?'Skip':'↻ Replay'}</button>}
   </div>
   <p ref={paragraph} aria-label={text}>{index<0?text:<>{text.slice(0,index)}<mark ref={mark}>{text.slice(index,end)}</mark>{text.slice(end)}</>}</p>
   {queued&&<p className="queued"><b>Alex</b> {queued}</p>}
 </aside>
}
