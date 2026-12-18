import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { createApp } from './app.js'
import { openDatabase } from './database.js'
import { createClient } from '@libsql/client'
import { prepareHostedDatabase } from './hostedDatabase.js'
import { deliveryWindows, totals } from './rules.js'

test('minimum and free-delivery thresholds use discounted merchandise', () => {
  assert.equal(totals(499).meetsMinimum, false)
  assert.equal(totals(500).meetsMinimum, true)
  assert.equal(totals(550, 10).meetsMinimum, false)
  assert.equal(totals(1500).delivery, 60)
  assert.equal(totals(1501).delivery, 0)
  assert.equal(totals(1666, 10).delivery, 60)
})

test('Dhaka slots accept the exact cutoff and end by 10 PM', () => {
  const before = deliveryWindows(Date.parse('2026-12-18T13:00:00Z'))
  assert.deepEqual(before[0], { id: '2026-12-18T15:00:00.000Z', end: '2026-12-18T16:00:00.000Z' })
  const after = deliveryWindows(Date.parse('2026-12-18T13:00:00.001Z'))
  assert.equal(after[0].id, '2026-12-19T03:00:00.000Z')
})

async function checkOrderApi(t, db) {
  const fakeUpstream = async (path, options) => {
    if (path === '/auth/login') {
      const { username } = JSON.parse(options.body)
      return Response.json({ id: username === 'first' ? 1 : 2, firstName: username, accessToken: 'fixture' })
    }
    return Response.json({ products: [
      { id: 1, title: 'Rice', price: 5, stock: 20, tags: ['grains'] },
      { id: 2, title: 'Eggs', price: 4.5, stock: 20 },
    ] })
  }
  const server = createApp(db, {
    fetchUpstream: fakeUpstream,
    snapshot: [{ id: 1, description: 'A bag of pantry rice.' }],
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close(); db.close() })
  const base = `http://127.0.0.1:${server.address().port}/api`
  const request = (path, cookie, body) => fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body && JSON.stringify(body),
  })

  const matches = await (await request('/products?q=RICE%20grains')).json()
  assert.deepEqual(matches.map(product => product.id), [1])
  assert.equal(matches[0].price, 600)
  assert.equal(matches[0].description, 'A bag of pantry rice.')
  assert.deepEqual(await (await request('/products?q=unavailable')).json(), [])
  assert.equal((await request('/products?q=rice&q=eggs')).status, 400)

  assert.equal((await request('/orders')).status, 401)
  const login = await request('/login', null, { username: 'first', password: 'example' })
  const firstCookie = login.headers.get('set-cookie').split(';')[0]
  const otherLogin = await request('/login', null, { username: 'second', password: 'example' })
  const otherCookie = otherLogin.headers.get('set-cookie').split(';')[0]
  const [slot] = await (await request('/slots')).json()
  const payload = { items: [{ id: 1, quantity: 1 }], address: 'House 3, Dhanmondi, Dhaka', slotId: slot.id, requestId: randomUUID() }

  const quote = await (await request('/coupons/validate', null, { items: payload.items, code: 'fresh10' })).json()
  assert.equal(quote.total, 600)
  assert.equal((await request('/orders', firstCookie, { ...payload, slotId: 'expired' })).status, 409)
  assert.equal((await request('/orders', firstCookie, { ...payload, items: [{ id: 2, quantity: 1 }], code: 'FRESH10' })).status, 422)
  const outdated = await request('/orders', firstCookie, { ...payload, expectedTotal: 999 })
  assert.equal(outdated.status, 409)
  assert.equal((await outdated.json()).code, 'PRICE_CHANGED')
  const discountedBelowMinimum = await request('/orders', firstCookie, {
    ...payload, items: [{ id: 2, quantity: 1 }], code: 'FRESH10', expectedTotal: 600,
  })
  assert.equal(discountedBelowMinimum.status, 409)
  assert.equal((await discountedBelowMinimum.json()).code, 'PRICE_CHANGED')

  const parallel = await Promise.all(Array.from({ length: 4 }, () =>
    request('/orders', firstCookie, { ...payload, requestId: randomUUID() })))
  assert.deepEqual(parallel.map(response => response.status).sort(), [201, 201, 201, 409])
  const [nextSlot] = (await (await request('/slots')).json()).filter(window => window.available)
  const orderPayload = { ...payload, slotId: nextSlot.id }
  const invalidReference = await request('/orders', firstCookie, { ...orderPayload, requestId: '-'.repeat(36) })
  assert.equal(invalidReference.status, 400)
  const created = await request('/orders', firstCookie, orderPayload)
  const retry = await request('/orders', firstCookie, orderPayload)
  assert.equal(created.status, 201)
  assert.equal(retry.status, 200)
  assert.equal((await created.json()).id, (await retry.json()).id)
  assert.equal((await (await request('/orders', firstCookie)).json()).length, 4)
  assert.deepEqual(await (await request('/orders', otherCookie)).json(), [])
}

test('order and catalog rules hold with local SQLite', t => checkOrderApi(t, openDatabase(':memory:')))

test('order and catalog rules hold through the libSQL adapter', async t => {
  const db = await prepareHostedDatabase(createClient({ url: 'file::memory:' }))
  await checkOrderApi(t, db)
})
