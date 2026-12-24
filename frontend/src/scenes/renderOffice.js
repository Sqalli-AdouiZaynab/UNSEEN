import * as T from 'three'

// Units are metres. The camera looks across Alex's desk.
export function mount(canvas, read){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.05,65)
 scene.background=new T.Color(0xffd69c)
 const cube=new T.BoxGeometry(), sphere=new T.SphereGeometry(1,24,16), facet=new T.IcosahedronGeometry(1,1)
 const materials=new Map()
 function shape(parent,geometry,color,x,y,z,w,h,d){
  if(!materials.has(color))materials.set(color,color[0]==='!'?
   new T.MeshBasicMaterial({color:color.slice(1)}):new T.MeshStandardMaterial({color,roughness:.83,flatShading:geometry===facet}))
  const m=new T.Mesh(geometry,materials.get(color))
  m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m
 }
 const box=(p,...a)=>shape(p,cube,...a), oval=(p,...a)=>shape(p,sphere,...a), cut=(p,...a)=>shape(p,facet,...a)
 function group(p,x,y,z){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
 const dark='#182531',wood='#955636',shirt='#266477',skin='#ce8159',hair='#291c20'
 scene.add(new T.HemisphereLight(0xffeee0,0x657ca0,1.55))
 function sun(color,power,x,y,z){
  const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l)
 }
 sun(0xffbe7c,3.4,4,2,1);sun(0x94d9ff,1.05,-3,1,2);sun(0xffdb98,3,1,3,-3)
 // Distant blocks behind the mullions, with a low amber sun.
 oval(scene,'!#fff4d0',3.6,2.35,-8,.54,.54,.54)
 for(let i=0;i<29;i++){
  const h=1.7+((i*13)%11)*.17,x=(i-14)*.68
  box(scene,i%2?'!#cf9680':'!#ae8582',x,-1.83+h/2,-6-i%3,.64,h,.72)
  if(i%3===0)box(scene,'!#c4937e',x,h-1.75,-6,.34,.23,.35)
 }
 box(scene,dark,0,.34,-2.8,13,.72,.14)
 box(scene,dark,0,3.25,-2.8,13,.7,.14)
 for(let i=-5;i<=5;i++)box(scene,dark,i*1.18+.45,1.78,-2.8,.055,2.32,.1)
 for(let i=0;i<8;i++)box(scene,'#6b5549',0,2.97-i*.103,-2.67,12,.026,.12).rotation.x=.28
 box(scene,wood,0,.77,-2.6,12,.065,.34)
 box(scene,'#203946',-2.6,1.52,-2.4,4,3.2,.16)
 for(let i=0;i<3;i++){
  box(scene,wood,-1.66,.84+i*.53,-2.14,1.85,.045,.42)
  for(let j=0;j<7;j++){
   const h=.23+.034*((i+j)%5)
   box(scene,[dark,'#90634d','#c4a369','#476768'][j%4],-1.96+j*.093,.87+i*.53+h/2,-2.13,.081,h,.21)
  }
 }
 box(scene,wood,1.85,.77,-1.65,2.1,.08,.67)
 box(scene,dark,1.38,1.16,-1.73,.83,.48,.065)
 box(scene,dark,1.38,.95,-1.73,.06,.32,.07)
 box(scene,'#36505a',1.38,1.16,-1.69,.78,.43,.02)
 for(let i=0;i<3;i++){
  const x=1.17+i*.61
  box(scene,dark,x,2.72,-1.65,.012,1.2,.012)
  oval(scene,dark,x,2.13,-1.65,.18,.12,.18)
  oval(scene,'!#ffe0a2',x,2.08,-1.65,.17,.052,.17)
 }
 // Table, screen, papers and coffee.
 box(scene,wood,0,.81,.56,4,.08,1.05)
 box(scene,dark,-.72,1.045,.66,.57,.39,.026).rotation.x=-.18
 box(scene,'#425667',-.72,.866,.46,.57,.024,.41)
 for(let i=0;i<4;i++)box(scene,'#ede0c4',.08,.856+i*.006,.48,.34,.005,.23).rotation.y=i*.09
 oval(scene,'#167078',.53,.917,.48,.068,.083,.068)
 oval(scene,'#42302a',.53,.975,.48,.05,.006,.05)
 const chair=box(scene,dark,0,1.13,-.26,.6,.74,.11);chair.rotation.x=-.12
 const body=group(scene,0,1.04,0)
 oval(body,shirt,0,.026,0,.302,.389,.17)
 oval(body,skin,0,.323,0,.088,.155,.085)
 const head=group(body,0,.475,.045)
 oval(head,skin,0,.009,0,.155,.193,.153)
 oval(head,skin,0,-.053,.032,.136,.144,.127)
 oval(head,'#754035',0,-.121,.046,.115,.089,.108)
 oval(head,skin,0,-.094,.066,.093,.065,.096)
 oval(head,'#c4714c',0,-.038,.154,.024,.036,.028)
 oval(head,hair,0,.092,-.033,.168,.143,.164)
 const eyes=[],brows=[]
 for(const side of [-1,1]){
  oval(head,skin,side*.149,-.023,0,.03,.051,.029)
  oval(head,hair,side*.138,.07,.009,.026,.091,.092)
  const eye=group(head,side*.06,.003,.144)
  eye.rotation.y=side*.31
  oval(eye,'#fff5de',0,0,0,.032,.017,.008)
  oval(eye,'#392723',-side*.004,0,.007,.013,.015,.005)
  oval(eye,'!#ffffff',-.007,.005,.012,.0035,.0035,.002)
  eyes.push(eye)
  brows.push(oval(head,hair,side*.061,.043,.146,.042,.009,.009))
  const collar=box(body,'#194658',side*.077,.288,.109,.086,.128,.035)
  collar.rotation.z=side*.53;collar.rotation.x=-.39
  const arm=oval(body,shirt,side*.248,.053,.061,.094,.221,.105)
  arm.rotation.z=side*.21;arm.rotation.x=-.41
  const forearm=oval(body,skin,side*.207,-.114,.231,.073,.171,.066)
  forearm.rotation.set(-1.3,0,-side*.66)
  oval(body,skin,side*.096,-.12,.357,.085,.044,.061)
 }
 for(let i=0;i<8;i++){
  const lock=cut(head,hair,(i-3.5)*.032,.126+.051*Math.sin((i+1)*.36),.084,.058,.055,.076)
  lock.rotation.z=.8
 }
 const lips=[-1,1].map(side=>oval(head,'#602e2b',side*.019,-.099,.16,.022,.0035,.005))
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let frame=0,last=-100,prev='',mood=.5,look=0,stopped=false
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.45))
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  const hud=canvas.parentElement.querySelector('.hud').getBoundingClientRect()
  const panel=canvas.parentElement.querySelector('.conversation').getBoundingClientRect()
  const height=Math.max(220,panel.top-hud.bottom)
  const distance=Math.max(1.68,h*.91/height,1.06/camera.aspect)
  camera.position.set(0,1.51,distance)
  const middle=(hud.bottom+panel.top)/2-canvas.getBoundingClientRect().top
  camera.setViewOffset(w,h,0,h/2-middle,w,h)
  camera.updateProjectionMatrix();prev=''
 }
 const observer=new ResizeObserver(resize)
 observer.observe(canvas);observer.observe(canvas.parentElement.querySelector('.conversation'))
 resize()
 function animate(now){
  if(stopped)return
  frame=requestAnimationFrame(animate)
  if(now-last<33||document.hidden)return
  last=now
  const {frustration,thinking}=read(),key=frustration+':'+thinking
  if(reduced.matches&&key===prev)return
  prev=key
  const t=reduced.matches?0:now/1000,k=reduced.matches?1:.1
  mood+=(frustration/5-mood)*k;look+=(Number(thinking)-look)*k
  body.position.y=1.04+.004*Math.sin(t*2)
  head.rotation.set(.03+mood*.105+look*.08,.032*Math.sin(t*.88)-look*.19,.042*Math.cos(t*.58)-.026)
  for(let i=0;i<2;i++){
   const side=i?1:-1
   brows[i].rotation.z=side*(mood*.49-.14)
   brows[i].position.y=.049-.018*mood
   lips[i].rotation.z=side*(.19-.43*mood)
   eyes[i].scale.y=Math.max(.04,Math.min(1,Math.abs(t%4.6-3.9)*12))*(1-.19*mood)
  }
  renderer.render(scene,camera)
 }
 animate(0)
 return ()=>{stopped=true;cancelAnimationFrame(frame);observer.disconnect()
  for(const resource of [cube,sphere,facet,...materials.values()])resource.dispose()
  renderer.dispose()
 }
}
