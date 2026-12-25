import * as T from 'three'
import {posture} from '../services/story'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The room is built once in metres. Merge fixed furnishings, keeping actors articulated.
export function mount(canvas,read){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
 const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
 const software=!debug||/swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-7,7,5,-5,.1,70)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const cache=new Map(),colors=new Map(),maps=[]
 const flat='#302b46',wood='#c18254',oak='#efb47b',milk='#fff1cf',teal='#237e82',plum='#7352a7',gold='#ffb333',ink='#30233a'
 const circle=new T.SphereGeometry(1,16,12),leaf=new T.SphereGeometry(1,9,6),unit=new T.BoxGeometry()
 const plane=new T.PlaneGeometry(),tube=new T.CylinderGeometry(1,1,1,20)
 function group(parent,x=0,y=0,z=0,ry=0){
   const g=new T.Group();g.position.set(x,y,z);g.rotation.y=ry;parent.add(g);return g
 }
 const room=group(scene)
 function mesh(p,geo,c,x,y,z,w=1,h=1,d=1){
   if(typeof c==='string'){
     if(!colors.has(c))colors.set(c,c.startsWith('!')?new T.MeshBasicMaterial({color:c.slice(1)}):new T.MeshLambertMaterial({color:c}))
     c=colors.get(c)
   }
   const m=new T.Mesh(geo,c);m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m)
   m.receiveShadow=!c.transparent;m.castShadow=!c.transparent&&!c.isMeshBasicMaterial
   return m
 }
 function box(p,c,x,y,z,w,h,d,r=0){
   if(!r)return mesh(p,unit,c,x,y,z,w,h,d)
   const k=[w,h,d,r].join(':')
   if(!cache.has(k))cache.set(k,new RoundedBoxGeometry(w,h,d,1,r))
   return mesh(p,cache.get(k),c,x,y,z)
 }
 const ball=(p,c,...v)=>mesh(p,circle,c,...v)
 const cyl=(p,c,x,y,z,r,h)=>mesh(p,tube,c,x,y,z,r,h,r)
 function bar(p,c,a,b,r){
   const start=new T.Vector3(...a),end=new T.Vector3(...b)
   const v=end.clone().sub(start),mid=start.lerp(end,.5)
   const m=cyl(p,c,mid.x,mid.y,mid.z,r,v.length())
   m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m
 }
 function texture(w,h,draw){
   const el=document.createElement('canvas');el.width=w;el.height=h
   draw(el.getContext('2d'))
   const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;maps.push(tex);return tex
 }
 const fade=texture(128,128,ctx=>{
   const gradient=ctx.createRadialGradient(64,64,2,64,64,64)
   for(const [t,a] of [[0,1],[.38,.72],[.75,.15],[1,0]])gradient.addColorStop(t,'rgba(255,255,255,'+a+')')
   ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
 })
 const shade=new T.MeshBasicMaterial({map:fade,transparent:true,color:'#452139',opacity:.48,depthWrite:false})
 const halo=new T.SpriteMaterial({map:fade,transparent:true,color:'#ffb74f',opacity:.48,blending:T.AdditiveBlending,depthWrite:false})
 function shadow(p,x,y,z,w,d){
   mesh(p,plane,shade,x,y+.008,z,w,d,1).rotation.x=-Math.PI/2
 }
 function light(p,x,y,z,r=.17){
   ball(p,'!#fff6c6',x,y,z,r,r,r)
   const glow=new T.Sprite(halo);glow.scale.setScalar(r*6);glow.position.set(x,y,z);p.add(glow)
 }
 function pendant(p,x,y,z){
   cyl(p,flat,x,y+.55,z,.016,1.05);cyl(p,'#ce8843',x,y+.127,z,.09,.14)
   light(p,x,y,z,.184)
 }
 function cup(p,x,y,z,c=milk){
   cyl(p,c,x,y,z,.088,.17);cyl(p,'#50312c',x,y+.086,z,.072,.006)
   ball(p,c,x+.083,y,z,.046,.05,.021)
 }
 function plant(p,x,y,z,s=1,c=milk){
   const g=group(p,x,y,z);g.scale.setScalar(s)
   shadow(g,0,0,0,.84,.68)
   cyl(g,c,0,.161,0,.214,.32);cyl(g,c,0,.311,0,.236,.068);cyl(g,'#42283b',0,.347,0,.21,.02)
   for(let i=0;i<12;i++){
     const a=2.4*i,t=i/12,h=.18+t*.32
     const pivot=group(g,0,.32,0,a),stem=group(pivot)
     stem.rotation.x=1.18-.92*t
     mesh(stem,leaf,['#327461','#72a542','#2e9868','#a1bc46'][i%4],0,h,.015,.092,h,.055)
   }
 }
 function trail(p,x,y,z,n=6){
   for(let i=0;i<n;i++){
     const dx=.055*Math.sin(i*1.7)
     mesh(p,leaf,['#529555','#95b842','#206e56'][i%3],x+dx,y-.107*i,z,.097,.11,.053).rotation.z=dx*9
   }
 }
 function lamp(p,x,y,z){cyl(p,'#ad6238',x,y+.03,z,.18,.06);light(p,x,y+.19,z,.152)}
 function stack(p,x,y,z,n){
   const covers=['#ed8155','#3e526d',milk,'#2d9d92','#f9c35c']
   for(let j=0;j<n;j++){
     const h=.23+j%3*.046
     box(p,covers[j%5],x+j*.083,y+h/2,z,.076,h,.19,.008)
     box(p,'#f5d29e',x+j*.083,y+.08,z+.095,.055,.018,.006)
   }
 }
 scene.add(new T.HemisphereLight(0xfff3e8,0xe4c5ff,1.68))
 const sun=new T.DirectionalLight(0xffdfae,2.12)
 sun.position.set(-4,9,5);sun.castShadow=true;scene.add(sun)
 Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.5,far:23})
 sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.019;sun.shadow.bias=-.00022;sun.shadow.radius=3
 const sky=new T.DirectionalLight(0xffd6cc,1.05);sky.position.set(3,5,-6);scene.add(sky)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 // Floating timber floor with enamel trim and inset floorboards.
 box(room,'#595677',0,-.47,0,10.96,.48,8.32,.235)
 box(room,'!#ffdf98',0,-.265,0,11.01,.055,8.36,.027)
 box(room,oak,0,-.138,0,11.1,.26,8.45,.12)
 for(let i=0;i<26;i++){
   const z=-4+i*.32
   box(room,['#df9b6b','#e8a875','#edb47c','#e7a072','#eaaa78'][i%5],0,-.019,z,10.9,.035,.317,.012)
   for(let j=-1;j<=1;j++)box(room,'#cc8b61',j*3.54+(i%4-1.5)*.74,0,z,.009,.003,.303)
 }
 // A wall of sunset glass wraps around the back.
 const glass=new T.MeshBasicMaterial({color:'#b7daed',transparent:true,opacity:.32,depthWrite:false})
 function windowWall(x,z,turn,w){
   const g=group(room,x,0,z,turn)
   box(g,'#53739b',0,.24,0,w,.49,.15,.05)
   box(g,glass,0,1.94,0,w,3,.04)
   for(let i=0;i<=5;i++)box(g,flat,w*(i/5-.5),1.92,0,.055,3.19,.062)
   for(const y of [1.76,3.49])box(g,flat,0,y,0,w,.062,.067)
   box(g,oak,0,.51,0,w,.072,.35,.034)
 }
 windowWall(.02,-4.07,0,10.8);windowWall(-5.36,-1.38,Math.PI/2,5.32)
 // Coffee bar, tiled splashback, bean jars and espresso machine.
 const cafe=group(room,-1.41,0,-3.38)
 box(cafe,'#9c76c9',0,1.57,-.45,4.91,3.34,.43,.21)
 box(cafe,plum,0,1.55,-.265,4.66,3.12,.18,.088)
 box(cafe,'#e7ada0',0,.44,.25,4.55,.88,.86,.075)
 shadow(cafe,0,.002,.24,5.9,1.72)
 for(let i=-3;i<=3;i++){
   box(cafe,'#ffce99',i*.63,.45,.687,.61,.77,.058,.025)
   box(cafe,wood,i*.63,.71,.72,.18,.036,.026)
 }
 box(cafe,wood,0,.936,.25,4.69,.139,1,.06)
 for(let i=-8;i<=8;i++)for(let j=0;j<2;j++){
   box(cafe,(i+j)%2?'#c1e0c8':'#70b9ae',i*.249,1.14+.25*j,-.156,.236,.237,.02)
 }
 box(cafe,flat,-.35,1.41,.22,1.41,.81,.44,.08)
 box(cafe,'#32323e',-.35,1.08,.44,1.43,.104,.5,.04)
 box(cafe,'#626272',-.35,1.68,.48,1.43,.275,.32,.065)
 for(const x of [-.78,-.36,.065]){
   cyl(cafe,'#dcab70',x,1.495,.52,.084,.135)
   ball(cafe,'!#ffdd89',x,1.68,.648,.046,.046,.015)
   cup(cafe,x,1.22,.54);cup(cafe,x,1.90,.33,'#ffd374')
 }
 cyl(cafe,ink,.74,1.19,.37,.197,.37);cyl(cafe,'#834c36',.74,1.47,.37,.172,.23)
 cyl(cafe,flat,.74,1.6,.37,.19,.05)
 plant(cafe,-1.76,1.01,.25,.83);plant(cafe,1.85,1.01,.28,.88,'#ef9253')
 for(const x of [-1.28,1.14]){
   box(cafe,oak,x,2.16,.011,1.56,.093,.395,.04)
   box(cafe,'!#ffe594',x,2.101,.103,1.39,.025,.026)
   for(let i=0;i<3;i++){
     const h=.29+.078*(i%2),xx=x+i*.24-.18
     cyl(cafe,[milk,'#fb8965',teal][i],xx,2.21+h/2,.053,.097,h)
     cyl(cafe,wood,xx,2.21+h,.053,.105,.044)
   }
   plant(cafe,x-.56,2.21,0,.56)
 }
 pendant(cafe,-1.67,2.86,.86);pendant(cafe,1.46,2.86,.86)

 // Lounge against the west windows. Ochre upholstery, brass feet and a woven rug.
 const lounge=group(room,-3.98,.012,-.05,Math.PI/2)
 box(lounge,'#614587',0,.024,.42,3.13,.054,2.36,.025)
 for(let i=-6;i<=6;i++)box(lounge,'#8765a8',i*.235,.052,1.43,.12,.006,.086)
 function sofa(p,x,z,turn,w,c,accent){
   const g=group(p,x,0,z,turn)
   shadow(g,0,.067,0,w*1.27,1.53)
   for(const dx of [-1,1])for(const dz of [-1,1])cyl(g,wood,dx*(w/2-.16),.162,dz*.36,.061,.27)
   box(g,c,0,.345,0,w,.293,.98,.132)
   box(g,c,0,.727,-.386,w,1,.309,.148).rotation.x=-.089
   for(const s of [-1,1])box(g,c,s*(w*.5-.112),.599,.045,.28,.66,1,.138)
   box(g,accent,0,.524,.094,w-.405,.191,.697,.092)
   box(g,'#b289db',w*.206,.806,-.105,.491,.468,.216,.105).rotation.set(-.32,0,.21)
 }
 sofa(lounge,0,-.206,0,2.52,'#ea812a','#ffae36')
 function table(p,x,z,r,h){
   shadow(p,x,.055,z,r*2.85,r*2.15)
   for(let i=0;i<3;i++){
     const a=i*2.094
     bar(p,wood,[x+Math.sin(a)*r*.78,.04,z+Math.cos(a)*r*.78],[x+Math.sin(a)*r*.48,h,z+Math.cos(a)*r*.48],.046)
   }
   cyl(p,wood,x,h-.048,z,r,.094);cyl(p,oak,x,h,z,r,.046)
 }
 table(lounge,.31,1.08,.49,.554);plant(lounge,.31,.58,1.08,.44)
 cyl(lounge,'#86a839',-.67,.26,1.03,.387,.424)
 ball(lounge,'#a6bf3e',-.67,.461,1.03,.382,.089,.382)
 plant(room,-4.83,0,-1.97,1.53,'#db835d');pendant(room,-4.5,2.54,-1.18)
 // A glazed meeting pod set on a raised violet plinth.
 const pod=group(room,3.48,0,-2.27)
 box(pod,'#7253a4',0,.119,0,3.54,.25,3.28,.124)
 box(pod,'#c0a2dc',0,.25,0,3.39,.068,3.16,.032)
 box(pod,'#9c81c2',0,.318,0,2.94,.08,2.72,.036)
 for(const side of [-1,1]){
   const x=side*1.54
   box(pod,glass,x,1.47,0,.027,2.35,2.89)
   for(const z of [-1.42,1.42])box(pod,flat,x,1.51,z,.075,2.47,.075,.032)
   for(const y of [.35,2.72])box(pod,flat,x,y,0,.091,.096,2.93,.04)
   box(pod,flat,0,2.72,side*1.42,3.166,.10,.096,.04)
 }
 box(pod,glass,0,1.49,-1.42,3.1,2.37,.03)
 for(let i=-2;i<=2;i++)box(pod,'#886ba7',i*.7,2.766,-1.32,.067,.074,.306)
 pendant(pod,-.32,2.285,-.17)
 table(pod,0,.215,.695,1.07)
 box(pod,flat,-.163,1.123,.204,.62,.046,.405,.018)
 box(pod,'#52637e',-.163,1.317,.374,.625,.411,.042,.019).rotation.x=.17
 ball(pod,milk,-.16,1.31,.40,.052,.053,.01)
 cup(pod,.346,1.18,.069,teal);plant(pod,-1.05,.319,-.91,1.06)
 function chair(p,x,y,z,turn,c){
   const g=group(p,x,y,z,turn)
   shadow(g,0,0,0,1.145,1.105)
   cyl(g,flat,0,.27,0,.075,.43)
   for(let i=0;i<5;i++){
     const f=group(g,0,0,0,i*1.257)
     box(f,flat,0,.097,.191,.076,.08,.425,.03)
     ball(f,ink,0,.06,.36,.05,.063,.059)
   }
   box(g,c,0,.504,0,.81,.164,.72,.08)
   box(g,c,0,.86,-.324,.795,.819,.157,.075).rotation.x=-.11
 }
 chair(pod,0,.34,-.59,0,plum);chair(pod,.999,.34,.34,-1.68,plum)
 // Overhead planter with trailing vines.
 box(pod,wood,0,3.09,-1.28,2.97,.251,.462,.081)
 for(let i=-3;i<=3;i++){
   const x=i*.411
   plant(pod,x,3.13,-1.28,.46+i%2*.06,wood)
   if(i%2)trail(pod,x,3.271,-1.017,6+i)
 }
 // Workstations, including the handoff on Alex's desk.
 function desk(x,z,rotation,w){
   const g=group(room,x,.03,z,rotation)
   shadow(g,0,.029,0,w*1.37,1.56)
   for(const side of [-1,1]){
     box(g,flat,(w/2-.162)*side,.398,0,.122,.749,.82,.055)
     box(g,flat,(w/2-.162)*side,.064,0,.227,.091,.9,.045)
   }
   box(g,wood,0,.802,0,w,.114,1.035,.051)
   box(g,oak,0,.856,0,w+.003,.05,1.045,.024)
   const pc=group(g,-.176,.88,-.179)
   box(pc,flat,0,.028,0,.49,.046,.315,.018)
   box(pc,flat,0,.233,0,.128,.436,.088,.035)
   box(pc,flat,0,.492,0,1.048,.662,.087,.043)
   box(pc,'!#6d7ed2',0,.492,.046,.971,.572,.017,.008)
   box(pc,'!#415698',-.364,.50,.056,.207,.557,.007)
   for(let i=0;i<4;i++){
     box(pc,i%2?'!#baf2fc':'!#edf4ff',-.031+(i%3)*.049,.674-i*.093,.059,.342+(i%3)*.098,.031,.009)
   }
   box(g,flat,-.173,.916,.238,.737,.061,.244,.025)
   for(let i=0;i<3;i++)box(g,'#9795b2',-.174,.951,.167+i*.063,.68,.01,.036)
   plant(g,w/2-.19,.883,-.249,.464);cup(g,-w/2+.19,.971,.067,'#58bcce')
   return g
 }
 box(room,'#435b9a',-2.912,.025,2.741,4.3,.062,2.44,.03)
 box(room,'!#82efe6',-2.912,.05,3.95,4.15,.034,.03)
 const workstation=desk(-2.89,2.37,0,2.96)
 lamp(workstation,1.004,.884,.174);chair(room,-3.04,.045,3.249,Math.PI,'#255773')
 plant(room,-4.855,0,1.813,1.46,teal)
 const proposal=desk(1.589,.154,-.35,2.20)
 const papers=group(proposal,-.829,.894,.248,-.15)
 for(let i=0;i<3;i++)box(papers,i===0?'#ef8452':milk,0,i*.014,0,.415,.013,.456).rotation.y=i*.061
 for(let i=0;i<5;i++)box(papers,i?'#70566c':teal,-.027,.04,-.135+i*.057,i?.261:.162,.004,.019)
 const phone=box(proposal,flat,.652,.912,.243,.228,.045,.393,.02)
 const screen=box(proposal,'!#4fdff1',phone.position.x,.939,.243,.201,.012,.352)
 screen.visible=false
 // Plants, low shelving and two lounge chairs on the open terrace edge.
 const shelf=group(room,-.35,0,3.717)
 box(shelf,wood,0,.42,0,1.77,.802,.469,.039)
 box(shelf,flat,0,.413,.236,1.64,.61,.015)
 for(const side of [-1,1])stack(shelf,side*.404-.253,.126,.262,7)
 box(shelf,oak,0,.828,0,1.88,.08,.549,.038)
 plant(shelf,-.57,.87,0,.625);lamp(shelf,.049,.872,0);trail(shelf,.539,.898,.291,6)
 const terrace=group(room,3.126,0,2.361)
 cyl(terrace,'#d9816c',0,.027,0,1.59,.036)
 sofa(terrace,.97,-.12,-1.267,1.15,'#dd732b',gold)
 sofa(terrace,-.88,-.03,1.19,1.12,'#288a78','#47b09c')
 table(terrace,.076,.484,.393,.478);lamp(terrace,.09,.507,.49)
 plant(room,4.805,0,.116,1.636,'#9574c6')
 box(room,wood,2.92,.23,3.946,3.404,.484,.487,.123)
 for(let i=0;i<9;i++)plant(room,1.533+i*.341,.308,3.95,.524+.22*Math.cos(i*8),wood)
 plant(room,-.25,0,-2.041,.835,'#f07350')

 // Batch opaque geometry by material type. Shadows and glass keep their own draw order.
 const batched=[]
 function bake(root){
   root.updateMatrixWorld(true)
   const merged=new Map()
   for(const obj of [...(function* walk(g){for(const c of g.children)if(c.isMesh)yield c;else if(c.isGroup)yield* walk(c)})(root)]){
     const mat=obj.material
     if(mat.transparent&&mat!==shade||obj===screen)continue
     const key=mat===shade?'contact':mat.isMeshBasicMaterial?'unlit':'lit'
     const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
     geo.applyMatrix4(obj.matrixWorld)
     if(key!=='contact'){
       const rgb=new Float32Array(geo.attributes.position.count*3)
       for(let i=0;i<rgb.length;i+=3)mat.color.toArray(rgb,i)
       geo.setAttribute('color',new T.BufferAttribute(rgb,3))
     }
     if(!merged.has(key))merged.set(key,[])
     merged.get(key).push(geo);obj.removeFromParent()
   }
   for(const [key,geos] of merged){
     const mat=key==='contact'?shade:key==='lit'?new T.MeshLambertMaterial({vertexColors:true}):new T.MeshBasicMaterial({vertexColors:true})
     const geo=mergeGeometries(geos)
     geos.forEach(g=>g.dispose())
     mesh(furnishings,geo,mat,0,0,0);batched.push(geo,mat)
   }
 }
 const furnishings=group(scene)
 bake(room)
 // On CPU-rendered WebGL, reuse the static office and its depth between poses.
 // Restoring depth keeps the actors behind foreground desks and plants.
 const backdrop=software?new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)}):null
 let cachedView='',quad
 if(backdrop){
   quad=new T.Mesh(plane,new T.ShaderMaterial({
     uniforms:{colorMap:{value:backdrop.texture},depthMap:{value:backdrop.depthTexture}},
     vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy*2.,0.,1.);}',
     fragmentShader:`uniform sampler2D colorMap,depthMap;
       varying vec2 vUv;
       void main(){
         gl_FragColor=texture2D(colorMap,vUv);
         gl_FragDepth=texture2D(depthMap,vUv).x;
         #include <colorspace_fragment>
       }`
   }))
   quad.frustumCulled=false;quad.renderOrder=-100;quad.visible=false
   scene.add(quad)
 }
 const people=[]
 function person(name,x,y,z,angle,shirt,skin,hair,style,seated=false){
   const body=group(scene,x,y,z,angle)
   const pants='#323354',hip=seated?.628:.74
   shadow(body,0,.018,0,1.335,.934)
   for(const side of [-1,1]){
     const offset=.128*side
     if(seated)box(body,pants,offset,hip,.171,.209,.21,.498,.095)
     const legZ=seated?.35:side*.046
     box(body,pants,offset,hip*.55,legZ,.21,hip*.89,.235,.092)
     box(body,milk,offset,.076,legZ+.054,.24,.13,.396,.059)
     box(body,shirt,offset,.139,legZ+.056,.231,.132,.38,.063)
     box(body,milk,offset,.176,legZ+.143,.145,.047,.061,.02)
   }
   const torso=group(body,0,hip,0)
   box(torso,shirt,0,.244,0,.604,.649,.416,.183)
   ball(torso,shirt,0,.45,0,.321,.164,.205)
   cyl(torso,skin,0,.625,0,.109,.204)
   if(style===0||style===1){
     ball(torso,shirt,0,.534,-.134,.321,.166,.21)
     for(const s of [-1,1])cyl(torso,milk,.057*s,.425,.214,.012,.19)
     box(torso,shirt,0,.108,.204,.376,.152,.064,.03)
   }else{
     box(torso,milk,0,.366,.207,.078,.39,.016)
     for(const s of [-1,1])box(torso,shirt,.075*s,.472,.211,.13,.235,.045,.021).rotation.z=s*-.4
   }
   const head=group(torso,0,.898,.022)
   ball(head,skin,0,.01,0,.36,.373,.336)
   const eyes=[],brows=[]
   for(const side of [-1,1]){
     ball(head,skin,side*.344,-.02,0,.07,.086,.066)
     ball(head,'#dc8264',side*.19,-.082,.277,.064,.026,.014)
     const eye=group(head,side*.135,-.012,.313)
     ball(eye,ink,0,0,0,.032,.048,.023)
     ball(eye,'!#fff3dc',.007,.014,.019,.009,.011,.006)
     eyes.push(eye)
     brows.push(ball(head,hair,side*.135,.077,.311,.073,.019,.021))
   }
   ball(head,skin,0,-.068,.322,.049,.036,.044)
   const mouth=group(head,0,-.156,.302)
   for(const s of [-1,1])ball(mouth,'#612e36',s*.032,0,0,.041,.012,.011)
   ball(head,hair,0,.215,-.046,.403,.267,.395)
   ball(head,hair,0,.058,-.188,.372,.331,.234)
   for(const s of [-1,1])ball(head,hair,.316*s,.115,.056,.072,.163,.109)
   for(let i=0;i<5;i++){
     const u=(i-2)*.136
     ball(head,hair,u,.264+u*.14,.265-u*u*1.5,.149,.124+.04*Math.cos(i),.115).rotation.z=.38
   }
   if(style===1||style===4){
     ball(head,hair,0,.427,-.214,.212,.21,.226)
     cyl(head,shirt,0,.375,-.19,.179,.039)
     if(style===4)ball(head,hair,0,.033,-.264,.382,.454,.227)
   }
   if(style===0)ball(head,hair,0,-.227,.007,.279,.154,.245)
   if(style===0)for(const s of [-1,1]){
     ball(head,hair,s*.293,-.142,.075,.052,.14,.113)
     ball(head,hair,s*.231,-.236,.092,.08,.084,.134)
   }
   if(style===3){
     for(const s of [-1,1])ball(head,'#bcc2f8',s*.37,.006,0,.077,.148,.134)
     ball(head,'#686bad',0,.245,-.041,.41,.274,.065)
   }
   const hands=[]
   for(const s of [-1,1]){
     const arm=group(torso,s*.309,.431,0)
     ball(arm,shirt,0,-.126,0,.113,.238,.12)
     const lower=group(arm,0,-.26,0)
     ball(lower,shirt,0,-.111,0,.101,.203,.102)
     ball(lower,skin,0,-.303,0,.092,.109,.092)
     if(style===2&&s===1){const mug=group(lower,.06,-.37,0);mug.rotation.x=1.705;cup(mug,0,0,0)}
     hands.push({arm,lower,s})
   }
   people.push({body,torso,head,hands,eyes,brows,mouth,seated,hip,name,angle})
 }
 person('Alex',.036,0,-.618,-.588,'#299471','#c57951','#482127',0)
 person('You',-1.391,0,.335,2.02,'#f2a727','#b46a49','#281c30',1)
 person('Mina',-3.445,0,-1.807,.91,'#a464d6','#8f523d','#312339',2)
 person('Sam',-3.04,.053,3.249,Math.PI,'#347ccc','#e5a071','#48282a',3,true)
 person('Lina',3.48,.34,-2.86,.03,'#d4526e','#d28e6a','#312233',4,true)
 let w=1,h=1,last=-200,frame,stopped=false,prev='',changed=0,lastTurn=-1
 const offset=new T.Vector3(.52,.73,.805).normalize().multiplyScalar(27)
 const target=new T.Vector3(),point=new T.Vector3(),projected=new T.Vector3()
 let span=10,slide=0,rise=0
 function resize(){
   w=Math.max(1,canvas.clientWidth);h=Math.max(1,canvas.clientHeight)
   renderer.setPixelRatio(Math.min(devicePixelRatio,software?.86:1.65,1700/w))
   renderer.setSize(w,h,false);prev='';cachedView=''
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
 const parent=canvas.parentElement
 function positionMarker(id,v,offsetY){
   const label=parent.querySelector('[data-pin="'+id+'"]')
   if(!label)return
   projected.copy(v);projected.y+=offsetY+.124;projected.project(camera)
   const x=(projected.x+1)*.5*w,y=canvas.offsetTop+(1-projected.y)*.5*h
   if(label.classList.contains('speech')){
     label.style.setProperty('--anchor',x+'px')
     label.style.setProperty('--head',y+'px')
   }else{
     label.style.left=x+'px'
     label.style.top=y+'px'
   }
   label.style.visibility='visible'
 }
 function animate(now){
   if(stopped)return
   frame=requestAnimationFrame(animate)
   const {frustration,trust,shot,turn,paused,reaction,selected,speaker,mouth:envelope}=read()
   if(document.hidden||paused&&prev)return
   const overview=shot==='opening',listening=shot==='listen',ending=shot==='ending',inspect=shot==='desk'
   const key=[shot,turn,selected,frustration,trust,paused,speaker,reduced.matches].join(':')
   const still=reduced.matches,instant=still||!prev
   if(key!==prev||turn!==lastTurn){changed=now;lastTurn=turn}
   const age=(now-changed)/1000
   // Leave CPU time for local inference, especially on machines without GPU acceleration.
   const waiting=(listening||ending)&&!speaker&&age>1.51
   const interval=software?(waiting?1100:listening?215:speaker?120:190):speaker?33:waiting?100:50
   if(key===prev&&(still||now-last<interval))return
   const blend=instant?1:1-Math.exp(-Math.min(.26,(now-last)*.001)*7)
   const framing=software?1:blend
   last=now;prev=key
   const t=still?0:now*.001
   const mobile=parent.clientWidth<=760
   const aspect=w/h
   const desired=overview?Math.max(11.95,14.66/aspect):inspect?Math.max(4.62,5.2/aspect):Math.max(5.06,6.29/aspect)
   span+=(desired-span)*framing
   if(overview)point.set(0,1.05,0)
   else if(inspect)point.set(shot==='desk'?.75:1.09,1.18,.01)
   else point.set(-.57,1,-.11)
   target.lerp(point,framing)
   slide+=((mobile||overview?0:ending?.225:w<1000?.205:.171)-slide)*framing
   rise+=((overview?.036:mobile?.095:ending?.022:h<630?.145:.083)-rise)*framing
   camera.position.copy(target).add(offset);camera.lookAt(target)
   camera.left=-span*aspect*(.5+slide);camera.right=span*aspect*(.5-slide)
   camera.top=span*(.5+rise);camera.bottom=span*(-.5+rise)
   camera.updateProjectionMatrix();camera.updateMatrixWorld()
   screen.visible=shot==='message'
   const tense=frustration/5,guard=reaction==='guarded',relax=reaction==='relieved'
   const pulse=still?0:Math.sin(Math.PI*Math.min(1,age/1.51))
   const surprise=shot==='message'?pulse:0
   for(let i=0;i<people.length;i++){
     const {body,torso,head,hands,eyes,brows,mouth,seated,hip,angle,name}=people[i]
     const alex=i===0,player=i===1,active=selected===name
     const state=i<2?posture(name,shot,speaker,age<1.51&&turn>0):'IDLE'
     const talk=state==='SPEAKING',hear=state==='LISTENING',think=state==='THINKING'
     const role=alex?'alex':'player'
     if(i<2&&canvas.dataset[role]!==state)canvas.dataset[role]=state
     const beat=still?0:talk?.49+.28*Math.sin(age*4.3)+.18*Math.sin(age*6.7):0
     const act=alex?tense:.15
     const gaze=alex?(inspect?1.23:overview?.68:think?.39:guard?.29*pulse+.13:.09):
       player?(think?-.49:overview?-.64:-.28):active?.55:0
     body.rotation.y+=(angle+gaze*.39-body.rotation.y)*blend
     torso.position.y=hip+.013*Math.sin(t*2+i)
     torso.rotation.x+=((seated?.12:hear?.13:talk?.08*beat:alex&&guard?-.13*pulse:0)-torso.rotation.x)*blend
     if(i<2)torso.rotation.x-=.056*surprise
     head.rotation.y+=(gaze*.61+.072*Math.sin(t*1.54+i)-head.rotation.y)*blend
     const nod=hear?.078*Math.sin(age*4):talk?.076*Math.sin(age*5.1):0
     head.rotation.x+=((inspect&&alex?.41:seated?.21:think?.23:hear?.03:-.09)+.034*Math.sin(t*2.7+i)+nod+(relax&&alex?.157*Math.sin(age*7)*pulse:0)-head.rotation.x)*blend
     head.rotation.z=.038*Math.sin(t*1.44+i)+(alex&&guard?.089:0)
     for(let j=0;j<2;j++){
       eyes[j].scale.y=still?1:Math.max(.072,Math.min(1,Math.abs((t+i*1.13)%4.8-2.6)*14))
       eyes[j].position.x=(j?1:-1)*.135+gaze*.019
       brows[j].position.y=.077+(i<2?.046*surprise+beat*.013:0)
       brows[j].rotation.z=(j?1:-1)*(act*.63-.16)
       mouth.children[j].rotation.z=(j?1:-1)*(guard&&alex?-.24:.236-act*.58)
     }
     mouth.scale.y=talk&&!still?1+(envelope?envelope()*2.4:Math.sin(age*13)**2*1.6):1
     for(const {arm,lower,s} of hands){
       const wave=active&&s===-1?1:0,gesture=s===(alex?1:-1)?beat:beat*.32
       const lift=wave*1.3+gesture*.92+(think&&s===-1?.52:0)+(i<2?.34*surprise:0)
       arm.rotation.z=s*(.143+.039*Math.sin(t*2+i)+wave*.85)
       arm.rotation.x+=(-(seated?.77+.083*Math.sin(t*6+s):.05+lift+act*.25)-arm.rotation.x)*blend
       lower.rotation.x=-(seated?.88:i===2&&s===1?1.65:.27+act*.53+lift*.82)
       lower.rotation.z=wave*.34*Math.sin(t*8)
     }
     positionMarker(name,body.position,seated?1.91:2.205)
   }
   if(backdrop){
     const view=overview?'wide':inspect?'desk':ending?'end':screen.visible?'event':'talk'
     if(view!==cachedView){
       backdrop.setSize(canvas.width,canvas.height)
       room.visible=furnishings.visible=true
       quad.visible=false
       for(const p of people)p.body.visible=false
       renderer.setRenderTarget(backdrop)
       renderer.render(scene,camera)
       renderer.setRenderTarget(null)
       for(const p of people)p.body.visible=true
       room.visible=furnishings.visible=false
       quad.visible=true
       cachedView=view
     }
   }
   renderer.render(scene,camera)
 }
 animate(0)
 return ()=>{
   stopped=true;cancelAnimationFrame(frame);observer.disconnect()
   const resources=new Set([circle,leaf,unit,plane,tube,shade,halo,...maps,...cache.values(),...colors.values(),...batched])
   scene.traverse(o=>{if(o.material)resources.add(o.material)})
   for(const obj of resources)obj.dispose()
   backdrop?.dispose();sun.shadow.dispose();renderer.dispose()
 }
}
