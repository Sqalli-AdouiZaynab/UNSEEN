import {voiceContext} from './sound'

export type Speaker='Alex'|'You'
export type Line={speaker:Speaker,text:string}
type Playback={signal:AbortSignal,start:(mouth?:()=>number)=>void,word:(index:number)=>void}

export function warmVoice(){
 if(nativeVoice('Alex')||!window.AudioContext)return
 void fetch('/local-voice',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({speaker:'warmup'})}).catch(()=>{})
}
function nativeVoice(speaker:Speaker){
 const voices=window.speechSynthesis?.getVoices().filter(v=>v.localService&&/^en(?:[-_]|$)/i.test(v.lang))??[]
 const preferred=speaker==='Alex'?/David|Mark|Guy|Daniel|Ryan|Alex\b|James/i:/Zira|Samantha|Aria|Jenny|Karen|Victoria/i
 return voices.find(v=>preferred.test(v.name)&&/natural|premium|enhanced/i.test(v.name))
     ?? voices.find(v=>preferred.test(v.name)) ?? voices[speaker==='Alex'?0:voices.length-1]
}

function browserVoice(text:string,voice:SpeechSynthesisVoice,{signal,start,word}:Playback){
 return new Promise<boolean>(resolve=>{
   const speech=new SpeechSynthesisUtterance(text)
   speech.voice=voice;speech.lang=voice.lang
   let started=false,finished=false
   let timer=window.setTimeout(()=>finish(false,true),1600)
   const cancel=()=>finish(false,true)
   function finish(ok:boolean,stop=false){
     if(finished)return
     finished=true
     clearTimeout(timer)
     signal.removeEventListener('abort',cancel)
     if(stop)speechSynthesis.cancel()
     // Never repeat a partially spoken line on a second engine.
     resolve(ok||started)
   }
   speech.onstart=()=>{
     if(finished)return
     started=true;start()
     clearTimeout(timer)
     timer=window.setTimeout(cancel,Math.max(15000,200*text.length))
   }
   speech.onboundary=e=>{if(!finished&&e.name!=='sentence')word(e.charIndex)}
   speech.onend=()=>finish(started)
   speech.onerror=()=>finish(false)
   signal.addEventListener('abort',cancel,{once:true})
   speechSynthesis.speak(speech)
 })
}

type Clip={audio:AudioBuffer,words:{at:number,index:number}[]}
async function windowsVoice(line:Line,{signal,start,word}:Playback){
 const response=await fetch('/local-voice',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(line),signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])})
 if(!response.ok)throw new Error('Local speech unavailable')
 const {wav,words}=await response.json()
 const ctx=voiceContext()
 const bytes=Uint8Array.from(atob(wav),c=>c.charCodeAt(0))
 const clip:Clip={audio:await ctx.decodeAudioData(bytes.buffer),words}
 if(signal.aborted)return
 const data=clip.audio.getChannelData(0)
 const source=ctx.createBufferSource()
 source.buffer=clip.audio
 source.connect(ctx.destination)
 const begin=ctx.currentTime
 const elapsed=()=>ctx.currentTime-begin
 // Short PCM envelope follows pauses and syllables without guessing phonemes.
 function mouth(){
   const offset=Math.floor(elapsed()*clip.audio.sampleRate)
   let peak=0
   for(let i=offset;i<Math.min(data.length,offset+1200);i+=8)peak=Math.max(peak,Math.abs(data[i]))
   return Math.min(1,peak*4)
 }
 await new Promise<void>(resolve=>{
   let i=0,frame=0
   function tick(){
     const ms=elapsed()*1000
     let index=-1
     while(i<clip.words.length&&clip.words[i].at<=ms)index=clip.words[i++].index
     if(index>=0)word(index)
     frame=requestAnimationFrame(tick)
   }
   function finish(){
     signal.removeEventListener('abort',cancel)
     cancelAnimationFrame(frame)
     source.onended=null;source.disconnect();resolve()
   }
   function cancel(){source.stop();finish()}
   source.onended=finish
   source.start()
   signal.addEventListener('abort',cancel,{once:true})
   start(mouth);tick()
 })
}

export async function playSpeech(line:Line,playback:Playback){
 const voice=nativeVoice(line.speaker)
 if(voice&&await browserVoice(line.text,voice,playback))return
 if(!playback.signal.aborted)await windowsVoice(line,playback)
}
