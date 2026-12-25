import test from 'node:test'
import assert from 'node:assert/strict'
import {act,evidence,validTurn,revealEvent,matchesSession} from '../src/services/game.ts'
import {offers,deskDraft,reaction,posture} from '../src/services/story.ts'

test('Only an audible speaker gestures, even through the surprise and ending',()=>{
 for(const shot of ['reply','message','ending','listen']){
   assert.equal(posture('Alex',shot,'You',true),'LISTENING')
   assert.equal(posture('You',shot,'You',true),'SPEAKING')
   assert.equal(posture('Alex',shot,'Alex',false),'SPEAKING')
   assert.equal(posture('You',shot,'Alex',false),'LISTENING')
 }
})
test('Thinking ends with a real reply, and reactions settle without speech',()=>{
 assert.equal(posture('Alex','listen',undefined,false),'THINKING')
 assert.equal(posture('You','compose',undefined,false),'THINKING')
 assert.equal(posture('Alex','reply',undefined,true),'REACTING')
 assert.equal(posture('Alex','reply',undefined,false),'IDLE')
})

test('Suggested player lines advance without disclosing the event early',()=>{
 const unique=new Set()
 for(let i=0;i<8;i++){
  const s=Object.freeze({turnCount:i,surpriseEvent:i>=4?'notification':null})
  const drafts=offers(s)
  assert.equal(drafts.length,3)
  for(const line of [...drafts.map(d=>d[1]),deskDraft(s)]){
   assert.ok(line.length>0&&line.length<160)
   if(i<4)assert.doesNotMatch(line,/tomorrow|revision/i)
  }
  drafts.forEach(d=>unique.add(d[1]))
 }
 assert.equal(unique.size,24)
})
test('A mixed or negative change never shows relief',()=>{
 const before={turnCount:1,trust:2,frustration:3}
 assert.equal(reaction({turnCount:2,trust:3,frustration:4},before),'guarded')
 assert.equal(reaction({turnCount:2,trust:1,frustration:2},before),'guarded')
 assert.equal(reaction({turnCount:2,trust:3,frustration:2},before),'relieved')
 assert.equal(reaction({turnCount:2,trust:2,frustration:3},before),'steady')
 assert.equal(reaction(before),'steady')
})
test('Act changes only on a real event and acknowledgement',()=>{
 assert.match(act({surpriseEvent:null},true),/^Act I ·/)
 assert.match(act({surpriseEvent:'event'},true),/^Act II ·/)
 assert.match(act({surpriseEvent:'event'},false),/^Act III ·/)
})
test('Evidence includes only referenced learner messages',()=>{
 const lines=[{id:'a',speaker:'CHARACTER'},{id:'b',speaker:'LEARNER'},{id:'c',speaker:'LEARNER'}]
 assert.deepEqual(evidence(lines,['a','b','missing']),[lines[1]])
})

test('The Passport rejects foreign, NPC, duplicate, missing and unscored citations',()=>{
 const session={id:'s',status:'FINISHED',ending:'RESOLVED',messages:[
   {id:'p',speaker:'LEARNER'},{id:'npc',speaker:'CHARACTER'}]}
 const entry={rubricId:'empathy',score:3,feedback:'Acknowledge the impact.',evidenceMessageIds:['p']}
 const valid=(...assessments)=>matchesSession(session,{sessionId:'s',ending:'RESOLVED',summary:'Assessment',assessments})
 assert.equal(valid(entry),true)
 for(const ids of [['foreign'],['npc'],['p','p'],[]])assert.equal(valid({...entry,evidenceMessageIds:ids}),false)
 assert.equal(valid({...entry,score:null}),false)
 assert.equal(valid({...entry,score:null,evidenceMessageIds:[]}),true)
 assert.equal(valid(entry,entry),false)
})
test('Turn boundaries and finished sessions',()=>{
 const s={status:'IN_PROGRESS'}
 assert.equal(validTurn(s,'  '),false)
 assert.equal(validTurn(s,'a'.repeat(1000)),true)
 assert.equal(validTurn(s,'a'.repeat(1001)),false)
 assert.equal(validTurn({status:'FINISHED'},'a'),false)
})
test('Reveal event only on transition from absent to present',()=>{
 const a={surpriseEvent:null}, b={surpriseEvent:'event'}
 assert.equal(revealEvent(a,a),false)
 assert.equal(revealEvent(a,b),true)
 assert.equal(revealEvent(b,b),false)
})
