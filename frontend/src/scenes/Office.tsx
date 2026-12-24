import {useEffect,useRef,useState} from 'react'
export function Office({frustration,thinking}:{frustration:number;thinking:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null)
 const state=useRef({frustration,thinking})
 const [ready,setReady]=useState(false)
 const [failed,setFailed]=useState(false)
 useEffect(()=>{state.current={frustration,thinking}},[frustration,thinking])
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
