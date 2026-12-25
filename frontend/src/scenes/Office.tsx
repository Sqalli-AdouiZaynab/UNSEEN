import {useEffect,useRef,useState} from 'react'
import type {Reaction,Shot} from '../services/story'
export function Office(props:{frustration:number;shot:Shot;reaction:Reaction;paused:boolean;turn:number;trust:number;selected?:string;speaker?:'Alex'|'You';mouth?:()=>number}){
 const canvas=useRef<HTMLCanvasElement>(null)
 const state=useRef(props)
 const [ready,setReady]=useState(false)
 const [failed,setFailed]=useState(false)
 useEffect(()=>{state.current=props},[props])
 useEffect(()=>{
  let alive=true,dispose:(()=>void)|undefined
  const fail=()=>{if(alive){setFailed(true);setReady(false)}}
  const el=canvas.current!
  el.addEventListener('webglcontextlost',fail)
  import('./renderOffice.js').then(({mount})=>{
    if(!alive)return
    dispose=mount(el,()=>state.current)
    setReady(true)
  }).catch(err=>{console.error('3D scene unavailable',err);fail()})
  return ()=>{alive=false;el.removeEventListener('webglcontextlost',fail);dispose?.()}
 },[])
 return <><canvas ref={canvas} className={'office '+(ready?'ready':'')} aria-hidden="true"/>{failed&&<span className="fallback">2D mode · WebGL unavailable</span>}</>
}
