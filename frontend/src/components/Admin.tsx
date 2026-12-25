import {useEffect,useRef,useState,type ReactNode} from 'react'
import {api} from '../services/api'
import {blank,missing,readDraft,saveDraft,type Draft} from '../services/draft'
import type {Mission} from '../types/game'
import {Account,Footer} from './Account'
import {Icon} from './Brand'
import {Art,episode,label,objective,Skills,synopsis} from './Mission'

// Demo only: no sign-in exists, so this area may request the public mission list and nothing else.
// Never load sessions, messages or reports here.
const tabs={admin:'Dashboard','admin-games':'Games','admin-accounts':'Accounts','admin-orgs':'Organisations'}
type Tab=keyof typeof tabs
type Page=Tab|'admin-game'|'admin-create'
export const isAdmin=()=>/^#admin(-|$)/.test(location.hash)
function readPage():Page{
 const hash=location.hash.slice(1)
 return hash in tabs||hash==='admin-game'||hash==='admin-create'?hash as Page:'admin'
}
const week=[['Mon',40],['Tue',60],['Wed',50],['Thu',87],['Fri',100],['Sat',30],['Sun',20]] as const

export function Admin({exit}:{exit:(hash?:string)=>void}){
 const [page,go]=useState(readPage)
 const [mission,setMission]=useState<Mission>()
 const [error,setError]=useState(false)
 const [saved,setSaved]=useState(readDraft)
 const [draft,setDraft]=useState<Draft>(()=>saved??blank)
 function load(){
   setError(false)
   api.missions().then(([m])=>m?setMission(m):setError(true),()=>setError(true))
 }
 useEffect(load,[])
 function visit(to:Page){
   if(to!==page)history.pushState(null,'','#'+to)
   go(to);window.scrollTo(0,0)
 }
 const back=useRef(()=>{})
 back.current=()=>isAdmin()?go(readPage()):exit()
 useEffect(()=>{
   const onBack=()=>back.current()
   window.addEventListener('popstate',onBack)
   return ()=>window.removeEventListener('popstate',onBack)
 },[])
 function player(hash=''){
   history.pushState(null,'',hash||location.pathname);window.scrollTo(0,0);exit()
 }
 const current:Tab=page==='admin-game'||page==='admin-create'?'admin-games':page
 const create=<button className="primary" onClick={()=>visit('admin-create')}>{saved?'Continue draft':'+ Create game'}</button>
 return <div className="platform admin">
  <header>
   <button className="brand" onClick={()=>visit('admin')} aria-label="Admin dashboard"><Icon/></button>
   <nav aria-label="Admin">{(Object.keys(tabs) as Tab[]).map(to=><button key={to} aria-current={current===to?'page':undefined} onClick={()=>visit(to)}>{tabs[to]}</button>)}</nav>
   <Account name="Admin" status="Demo preview" image="/brand/favicon.png" items={[{text:'View as player',go:()=>player()}]}/>
  </header>
  <main className="page">
   <p className="demo"><strong>Demo preview.</strong> There is no sign-in, so this area holds no player data and changes nothing on the server.</p>
   {error&&<div role="alert">The mission list could not be loaded. <button onClick={load}>Retry</button></div>}
   {!mission&&!error&&<div className="wait" role="status">Loading missions…</div>}
   {page==='admin'&&<Dashboard mission={mission} create={create} manage={()=>visit('admin-game')}/>}
   {page==='admin-games'&&<Games mission={mission} saved={saved} create={create} manage={()=>visit('admin-game')} edit={()=>visit('admin-create')}/>}
   {page==='admin-game'&&mission&&<Game mission={mission} back={()=>visit('admin-games')} preview={()=>player('#mission')}/>}
   {page==='admin-create'&&mission&&<Create mission={mission} draft={draft} change={setDraft} saved={saved} keep={d=>{
     const ok=saveDraft(d)
     if(ok){setSaved(d);setDraft(d??blank)}
     return ok
   }}/>}
   {page==='admin-accounts'&&<Accounts/>}
   {page==='admin-orgs'&&<Organisations/>}
  </main>
  <Footer/>
 </div>
}

function Head({title,children}:{title:string;children?:ReactNode}){
 return <div className="row between head"><h1>{title}</h1>{children&&<div className="row">{children}</div>}</div>
}
function Dashboard({mission,create,manage}:{mission?:Mission;create:ReactNode;manage:()=>void}){
 const stats=[['–','Active players'],['–','Sessions this week'],['–','Completion rate'],[mission?'1':'–','Live game']]
 return <>
  <Head title="Dashboard">{create}</Head>
  <dl className="stats four">{stats.map(([value,name])=><div className="panel" key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
  <p className="hint">A dash means the server does not provide group totals yet.</p>
  <div className="split">
   <section className="panel"><h2>Sessions this week</h2><p className="hint">Example shape, not real data</p>
    <div className="bars" aria-hidden>{week.map(([day,size])=><div key={day}><i style={{height:size+'%'}}/><span>{day}</span></div>)}</div></section>
   <section className="panel"><h2>Before Admin goes live</h2>
    <ul className="todo"><li>Sign-in, with roles checked by the server</li><li>Group totals with no personal data</li><li>Saving and publishing games on the server</li></ul></section>
  </div>
  {mission&&<section className="panel owned"><Art/><div className="stack"><h2>{episode}</h2><p>● Live. The featured game on Discover.</p><div className="row"><button className="quiet" onClick={manage}>View game</button></div></div></section>}
 </>
}
function Games({mission,saved,create,manage,edit}:{mission?:Mission;saved:Draft|null;create:ReactNode;manage:()=>void;edit:()=>void}){
 return <>
  <Head title="Your games">{create}</Head>
  <div className="tiles games">
   {mission&&<article className="stack"><Art/><h2>{episode}</h2><p>● Live, up to {mission.maxTurns} turns</p><button className="primary" onClick={manage}>View game</button></article>}
   {saved?<article className="stack"><div className="noArt"><Icon/></div><h2>{saved.title.trim()||'Untitled draft'}</h2><p>◐ Draft, saved in this tab only</p><button className="quiet" onClick={edit}>Edit draft</button></article>
    :<div className="blank"><p>No drafts. Create a game to see it here.</p></div>}
  </div>
 </>
}
function Game({mission,back,preview}:{mission:Mission;back:()=>void;preview:()=>void}){
 return <div className="mission">
  <button className="link" onClick={back}>← Games</button>
  <Art/>
  <div className="columns">
   <div className="stack"><small>{label}</small><h1>{episode}</h1><p className="lead">{synopsis}</p>
    <h2>Player objective</h2><p>{objective}</p><h2>What happened</h2><p>{mission.context}</p><h2>Skills in play</h2><Skills mission={mission}/></div>
   <aside className="panel stack">
    <dl><div><dt>Status</dt><dd>● Live</dd></div><div><dt>Character</dt><dd>{mission.characterName}</dd></div><div><dt>Turn limit</dt><dd>{mission.maxTurns}</dd></div><div><dt>Sessions played</dt><dd>Not measured</dd></div></dl>
    <button className="primary" onClick={preview}>View as player</button>
    <p className="hint">Read only. This game is built into the server.</p>
   </aside>
  </div>
 </div>
}
type Key=Exclude<keyof Draft,'skills'>
function Create({mission,draft,change,saved,keep}:{mission:Mission;draft:Draft;change:(d:Draft)=>void;saved:Draft|null;keep:(d:Draft|null)=>boolean}){
 const [failed,setFailed]=useState(false)
 const [asking,ask]=useState(false)
 const gaps=missing(draft)
 const clean=JSON.stringify(draft)===JSON.stringify(saved??blank)
 const store=(d:Draft|null)=>{setFailed(!keep(d));ask(false)}
 const bind=(key:Key)=>({id:'game-'+key,'aria-describedby':'game-'+key+'-hint',value:draft[key],onChange:(e:{target:{value:string}})=>change({...draft,[key]:e.target.value})})
 const field=(key:Key,name:string,hint:string,control:ReactNode)=><div className="field"><label htmlFor={'game-'+key}>{name}</label><span id={'game-'+key+'-hint'}>{hint}</span>{control}</div>
 return <>
  <Head title={saved?'Edit draft':'Create a game'}>
   {saved&&(asking?<><button className="quiet" onClick={()=>ask(false)}>Keep draft</button><button className="quiet warn" onClick={()=>store(null)}>Yes, discard</button></>
    :<button className="quiet" onClick={()=>ask(true)}>Discard draft</button>)}
   <button className="primary" disabled={clean} onClick={()=>store(draft)}>Save draft</button>
  </Head>
  <p className="hint" role="status">{failed?'The draft could not be saved. This browser blocks storage.':clean?saved?'Draft saved in this browser tab.':'Drafts are kept in this browser tab only.':'Unsaved changes.'}</p>
  <div className="editor">
   <form className="stack" onSubmit={e=>{e.preventDefault();if(!clean)store(draft)}}>
    <section className="panel"><h2><i aria-hidden>1</i>The story</h2>
     <div className="pair">{field('title','Game title','Short and memorable',<input {...bind('title')} maxLength={80} placeholder="The Deadline"/>)}
      {field('category','Category','Shown on the game card',<select {...bind('category')}><option>Workplace conflict</option><option>Feedback</option><option>Teamwork</option></select>)}</div>
     {field('story','What happened','What the player reads before starting',<textarea {...bind('story')} rows={3} maxLength={1000} placeholder="Your teammate missed a delivery…"/>)}
     {field('objective','Player objective','One clear goal',<input {...bind('objective')} maxLength={200} placeholder="Agree on a new plan together"/>)}</section>
    <section className="panel"><h2><i aria-hidden>2</i>The character</h2>
     <div className="pair">{field('name','Name','Who the player talks to',<input {...bind('name')} maxLength={60} placeholder="Sara"/>)}
      {field('mood','Starting mood','Sets the first frustration level',<select {...bind('mood')}><option>Calm</option><option>Annoyed</option><option>Angry</option></select>)}</div>
     {field('personality','Personality and motivation','How they react, and what they want',<textarea {...bind('personality')} rows={3} maxLength={1000} placeholder="Direct, under pressure, wants recognition…"/>)}</section>
    <section className="panel"><h2><i aria-hidden>3</i>Skills and rules</h2>
     <fieldset><legend>Skills in play</legend>{mission.skills.map(({skillName:k})=><label className="chip" key={k}><input type="checkbox" checked={draft.skills.includes(k)} onChange={e=>change({...draft,skills:e.target.checked?[...draft.skills,k]:draft.skills.filter(x=>x!==k)})}/>{k}</label>)}</fieldset>
     {field('behaviour','Observable behaviour','What the player must be seen doing',<textarea {...bind('behaviour')} rows={3} maxLength={1000} placeholder="Asks how the other person experienced it"/>)}
     <div className="pair">{field('turns','Turn limit','Messages the player can send, 1 to 20',<input {...bind('turns')} type="number" min={1} max={20}/>)}
      {field('event','Surprise event at turn 4','Optional twist',<input {...bind('event')} maxLength={200} placeholder="The client moves the deadline"/>)}</div></section>
   </form>
   <aside className="panel stack">
    <h2>Player preview</h2><div className="noArt"><Icon/></div>
    <small>{draft.category}</small><strong className="title">{draft.title.trim()||'Game title'}</strong><p>{draft.story.trim()||'The story appears here as you type.'}</p>
    <h2>Before publishing</h2>
    <ul className="todo"><li className={gaps.length?'':'done'}>Required fields complete{gaps.length>0&&<span> Missing: {gaps.join(', ')}.</span>}</li><li>Test session played</li><li>Content reviewed by a person</li></ul>
    <button disabled aria-describedby="publish-why">Publish unavailable</button>
    <p className="hint" id="publish-why">The server runs one built-in game and cannot test or publish new ones yet.</p>
   </aside>
  </div>
 </>
}
function Table({head,rows}:{head:string[];rows:string[][]}){
 return <section className="panel"><p className="hint">Example rows, not real data</p>
  <table><thead><tr>{head.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
   <tbody>{rows.map(row=><tr key={row[0]}>{row.map((cell,i)=>i?<td key={i}>{cell}</td>:<th key={i} scope="row">{cell}</th>)}</tr>)}</tbody></table></section>
}
function Accounts(){
 return <>
  <Head title="Accounts"/>
  <section className="panel private"><h2>Learner content is private</h2><p>Admins cannot open conversations, scores, evidence or Skills Passports.</p></section>
  <Table head={['Account','Role','Status']} rows={[['learner01@example.com','Learner','● Active'],['teacher@example.com','Educator','● Active'],['learner02@example.com','Learner','○ Invited'],['editor@example.com','Game editor','■ Suspended']]}/>
  <p className="hint">Inviting, suspending and restoring accounts will need sign-in. UNSEEN has no accounts yet.</p>
  <div className="split even">
   <section className="panel"><h2>Planned roles</h2><dl className="roles"><div><dt>Super admin</dt><dd>Admins, organisations and audit log</dd></div><div><dt>Admin</dt><dd>Accounts</dd></div><div><dt>Game editor</dt><dd>Games only</dd></div><div><dt>Educator</dt><dd>Only what a learner chooses to share</dd></div></dl></section>
   <section className="panel"><h2>Audit log</h2><p>Nothing is recorded yet. Every admin action will be listed here once accounts exist.</p></section>
  </div>
 </>
}
function Organisations(){
 return <>
  <Head title="Organisations"/>
  <Table head={['Organisation','Type','Status']} rows={[['Example school','School','◐ Pilot idea'],['Example training centre','Training','○ Not contacted'],['Example company','Company','○ Not contacted']]}/>
  <p className="hint">Adding an organisation will need sign-in and storage on the server.</p>
  <div className="split even">
   <section className="panel"><h2>What an organisation gets</h2><p>Access to chosen games and group totals. A learner’s report only if that learner shares it.</p></section>
   <section className="panel"><h2>Plans (idea, not validated)</h2><dl className="roles"><div><dt>Pilot</dt><dd>Free trial group</dd></div><div><dt>School</dt><dd>Paid by seat</dd></div><div><dt>Custom</dt><dd>A game built for the organisation</dd></div></dl></section>
  </div>
 </>
}
