import {useEffect,useRef,useState,type ReactNode} from 'react'
import {cue,readMix,setMix} from '../services/sound'

export function Modal({title,close,children,label='UNSEEN'}:{title:string;close:()=>void;children:ReactNode;label?:string}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
   const el=ref.current!
   el.showModal()
   return ()=>el.close()
 },[])
 return <dialog aria-label={title} ref={ref} onCancel={e=>{e.preventDefault();close()}}>
  <button className="dismiss" aria-label="Close" onClick={close}>×</button>
  <small>{label}</small><h2>{title}</h2>{children}
 </dialog>
}
export function Mixer(){
 const [mix,update]=useState(readMix)
 const [open,toggle]=useState(false)
 function save(p:typeof mix){setMix(p);update(p)}
 const mute=()=>{save({...mix,muted:!mix.muted});if(mix.muted)cue('click')}
 return <div className="mixer">
   <button aria-label={mix.muted?'Unmute':'Mute'} title={mix.muted?'Unmute':'Mute'} onClick={mute}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
     <path d="M3 9h4l5-4v14l-5-4H3Z"/><path d={mix.muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14'}/>
    </svg>
   </button>
   <button onClick={()=>toggle(true)} aria-label="Audio settings" title="Audio settings">⌄</button>
   {open&&<Modal title="Sound" close={()=>toggle(false)} label="Audio settings">
    {(['room','fx'] as const).map(key=><label className="volume" key={key}>{key==='room'?'Office ambience':'Effects'} · {mix[key]}%
     <input type="range" value={mix[key]} onChange={e=>save({...mix,[key]:Number(e.target.value)})}/>
    </label>)}
    <button onClick={mute}>{mix.muted?'Unmute':'Mute'}</button>
   </Modal>}
 </div>
}
