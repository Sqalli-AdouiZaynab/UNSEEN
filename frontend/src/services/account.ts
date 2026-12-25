export type Kind='individual'|'organization'
export type Mode='create'|'signin'
export type Field='name'|'org'|'email'|'password'|'need'
export type Values=Record<Field,string>
export const empty:Values={name:'',org:'',email:'',password:'',need:''}

// Add the team's address here to let organizations prepare an email.
export const contactEmail=''

type View={title:string;action:string;heading:string;text:string;other:string;fields:Field[]}
export const views:Record<Kind,Record<Mode,View>>={
 individual:{
  create:{title:'Create your account',action:'Continue',heading:'Your first account starts here.',text:'Pick a name, meet Alex and play your first mission. Mistakes are welcome: this is where you practise.',other:'I already have an account',fields:['name','email','password']},
  signin:{title:'Welcome back',action:'Sign in',heading:'Good to see you again.',text:'Your next conversation with Alex is waiting.',other:'Create an account',fields:['email','password']}
 },
 organization:{
  create:{title:'Contact us',action:'Prepare my email',heading:'Bring UNSEEN to your people.',text:'For schools and companies: tell us about your learners or teams, and we will discuss a personalised environment with you.',other:'My organization already has access',fields:['org','email','need']},
  signin:{title:'Organization sign in',action:'Sign in',heading:'Your organization’s space.',text:'Use the access your organization received from us.',other:'New organization? Contact us',fields:['email','password']}
 }
}
export function check(fields:Field[],mode:Mode,v:Values){
 const errors:Partial<Values>={}
 const required:Values={name:'Enter a display name.',org:'Enter your organization name.',email:'Enter your email address.',password:'Enter a password.',need:'Tell us what you need.'}
 for(const f of fields)if(!v[f].trim())errors[f]=required[f]
 if(fields.includes('email')&&!errors.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()))errors.email='Enter an email address like you@example.com.'
 if(fields.includes('password')&&!errors.password&&mode==='create'&&v.password.length<8)errors.password='Use at least 8 characters.'
 return errors
}
export function mailto(to:string,v:Values){
 return 'mailto:'+to+'?subject='+encodeURIComponent('UNSEEN for '+v.org.trim())+'&body='+encodeURIComponent(v.need.trim()+'\n\n'+v.email.trim())
}
