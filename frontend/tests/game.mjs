import test from 'node:test'
import assert from 'node:assert/strict'
import {evidence,validTurn,revealEvent} from '../src/services/game.ts'
test('Evidence includes only referenced learner messages',()=>{
 const lines=[{id:'a',speaker:'CHARACTER'},{id:'b',speaker:'LEARNER'},{id:'c',speaker:'LEARNER'}]
 assert.deepEqual(evidence(lines,['a','b','missing']),[lines[1]])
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
