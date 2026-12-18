import express from 'express'
import { createHash, randomBytes } from 'node:crypto'
import { createCatalog } from './catalog.js'
import { maxSearchLength, searchProducts } from './productSearch.js'
import { deliveryWindows, maxQuantity, minimumOrder, totals } from './rules.js'

const slotCapacity = 3
const sessionAge = 7 * 24 * 60 * 60 * 1000
const cookieOptions = { httpOnly: true, sameSite: 'strict', path: '/api' }
const hashToken = token => createHash('sha256').update(token).digest('hex')
const fail = (status, message, code) => Object.assign(new Error(message), { status, code, userFacing: true })
const displayOrder = row => ({ id: row.id, createdAt: row.created_at, ...JSON.parse(row.details) })

export function createApp(db, { fetchUpstream, snapshot = [], secureCookies = false }) {
  const app = express()
  app.disable('x-powered-by')
  app.use('/api', express.json({ limit: '24kb' }))
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  const getCatalog = createCatalog(db, fetchUpstream, snapshot)
  const bundledProducts = new Map(snapshot.map(product => [product.id, product]))
  const session = db?.prepare('SELECT user_id, first_name FROM sessions WHERE token_hash = ? AND expires_at > ?')
  const coupon = db?.prepare('SELECT percent FROM coupons WHERE code = ?')
  const countBookings = db?.prepare('SELECT slot_id, COUNT(*) AS count FROM orders WHERE slot_id >= ? GROUP BY slot_id')
  const previousOrder = db?.prepare('SELECT * FROM orders WHERE user_id = ? AND request_id = ?')
  const insertOrder = db?.prepare(`
    INSERT INTO orders (user_id, request_id, slot_id, created_at, details)
    SELECT ?, ?, ?, ?, ?
    WHERE julianday(?) >= julianday('now', '+2 hours')
      AND (SELECT COUNT(*) FROM orders WHERE slot_id = ?) < ?
    ON CONFLICT (user_id, request_id) DO NOTHING
    RETURNING *
  `)

  function tokenOf(req) {
    return /(?:^|;\s*)basket_session=([\da-f]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1]
  }

  async function requireUser(req, _res, next) {
    const token = tokenOf(req)
    if (!token) throw fail(401, 'Sign in to continue.')
    if (!session) throw fail(503, 'We couldn’t check your sign-in. Please try again shortly.')
    const user = await session.get(hashToken(token), Date.now())
    if (!user) throw fail(401, 'Sign in to continue.')
    req.user = user
    next()
  }

  async function quote(body) {
    const { items, code = '' } = body ?? {}
    if (!Array.isArray(items) || items.length < 1 || items.length > 60 || typeof code !== 'string' || code.length > 32) {
      throw fail(400, 'Check your cart and coupon code.')
    }
    const catalog = new Map((await getCatalog()).map(product => [product.id, product]))
    const ids = new Set()
    const lines = items.map(item => {
      const product = catalog.get(item?.id)
      const quantity = item?.quantity
      if (!product || ids.has(item.id) || !Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) {
        throw fail(400, 'One or more cart items are invalid.')
      }
      if (quantity > product.stock) throw fail(409, `Only ${product.stock} available for ${product.title}.`)
      ids.add(item.id)
      return { id: product.id, title: product.title, price: product.price, quantity }
    })
    const normalizedCode = code.trim().toUpperCase()
    if (normalizedCode && !coupon) throw fail(503, 'We couldn’t check that coupon. Please try again shortly.')
    const offer = normalizedCode && await coupon.get(normalizedCode)
    if (normalizedCode && !offer) throw fail(422, 'This coupon code is unavailable.')
    const subtotal = lines.reduce((total, item) => total + item.price * item.quantity, 0)
    return { lines, code: normalizedCode, percent: offer?.percent ?? 0, ...totals(subtotal, offer?.percent) }
  }

  app.get('/api/products', async (req, res) => {
    const { q = '' } = req.query
    if (typeof q !== 'string' || q.length > maxSearchLength) {
      throw fail(400, 'Enter a search of up to ' + maxSearchLength + ' characters.')
    }
    const catalog = searchProducts(await getCatalog(), q)
    res.json(catalog.map(product => ({
      ...product,
      description: product.description || bundledProducts.get(product.id)?.description || '',
      thumbnail: product.thumbnail && bundledProducts.get(product.id)?.thumbnail === product.thumbnail
        ? '/images/' + product.id + '.webp' : product.thumbnail,
    })))
  })

  app.post('/api/login', async (req, res) => {
    const { username, password } = req.body ?? {}
    if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password || username.length > 100 || password.length > 200) {
      throw fail(400, 'Enter your username and password.')
    }
    if (!db) throw fail(503, 'Sign-in is temporarily unavailable. Please try again shortly.')
    let response
    try {
      response = await fetchUpstream('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })
    } catch {
      throw fail(503, 'The sign-in service is temporarily unavailable. Please try again.')
    }
    if ([400, 401, 403].includes(response.status)) throw fail(401, 'Username or password is incorrect.')
    if (!response.ok) throw fail(503, 'The sign-in service is temporarily unavailable. Please try again.')
    const profile = await response.json().catch(() => null)
    if (!profile) throw fail(502, 'Sign-in is temporarily unavailable. Please try again shortly.')
    if (!Number.isSafeInteger(profile.id) || typeof profile.firstName !== 'string' || !profile.accessToken) {
      throw fail(502, 'The sign-in service returned an unexpected response.')
    }

    const oldToken = tokenOf(req)
    if (oldToken) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(oldToken))
    const token = randomBytes(32).toString('hex')
    const now = Date.now()
    await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
    await db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)').run(hashToken(token), profile.id, profile.firstName, now + sessionAge)
    res.cookie('basket_session', token, { ...cookieOptions, secure: secureCookies || req.secure, maxAge: sessionAge })
    res.json({ id: profile.id, firstName: profile.firstName })
  })

  app.get('/api/session', requireUser, (req, res) => res.json({ id: req.user.user_id, firstName: req.user.first_name }))

  app.post('/api/logout', async (req, res) => {
    const token = tokenOf(req)
    if (token && !db) throw fail(503, 'We couldn’t sign you out. Please try again shortly.')
    if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
    res.clearCookie('basket_session', { ...cookieOptions, secure: secureCookies || req.secure }).sendStatus(204)
  })

  app.get('/api/slots', async (_req, res) => {
    if (!countBookings) throw fail(503, 'We couldn’t load delivery times. Please try again shortly.')
    const windows = deliveryWindows()
    if (!windows.length) return res.json([])
    const bookings = new Map((await countBookings.all(windows[0].id)).map(row => [row.slot_id, row.count]))
    res.json(windows.map(window => ({
      ...window, available: Math.max(0, slotCapacity - (bookings.get(window.id) ?? 0)),
    })))
  })

  app.post('/api/coupons/validate', async (req, res) => res.json(await quote(req.body)))

  app.get('/api/orders', requireUser, async (req, res) => {
    const orders = await db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(req.user.user_id)
    res.json(orders.map(displayOrder))
  })

  app.post('/api/orders', requireUser, async (req, res) => {
    const { requestId, slotId, expectedTotal, address = '' } = req.body ?? {}
    if (typeof requestId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(requestId)) {
      throw fail(400, 'The order reference is missing or invalid. Please try placing the order again.')
    }
    if (typeof address !== 'string' || address.trim().length < 10 || address.length > 240) {
      throw fail(400, 'Enter a delivery address with at least 10 characters.')
    }
    const userId = req.user.user_id
    const existing = await previousOrder.get(userId, requestId)
    if (existing) return res.json(displayOrder(existing))
    const pricing = await quote(req.body)
    if (expectedTotal !== undefined && expectedTotal !== pricing.total) {
      throw fail(409, 'Your basket price changed. Review your updated total before placing the order.', 'PRICE_CHANGED')
    }
    if (!pricing.meetsMinimum) throw fail(422, `Your items must total at least ৳${minimumOrder} after discounts.`)

    const window = deliveryWindows().find(candidate => candidate.id === slotId)
    if (window) {
      const date = new Date().toISOString()
      const details = { ...pricing, slot: window, address: address.trim() }
      const order = await insertOrder.get(userId, requestId, window.id, date, JSON.stringify(details), window.id, window.id, slotCapacity)
      if (order) return res.status(201).json(displayOrder(order))
    }
    const retry = await previousOrder.get(userId, requestId)
    if (retry) return res.json(displayOrder(retry))
    throw fail(409, 'That delivery window filled up or expired. Choose another time.', 'SLOT_UNAVAILABLE')
  })

  app.use('/api', (_req, res) => res.status(404).json({ message: 'API endpoint not found.' }))
  app.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'The request could not be read. Please try again.' })
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ message: 'The request is too large. Please review your cart and try again.' })
    }
    if (error.userFacing) return res.status(error.status).json({ message: error.message, code: error.code })
    console.error(error)
    res.status(500).json({ message: 'We couldn’t complete that request. Please try again shortly.' })
  })
  return app
}

