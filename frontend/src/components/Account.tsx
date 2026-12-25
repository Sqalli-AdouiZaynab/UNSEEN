import {useRef,useState} from 'react'
import {api} from '../services/api'

export type Item={text:string;go:()=>void}
export function Account({name,status,image,items,disabled}:{name:string;status:string;image:string;items:Item[];disabled?:boolean}){
 const [open,setOpen]=useState(false)
 const [server,setServer]=useState('Checking…')
 const button=useRef<HTMLButtonElement>(null)
 function toggle(){
   setOpen(!open)
   if(open)return
   setServer('Checking…')
   api.missions().then(()=>setServer('Connected'),()=>setServer('Not reachable'))
 }
 return <div className="account"
   onKeyDown={e=>{if(e.key==='Escape'&&open){setOpen(false);button.current?.focus()}}}
   onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
  <button ref={button} className="who" disabled={disabled} aria-expanded={open} aria-controls="account-menu" aria-label={'Account menu, '+name} onClick={toggle}>
   <img src={image} width={32} height={32} alt=""/><span><b>{name}</b><i>{status}</i></span></button>
  {open&&<>
   <div className="shade" onClick={()=>setOpen(false)}/>
   <div className="menu" id="account-menu">
    {items.map(item=><button key={item.text} onClick={()=>{setOpen(false);item.go()}}>{item.text}</button>)}
    <strong>Connection</strong>
    <dl aria-live="polite"><div><dt>Mission server</dt><dd>{server}</dd></div><div><dt>Local AI model</dt><dd>Runs when Alex replies</dd></div><div><dt>Sign-in and sync</dt><dd>Not available yet</dd></div></dl>
   </div>
  </>}
 </div>
}
export function Footer(){
 return <footer><span><b>UNSEEN</b>, built for the Sovereign AI Hackathon 2026</span><span>© 2026 Zaynab Sqalli Adoui. All rights reserved.</span></footer>
}
