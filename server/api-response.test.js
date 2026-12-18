import assert from 'node:assert/strict'
import test from 'node:test'
import { api } from '../src/api.js'

test('hosting error pages become readable customer messages', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('The page could not be found', { status: 404 }))
  await assert.rejects(api('/products'), {
    status: 502,
    message: 'We couldn’t load groceries. Try again in a moment.',
  })
})

test('the API preserves a valid sign-in error', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(
    { message: 'Username or password is incorrect.' }, { status: 401 },
  ))
  await assert.rejects(api('/login', {}), {
    status: 401,
    message: 'Username or password is incorrect.',
  })
})
