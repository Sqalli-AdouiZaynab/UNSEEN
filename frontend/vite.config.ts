import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {readFileSync} from 'node:fs'
import {defineConfig, type Connect} from 'vite'
const apiPort = process.env.UNSEEN_API_PORT || '8080'
const proxy = { '/api': {target:'http://127.0.0.1:'+apiPort,timeout:360000,proxyTimeout:360000} }

// Only same-origin loopback requests can start the fixed Windows speech script.
const script=readFileSync(new URL('./speak.ps1',import.meta.url),'utf8')
// Keep one synthesizer warm between turns. Only validated data goes to stdin.
function startVoice(){
  const child=spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true})
  const lines=createInterface({input:child.stdout})
  let timer:NodeJS.Timeout
  const pending:Array<(data?:string)=>void>=[]
  function close(){
    clearTimeout(timer)
    if(worker===instance)worker=undefined
    if(child.exitCode===null&&!child.killed)child.kill()
    pending.splice(0).forEach(done=>done())
  }
  const instance={close,send(input:string,done:(data?:string)=>void){
    if(pending.length>=2)return done()
    pending.push(done)
    if(pending.length===1){
      clearTimeout(timer)
      timer=setTimeout(close,9000)
    }
    child.stdin.write(input+'\n')
  }}
  child.on('error',close).on('close',close)
  child.stdin.on('error',close)
  child.stderr.resume()
  timer=setTimeout(close,90000)
  lines.on('line',data=>{
    pending.shift()?.(data)
    clearTimeout(timer)
    timer=setTimeout(close,pending.length?9000:90000)
  })
  return instance
}
let worker:ReturnType<typeof startVoice>|undefined
const speech:Connect.NextHandleFunction=async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  const fail=(status:number)=>{res.statusCode=status;res.end()}
  if(process.platform!=='win32')return fail(404)
  if(!['::1','127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||'')||
     !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host||'')||
     req.headers.origin!=='http://'+req.headers.host||req.method!=='POST'||
     req.headers['content-type']!=='application/json')return fail(403)
  try{
    let raw=''
    req.setEncoding('utf8')
    for await(const part of req){
      raw+=part
      if(raw.length>6200)return fail(413)
    }
    const {speaker,text}=JSON.parse(raw)
    if(speaker==='warmup'&&text===undefined){
      worker??=startVoice()
      return fail(204)
    }
    if(!['You','Alex'].includes(speaker)||typeof text!=='string'||!text.trim()||text.length>1000)return fail(400)
    worker??=startVoice()
    worker.send(speaker+'\n'+Buffer.from(text).toString('base64'),data=>{
        if(res.destroyed)return
        if(!data)return fail(503)
        res.setHeader('Content-Type','application/json')
        res.end(data)
      })
  }catch{fail(400)}
}
function install({middlewares,httpServer}:{middlewares:Connect.Server,httpServer:import('node:http').Server|null}){
  httpServer?.once('close',()=>worker?.close())
  middlewares.use('/local-voice',speech)
}
export default defineConfig({server:{proxy},preview:{proxy},build:{rollupOptions:{input:['index.html','account.html']}},esbuild:{jsx:'automatic'},
 plugins:[{name:'unseen-local-voice',configureServer:install,configurePreviewServer:install}]})
