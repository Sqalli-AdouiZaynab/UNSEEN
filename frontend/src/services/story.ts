import type {Session} from '../types/game.ts'

type Beat=Pick<Session,'turnCount'|'surpriseEvent'|'frustration'|'trust'>
type Offer=[intent:string,draft:string]
export type Shot='opening'|'desk'|'message'|'listen'|'reply'|'compose'|'ending'
export type Reaction='guarded'|'relieved'|'steady'

export function reaction(s:Beat, prev?:Beat):Reaction {
 if(!prev || prev.turnCount+1!==s.turnCount)return 'steady'
 if(s.frustration>prev.frustration||s.trust<prev.trust)return 'guarded'
 if(s.frustration<prev.frustration||s.trust>prev.trust)return 'relieved'
 return 'steady'
}

export function posture(who:'Alex'|'You',shot:Shot,speaker:'Alex'|'You'|undefined,reacting:boolean){
 if(speaker)return speaker===who?'SPEAKING':'LISTENING'
 if(shot==='listen')return who==='Alex'?'THINKING':'LISTENING'
 if(shot==='compose')return who==='You'?'THINKING':'LISTENING'
 if(reacting&&shot!=='opening'&&shot!=='desk')return 'REACTING'
 return 'IDLE'
}

// A thought can be spoken directly or opened as an editable draft.
export function offers(s:Beat):Offer[]{
 const n=s.turnCount
 if(s.surpriseEvent){
   const after:Offer[][]=[
    [['Split the revision','I can take the first pass tonight. What part would you prefer to review?'],['Push back','Can we ask the manager which changes absolutely need to be ready tomorrow?'],['Hold the line','This is your proposal now. I think you should handle the revision.']],
    [['Set a checkpoint','I can have a draft by five. Could we check in then and flag any gaps?'],['Protect the evening','You already gave up your weekend. I can cover the final edits tonight.'],['Question the plan','What would make this plan difficult for you?']],
    [['Share the credit','I’ll explain who did what when I send the revision to our manager.'],['Ask for a boundary','What would you need from me to trust that I’ll deliver this time?'],['Keep it private','I’d rather we leave the manager out of what happened.']],
    [['Make a commitment','I’ll send the first draft by five and flag any delay right away. Can we agree on that?'],['Ask for agreement','What can we both commit to before we leave this desk?'],['End the discussion','Let’s leave it there. I’m going back to my own work.']]
   ]
   return after[Math.max(0,Math.min(3,n-4))]
 }
 const before:Offer[][]=[
  [['Own the delay','I sent my section two days late without warning you. I’m sorry. What did that cost you?'],['Hear Alex out','What happened after you realised my section would be late?'],['Defend yourself','I didn’t ask you to work all weekend. Why didn’t you call me?']],
  [['Acknowledge the cost','You lost your weekend covering my work, then I got the credit. That was unfair.'],['Talk about the praise','How did it feel when the manager only mentioned me?'],['Explain your side','I thought we could still finish on time. I should have checked with you.']],
  [['Correct the record','I’ll tell our manager today that you finished the proposal. Would you like to be there?'],['Ask what matters','What would help you feel your work was recognised?'],['Move past it','We made the deadline. Can we just move on?']],
  [['Change the handoff','Next time I’ll flag a delay the moment I see it. How should we check in?'],['Agree on credit','Let’s send a joint update listing what each of us contributed.'],['Leave it alone','I’d rather not bring this up with our manager.']]
 ]
 return before[Math.min(n,3)]
}
export function deskDraft(s:Beat){
 if(s.surpriseEvent)return 'Let’s mark the changes together. I’ll revise my section and send you a draft today.'
 if(s.turnCount===0)return 'Looking at the proposal, I can see you had to finish my section. I should have warned you.'
 return 'Can you walk me through the parts you had to finish so I can give you proper credit?'
}
