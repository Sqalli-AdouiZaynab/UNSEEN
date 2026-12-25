import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {blank,missing,readDraft,saveDraft} from '../src/services/draft.ts'

const store=new Map()
globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
const full={...blank,title:'T',story:'S',objective:'O',name:'N',personality:'P',behaviour:'B',skills:['Empathy']}

test('a draft survives a reload and can be discarded',()=>{
 assert.equal(readDraft(),null)
 saveDraft(full);assert.deepEqual(readDraft(),full)
 saveDraft(null);assert.equal(readDraft(),null)
})
test('damaged drafts are ignored',()=>{
 for(const bad of ['{','"text"','{"title":5}','{"skills":"no"}']){store.set('unseen-admin-draft',bad);assert.equal(readDraft(),null)}
})
test('required fields are listed until complete',()=>{
 assert.equal(missing(blank).length,7)
 assert.deepEqual(missing(full),[])
 for(const turns of ['','0','2.5','21'])assert.deepEqual(missing({...full,turns}),['Turn limit from 1 to 20'])
})
test('the Admin area only ever requests the mission list',()=>{
 const source=readFileSync(new URL('../src/components/Admin.tsx',import.meta.url),'utf8')
 assert.deepEqual([...new Set(source.match(/api\.\w+/g))],['api.missions'])
 assert.doesNotMatch(source,/services\/history|fetch\(|unseen-sessions/)
})
