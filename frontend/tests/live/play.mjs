// Opt in explicitly. This creates one real in-memory session through the Vite proxy.
import assert from 'node:assert/strict'
import {matchesSession} from '../../src/services/game.ts'

const origin = 'http://127.0.0.1:5173'
async function request(path, method='GET', content) {
  const response = await fetch(origin+'/api/'+path, {
    method,
    headers: content ? {'Content-Type':'application/json'} : {},
    body: content ? JSON.stringify({content}) : undefined,
    signal: AbortSignal.timeout(path.endsWith('/report') ? 330000 : content ? 150000 : 15000)
  })
  const status = path === 'sessions' ? 201 : 200
  assert.equal(response.status,status,method+' '+path+' returned '+response.status)
  return response.json()
}

// Only learner inputs are scripted. All character lines, consequences and feedback come from Spring.
const inputs = [
  'I sent my part two days late without warning you. I am sorry. What did that mean for your weekend?',
  'You lost your weekend covering my work and then I got the credit. That sounds exhausting and unfair. What else should I understand?',
  'I should have spoken up this morning. May I explain to our manager today that you finished the proposal?',
  'I will send the correction and copy you. How would you prefer we flag delays to one another next time?',
  'For tomorrow I can own the revisions and send you a draft by five. Which part would you like to review?',
  'Can we agree on a short check-in at four? I will flag any risk immediately and ask our manager for help if needed.',
  'I will handle the final edits and submission so you can leave on time. Does that address your concern?',
  'I will write down our agreed tasks and deadlines now and make sure your contribution is recognised.'
]

const [mission] = await request('missions')
assert.equal(mission.id,'workplace-conflict')
let s = await request('sessions','POST')
assert.equal(s.missionId,mission.id)
assert.equal(s.status,'IN_PROGRESS')
assert.equal(s.turnCount,0)
assert.equal(s.surpriseEvent,null)
const path = 'sessions/'+s.id
console.log('Open this local session to inspect the result:',origin+'/#'+s.id)
for (const [i,input] of inputs.entries()) {
  const next = await request(path+'/messages','POST',input)
  assert.equal(next.id,s.id)
  assert.equal(next.turnCount,i+1)
  assert.equal(next.messages.length,s.messages.length+2)
  assert.equal(next.messages.at(-2).speaker,'LEARNER')
  assert.equal(next.messages.at(-2).content,input)
  assert.equal(next.messages.at(-1).speaker,'CHARACTER')
  assert.ok(next.messages.at(-1).content.trim())
  for (const key of ['trust','frustration']) {
    assert.ok(Number.isInteger(next[key]) && next[key]>=0 && next[key]<=5)
    assert.ok(Math.abs(next[key]-s[key])<=1)
  }
  assert.equal(Boolean(next.surpriseEvent),next.turnCount>=4)
  if(s.surpriseEvent) assert.equal(next.surpriseEvent,s.surpriseEvent)
  s=next
  console.log('Turn',s.turnCount,'Trust',s.trust,'Frustration',s.frustration,'Alex:',s.messages.at(-1).content)
  if(s.status==='FINISHED') break
}
assert.equal(s.status,'FINISHED')
assert.ok(s.turnCount>=5 && s.turnCount<=mission.maxTurns)
assert.ok(['RESOLVED','ESCALATED','UNRESOLVED'].includes(s.ending))
assert.deepEqual(await request(path),s)
const report = await request(path+'/report')
assert.ok(matchesSession(s,report))
assert.deepEqual(report.assessments.map(a=>a.rubricId).sort(),mission.skills.map(a=>a.rubricId).sort())
assert.ok(report.assessments.some(a=>a.score!==null),'No scored evidence to verify')
assert.deepEqual(await request(path+'/report'),report)
console.log('All five routes passed.',s.ending,report.assessments.length,'skills. Open the session link and select View skills passport.')
