// Short filtered noise bursts and room tone. The graph starts on a user gesture.
export type Cue = 'send'|'event'|'click'
const defaults={muted:false,room:35,fx:65}
export function readMix(){
  try{
    const p=JSON.parse(localStorage.getItem('unseen.sound')||'null')
    if(typeof p?.muted==='boolean' && [p.fx,p.room].every(v=>Number.isFinite(v)&&v>=0&&v<=100))
      return {muted:!!p.muted,room:Number(p.room),fx:Number(p.fx)}
  }catch{ /* private browser */ }
  return defaults
}
let mix=readMix(),active=false
let ctx:AudioContext, room:GainNode, fx:GainNode, noise:AudioBuffer
function filter(freq:number){
  const source=ctx.createBufferSource(), band=ctx.createBiquadFilter()
  source.buffer=noise
  band.type='bandpass';band.frequency.value=freq
  source.connect(band)
  return {source,band}
}
function levels(){
  if(!ctx)return
  const audible=!mix.muted&&!document.hidden
  const time=ctx.currentTime
  room.gain.cancelScheduledValues(time)
  room.gain.setTargetAtTime(audible&&active?mix.room*.00062:0,time,.06)
  if(!audible||!active)room.gain.setValueAtTime(0,time+.32)
  fx.gain.setTargetAtTime(audible&&active?mix.fx/170:0,ctx.currentTime,.025)
}
export function unlock(){
  if(mix.muted||!window.AudioContext)return
  try{
    if(!ctx){
      ctx=new AudioContext()
      room=ctx.createGain();fx=ctx.createGain()
      room.gain.value=0;room.connect(ctx.destination);fx.connect(ctx.destination)
      noise=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
      const data=noise.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      // One quiet room loop and occasional keyboard taps.
      const {source,band}=filter(145);band.Q.value=.58;band.connect(room)
      source.loop=true;source.start(0,Math.random()*3)
      function taps(){
        if(active&&!mix.muted&&mix.room&&mix.fx&&!document.hidden&&ctx.state==='running'&&performance.now()-lastCue>900){
          lastCue=performance.now()
          burst(850,380,.055,.09,fx)
        }
        window.setTimeout(taps,8500+Math.random()*8500)
      }
      window.setTimeout(taps,5000)
      document.addEventListener('visibilitychange',levels)
      levels()
    }
    if(ctx.state==='suspended')void ctx.resume().catch(()=>{})
  }catch{ /* Sound is optional on unsupported devices. */ }
}
function burst(from:number,to:number,len:number,level:number,bus:GainNode,delay=0){
  const {source,band}=filter(from), gain=ctx.createGain(), t=ctx.currentTime+delay
  band.Q.value=1.35
  band.frequency.setValueAtTime(from,t);band.frequency.exponentialRampToValueAtTime(to,t+len)
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level,t+len*.15)
  gain.gain.exponentialRampToValueAtTime(.0001,t+len)
  band.connect(gain);gain.connect(bus);source.start(t,Math.random()*2,len)
}
let lastCue=0
export function cue(id:Cue){
  if(!ctx||ctx.state!=='running'||mix.muted||!mix.fx||document.hidden)return
  if(!active||!['send','event','click'].includes(id)||performance.now()-lastCue<230)return
  lastCue=performance.now()
  burst(1800,400,.08,.16,fx)
}
export function voiceContext(){
  if(!ctx||ctx.state!=='running')throw new Error('Audio unavailable')
  return ctx
}
export function ambience(on:boolean){active=on;levels()}
export function setMix(p:typeof defaults){
  mix=p
  try{localStorage.setItem('unseen.sound',JSON.stringify(p))}catch{}
  unlock();levels()
  window.dispatchEvent(new CustomEvent('unseen-mute',{detail:mix.muted}))
}
