import test from 'node:test'
import assert from 'node:assert/strict'
import {api, ApiError} from '../src/services/api.ts'

test('All five routes send only the expected learner input and surface server errors', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    calls.push([path, init.method, init.body])
    assert.equal(init.cache, 'no-store')
    if (init.body) assert.equal(init.headers['Content-Type'], 'application/json')
    return Response.json({detail:'Service unavailable'}, {status:503})
  })
  for (const request of [
    () => api.missions(), () => api.start(), () => api.read('a/b'),
    () => api.send('a/b','test'), () => api.report('a/b')
  ]) {
    await assert.rejects(request, e => e instanceof ApiError && e.status===503 && e.message==='Service unavailable')
  }
  assert.deepEqual(calls,[
    ['/api/missions','GET',undefined],
    ['/api/sessions','POST',undefined],
    ['/api/sessions/a%2Fb','GET',undefined],
    ['/api/sessions/a%2Fb/messages','POST','{"content":"test"}'],
    ['/api/sessions/a%2Fb/report','GET',undefined]
  ])
})

test('A lost connection never automatically resends a turn', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('offline') })
  await assert.rejects(api.send('id','test'), /offline/)
  assert.equal(fetch.mock.callCount(), 1)
})
