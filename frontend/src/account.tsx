import {useRef,useState,type FormEvent} from 'react'
import {createRoot} from 'react-dom/client'
import {Footer} from './components/Account'
import {Icon,Logo} from './components/Brand'
import {check,contactEmail,empty,mailto,views,type Field,type Kind,type Mode,type Values} from './services/account'
import './account.css'

const kinds:[Kind,string,string][]=[['individual','Individual','Practise on your own'],['organization','Organization','For schools and companies']]
const copy:Record<Field,[label:string,placeholder:string,autoComplete:string]>={
 name:['Display name','Enter your display name','nickname'],
 org:['Organization name','Enter your organization name','organization'],
 email:['Email','you@example.com','email'],
 password:['Password','Enter your password','current-password'],
 need:['What do you need?','For example: conflict practice for 30 first-year students','off']
}

// Nothing typed here is stored or sent: UNSEEN has no accounts yet.
function AccountPage(){
 const [kind,setKind]=useState<Kind>('individual')
 const [mode,setMode]=useState<Mode>('create')
 const [values,setValues]=useState(empty)
 const [errors,setErrors]=useState<Partial<Values>>({})
 const [result,setResult]=useState('')
 const [visible,show]=useState(false)
 const form=useRef<HTMLFormElement>(null)
 const view=views[kind][mode]
 const contact=kind==='organization'&&mode==='create'
 // Contacting us stays unavailable until an official address is set.
 const closed=contact&&!contactEmail
 function turn(k:Kind,m:Mode){
   setKind(k);setMode(m);setErrors({});setResult('');show(false)
   setValues(v=>({...v,password:''}))
 }
 function submit(e:FormEvent){
   e.preventDefault()
   if(closed)return
   const found=check(view.fields,mode,values)
   setErrors(found);setResult('')
   const first=view.fields.find(f=>found[f])
   if(first){(form.current?.elements.namedItem(first) as HTMLElement|null)?.focus();return}
   if(!contact)setResult('No account was created or checked. Nothing you typed was sent or saved.')
   else{location.href=mailto(contactEmail,values);setResult('Send the message from your email app.')}
 }
 return <>
  <header><a className="home" href="/" aria-label="UNSEEN home"><Logo/></a><a className="back" href="/"><span aria-hidden>←</span> Back to UNSEEN</a></header>
  <main>
   <section className="intro">
    <h2>{view.heading}</h2><p>{view.text}</p>
    <div className="scene"><img src="/office.jpg" width={1280} height={732} alt="The 3D office where your first mission happens"/>
      <p className="say"><b>Alex</b>“I lost my whole weekend.”</p><p className="say you"><b>You</b>“What was the hardest part?”</p></div>
    {kind==='organization'&&<div className="blank"><Icon/><p><strong>Your organization’s space</strong>Placeholder: preview not available yet</p></div>}
   </section>
   <section className="card" aria-labelledby="title">
    <fieldset className="kinds"><legend>Account type</legend>{kinds.map(([k,name,hint])=><label key={k}><input type="radio" name="kind" checked={kind===k} onChange={()=>turn(k,mode)}/><span><b>{name}</b><i>{hint}</i></span></label>)}</fieldset>
    <h1 id="title">{view.title}</h1>
    <p className="notice" id="notice"><b>Coming soon.</b> {contact?contactEmail?'This opens a draft in your email app.':'Our contact address is not set up yet, so this form cannot send a message.':'This demo does not create or check accounts. Please do not enter a real password.'}</p>
    <form ref={form} noValidate onSubmit={submit}>
     {view.fields.map(f=>{
       const [label,placeholder,auto]=copy[f]
       const isNew=f==='password'&&mode==='create'
       const props={id:f,name:f,placeholder,value:values[f],autoComplete:isNew?'new-password':auto,'aria-required':true,'aria-invalid':!!errors[f],
         'aria-describedby':[isNew&&'password-hint',errors[f]&&f+'-error'].filter(Boolean).join(' ')||undefined,
         onChange:(e:{target:{value:string}})=>{setValues({...values,[f]:e.target.value});setErrors({...errors,[f]:undefined});setResult('')}}
       return <div className="field" key={f}>
        <label htmlFor={f}>{f==='email'&&kind==='organization'?'Work email':label}</label>
        {f==='need'?<textarea {...props} rows={4} maxLength={1000}/>
         :f==='password'?<div className="secret"><input {...props} type={visible?'text':'password'}/><button type="button" aria-pressed={visible} aria-label="Show password" onClick={()=>show(!visible)}>{visible?'Hide':'Show'}</button></div>
         :<input {...props} type={f==='email'?'email':'text'} maxLength={f==='email'?254:80}/>}
        {isNew&&<span className="hint" id="password-hint">At least 8 characters</span>}
        {errors[f]&&<span className="error" id={f+'-error'}>{errors[f]}</span>}
       </div>})}
     <button className="go" disabled={closed} aria-describedby={closed?'notice':undefined}>{closed?'Email not available yet':view.action}</button>
     <p className="result" role="status">{result}</p>
    </form>
    <button type="button" className="other" onClick={()=>turn(kind,mode==='create'?'signin':'create')}>{view.other}</button>
   </section>
  </main>
  <Footer/>
 </>
}
createRoot(document.getElementById('root')!).render(<AccountPage/>)
