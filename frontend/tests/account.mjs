import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {check,empty,mailto,views} from '../src/services/account.ts'

test('each account type asks only for its own fields',()=>{
 assert.deepEqual(views.individual.create.fields,['name','email','password'])
 assert.deepEqual(views.individual.signin.fields,['email','password'])
 assert.deepEqual(views.organization.create.fields,['org','email','need'])
 assert.deepEqual(views.organization.signin.fields,['email','password'])
})
test('fields are checked before anything happens',()=>{
 const f=views.individual.create.fields
 assert.deepEqual(Object.keys(check(f,'create',{...empty,name:'  '})),f)
 assert.deepEqual(Object.keys(check(f,'create',{...empty,name:'A',email:'a@b',password:'short'})),['email','password'])
 assert.deepEqual(check(f,'create',{...empty,name:'A',email:'a@b.co',password:'12345678'}),{})
 assert.deepEqual(check(['email','password'],'signin',{...empty,email:'a@b.co',password:'short'}),{})
})
test('an organization email is safely encoded',()=>{
 assert.equal(mailto('team@example.com',{...empty,org:'A & B',email:'a@b.co',need:'Hi?'}),'mailto:team@example.com?subject=UNSEEN%20for%20A%20%26%20B&body=Hi%3F%0A%0Aa%40b.co')
})
test('the account page never stores or sends what is typed',()=>{
 const source=readFileSync(new URL('../src/account.tsx',import.meta.url),'utf8')
 assert.doesNotMatch(source,/fetch\(|sessionStorage|localStorage|cookie|services\/api/)
})
