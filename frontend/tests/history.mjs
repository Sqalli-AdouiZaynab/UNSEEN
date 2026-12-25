import test from 'node:test'
import assert from 'node:assert/strict'
import {readHistory,saveHistory,upsert} from '../src/services/history.ts'
import {skillStatus} from '../src/services/game.ts'

test('History keeps only session ids and survives unusable storage',()=>{
 const store=new Map()
 globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}
 assert.deepEqual(readHistory(),[])
 saveHistory([{id:'b',messages:[{content:'private'}]},{id:'a'}])
 assert.deepEqual(readHistory(),['b','a'])
 assert.doesNotMatch([...store.values()].join(),/private/)
 for(const bad of ['{','{"a":1}','[1,null]']){
  store.set('unseen-sessions',bad)
  assert.deepEqual(readHistory(),[])
 }
 globalThis.sessionStorage={getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}}
 assert.deepEqual(readHistory(),[])
 assert.doesNotThrow(()=>saveHistory([{id:'a'}]))
})
test('A new session is listed first and an updated one keeps its place',()=>{
 const list=upsert(upsert([],{id:'a',turnCount:0}),{id:'b',turnCount:0})
 assert.deepEqual(list.map(s=>s.id),['b','a'])
 assert.deepEqual(upsert(list,{id:'a',turnCount:1}),[{id:'b',turnCount:0},{id:'a',turnCount:1}])
})
test('Missing evidence is never shown as a low score',()=>{
 assert.equal(skillStatus()[0],'Not yet assessed')
 assert.equal(skillStatus({score:null})[0],'Insufficient evidence')
 assert.deepEqual([1,2,3,4,5].map(score=>skillStatus({score})[1]),['low','low','mid','good','good'])
})
