import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Clock3, MapPin, Package, ShieldCheck, ShoppingBasket } from 'lucide-react'
import { api } from './api.js'
import { money, Quantity, Success } from './Store.jsx'
import { dhakaZone, minimumOrder, totals } from '../server/rules.js'

const dayLabel = new Intl.DateTimeFormat('en-GB', { timeZone: dhakaZone, weekday: 'short', day: 'numeric', month: 'short' })
const timeLabel = new Intl.DateTimeFormat('en-US', { timeZone: dhakaZone, hour: 'numeric', minute: '2-digit' })
const slotLabel = slot => `${timeLabel.format(new Date(slot.id))} – ${timeLabel.format(new Date(slot.end))}`

export function Login({ onLogin }) {
  const [credentials, setCredentials] = useState({ username: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function signIn(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      onLogin(await api('/login', credentials))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <form className="login-form" onSubmit={signIn}>
    <div className="form-pair">
      <label>Username<input autoComplete="username" required value={credentials.username} onChange={event => setCredentials({ ...credentials, username: event.target.value })} /></label>
      <label>Password<input type="password" autoComplete="current-password" required value={credentials.password} onChange={event => setCredentials({ ...credentials, password: event.target.value })} /></label>
    </div>
    {error && <p className="notice warning" role="alert">{error}</p>}
    <div className="login-actions">
      <button className="button primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <button type="button" className="text-button" disabled={busy} onClick={() => setCredentials({ username: 'emilys', password: 'emilyspass' })}>Fill demo credentials</button>
    </div>
  </form>
}

function DeliverySlots({ slots, loading, error, reload, day, setDay, slot, setSlot }) {
  const days = [...new Set(slots.map(window => dayLabel.format(new Date(window.id))))]
  return <section className="panel">
    <h2><CalendarDays size={21} /> Delivery time</h2>
    <p>Choose a one-hour window. Times are in Dhaka.</p>
    {loading && <p role="status">Loading delivery windows…</p>}
    {error && <div className="notice warning" role="alert">{error} <button className="text-button" onClick={reload}>Retry</button></div>}
    {!loading && slots.length === 0 && !error && <p>No delivery windows are available.</p>}
    {days.length > 0 && <>
      <label className="slot-day">Delivery day
        <select value={day} onChange={event => { setDay(event.target.value); setSlot('') }}>
          {days.map(option => <option key={option}>{option}</option>)}
        </select>
      </label>
      <div className="slot-grid" aria-label="Available delivery windows">
        {slots.filter(window => dayLabel.format(new Date(window.id)) === day).map(window =>
          <button key={window.id} type="button" aria-pressed={slot === window.id} disabled={!window.available} onClick={() => setSlot(window.id)}>
            {slotLabel(window)}{!window.available && <small>Full</small>}
          </button>
        )}
      </div>
    </>}
  </section>
}

export function Checkout({ user, onLogin, sessionLoading, lines, change, catalogLoading, catalogError, refreshCatalog, go, onOrder }) {
  const [slots, setSlots] = useState([])
  const [slotsLoading, setSlotsLoading] = useState(true)
  const [slotsError, setSlotsError] = useState('')
  const [slot, setSlot] = useState('')
  const [day, setDay] = useState('')
  const [address, setAddress] = useState('')
  const [code, setCode] = useState('')
  const [coupon, setCoupon] = useState(null)
  const [couponBusy, setCouponBusy] = useState(false)
  const [couponError, setCouponError] = useState('')
  const [error, setError] = useState('')
  const submission = useRef()
  const placing = useRef(false)
  const [busy, setBusy] = useState(false)
  const items = lines.map(({ product, quantity }) => ({ id: product.id, quantity }))
  const price = totals(lines.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0), coupon?.percent)
  const couponNeedsReview = coupon && !price.meetsMinimum

  async function loadSlots() {
    setSlotsLoading(true)
    setSlotsError('')
    try {
      const results = await api('/slots')
      setSlots(results)
      const first = results.find(window => window.available) ?? results[0]
      setDay(current => results.some(window => window.available && dayLabel.format(new Date(window.id)) === current)
        ? current : first ? dayLabel.format(new Date(first.id)) : '')
    } catch (failure) {
      setSlotsError(failure.message)
    } finally {
      setSlotsLoading(false)
    }
  }

  useEffect(() => { loadSlots() }, [])

  async function applyCoupon(event) {
    event.preventDefault()
    if (!code.trim()) return
    setCouponBusy(true)
    setCouponError('')
    try {
      const quote = await api('/coupons/validate', { items, code })
      setCoupon({ code: quote.code, percent: quote.percent })
    } catch (failure) {
      setCouponError(failure.message)
    } finally {
      setCouponBusy(false)
    }
  }

  async function placeOrder(event) {
    event.preventDefault()
    if (placing.current || !user || !slot || !price.meetsMinimum) return
    placing.current = true
    setBusy(true)
    setError('')
    const details = { items, slotId: slot, address, code: coupon?.code ?? '', expectedTotal: price.total }
    const fingerprint = JSON.stringify(details)
    if (submission.current?.fingerprint !== fingerprint) {
      submission.current = { fingerprint, requestId: crypto.randomUUID() }
    }
    try {
      onOrder(await api('/orders', { ...details, requestId: submission.current.requestId }))
    } catch (failure) {
      setError(failure.message)
      if (failure.code === 'SLOT_UNAVAILABLE') {
        setSlot('')
        loadSlots()
      }
      if (failure.code === 'PRICE_CHANGED') {
        setCoupon(null)
        refreshCatalog()
      }
      if (failure.status === 401) onLogin(null)
    } finally {
      placing.current = false
      setBusy(false)
    }
  }

  if (!lines.length) return <div className="empty page-empty"><ShoppingBasket size={38} />
    <h1>{catalogLoading ? 'Loading your basket…' : catalogError ? 'Could not load your basket' : 'Your basket is empty'}</h1>
    {!catalogLoading && (catalogError
      ? <button className="button primary" onClick={refreshCatalog}>Retry loading your basket</button>
      : <button className="button primary" onClick={() => go('/')}>Shop groceries <ArrowRight size={18} /></button>)}
  </div>

  return <section className="inner-page">
    <button className="text-button back" onClick={() => go('/')}><ArrowLeft size={17} /> Continue shopping</button>
    <h1>Checkout</h1>
    <div className="checkout-layout">
      <div className="checkout-main">
        {!user && <section className="panel">
          <h2><ShieldCheck size={21} /> Sign in</h2>
          {sessionLoading ? <p role="status">Checking your session…</p> : <Login onLogin={onLogin} />}
        </section>}
        <form id="place-order" onSubmit={placeOrder}>
          <fieldset disabled={busy}>
            <section className="panel">
              <h2><MapPin size={21} /> Delivery address</h2>
              <label className="address-label">Dhaka delivery address
                <input value={address} onChange={event => setAddress(event.target.value)} minLength={10} maxLength={240}
                  required autoComplete="street-address" placeholder="House, road and area" />
              </label>
            </section>
            <DeliverySlots {...{ slots, day, slot, setDay, setSlot }} loading={slotsLoading} error={slotsError} reload={loadSlots} />
          </fieldset>
        </form>
      </div>
      <aside className="panel summary">
        <h2><ShoppingBasket size={21} /> Your basket</h2>
        <div className="cart-lines">
          {lines.map(({ product, quantity }) => <div key={product.id} className="cart-line">
            <div><strong>{product.title}</strong><small>{money(product.price)} each</small></div>
            <Quantity product={product} quantity={quantity} change={change} disabled={busy} />
          </div>)}
        </div>
        <form className="coupon-field" onSubmit={applyCoupon}>
          {coupon ? <div className="applied"><CheckCircle2 size={18} /> {coupon.code} applied <button type="button" className="text-button" disabled={busy} onClick={() => { setCoupon(null); setCode(''); setCouponError('') }}>Remove</button></div>
            : <label>Coupon code
              <span><input value={code} maxLength={32} onChange={event => { setCode(event.target.value); setCouponError('') }} placeholder="e.g. FRESH10" disabled={couponBusy || busy} />
              <button type="submit" className="button secondary" disabled={couponBusy || busy || !code.trim()}>{couponBusy ? 'Checking…' : 'Apply'}</button></span>
            </label>}
          {couponError && <p className="notice warning" role="alert">{couponError}</p>}
        </form>
        <dl className="totals">
          <div><dt>Subtotal</dt><dd>{money(price.subtotal)}</dd></div>
          {coupon && <div><dt>Discount</dt><dd>−{money(price.discount)}</dd></div>}
          <div><dt>Delivery</dt><dd>{price.delivery ? money(price.delivery) : 'Free'}</dd></div>
          <div className="grand-total"><dt>Total</dt><dd>{money(price.total)}</dd></div>
        </dl>
        {!price.meetsMinimum && <p className="notice warning" role="status">{couponNeedsReview ? 'After the coupon, your basket is' : 'Your basket is'} {money(minimumOrder - price.merchandise)} below the minimum. {couponNeedsReview ? 'Add groceries or remove the coupon.' : 'Add more groceries to check out.'}</p>}
        {error && <p className="notice warning" role="alert">{error}</p>}
        <button className="button primary place" form="place-order" disabled={!user || !slot || !price.meetsMinimum || busy || couponBusy || catalogLoading}>{busy ? 'Placing order…' : 'Place order'} <ArrowRight size={18} /></button>
        {(!user || !slot) && <p className="checkout-hint">{!user ? 'Sign in to place your order.' : 'Choose a delivery time to continue.'}</p>}
      </aside>
    </div>
  </section>
}

export function Orders({ user, onLogin, sessionLoading, confirmed, go }) {
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  async function load() {
    setError('')
    try {
      setOrders(await api('/orders'))
    } catch (failure) {
      if (failure.status === 401) onLogin(null)
      else setError(failure.message)
    }
  }
  useEffect(() => {
    if (user) load()
  }, [user])
  return <section className="inner-page orders">
    <button className="text-button back" onClick={() => go('/')}><ArrowLeft size={17} /> Back to groceries</button>
    <h1>My Orders</h1>
    {confirmed && user && <Success order={confirmed} />}
    {sessionLoading && <p role="status">Checking your session…</p>}
    {!sessionLoading && !user && <section className="panel login-panel"><h2>Sign in to see your orders</h2><Login onLogin={onLogin} /></section>}
    {user && error && <div className="notice warning" role="alert">{error} <button className="text-button" onClick={load}>Retry</button></div>}
    {user && !orders && !error && <p role="status">Loading orders…</p>}
    {user && orders?.length === 0 && <div className="empty"><Package size={38} /><h2>No orders yet</h2><button className="button primary" onClick={() => go('/')}>Shop groceries</button></div>}
    {user && orders?.map(order => <article className="panel order-card" key={order.id}>
      <div className="order-head"><div><small>{dayLabel.format(new Date(order.createdAt))}</small><h2>Order #{order.id}</h2></div><strong>{money(order.total)}</strong></div>
      <p className="delivery-line"><Clock3 size={18} /> {dayLabel.format(new Date(order.slot.id))} · {slotLabel(order.slot)}</p>
      <p className="delivery-line"><MapPin size={18} /> {order.address}</p>
      <ul>{order.lines.map(line => <li key={line.id}>{line.quantity} × {line.title}</li>)}</ul>
    </article>)}
  </section>
}

