import React, { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Clock3, MapPin, Package, ReceiptText, ShoppingBasket } from 'lucide-react'
import { api } from './api.js'
import { dayLabel, Login, slotLabel } from './Checkout.jsx'
import { money, ProductImage } from './Store.jsx'
import { dhakaZone } from '../server/rules.js'

const placedDate = new Intl.DateTimeFormat('en-GB', { timeZone: dhakaZone, dateStyle: 'medium' })

function OrderCard({ order, products }) {
  const count = order.lines.reduce((sum, item) => sum + item.quantity, 0)
  return <article className="order-record" aria-labelledby={`order-${order.id}-title`}>
    <header className="order-record-head">
      <span className="feature-icon"><Package size={22} /></span>
      <div className="order-name">
        <h3 id={`order-${order.id}-title`}>Order #{order.id}</h3>
        <time dateTime={order.createdAt}>{placedDate.format(new Date(order.createdAt))}</time>
      </div>
      <span className="order-status"><CheckCircle2 size={15} /> Confirmed</span>
    </header>
    <dl className="order-delivery">
      <div>
        <dt><Clock3 size={16} /> Delivery window</dt>
        <dd><strong>{dayLabel.format(new Date(order.slot.id))}</strong><span>{slotLabel(order.slot)}</span></dd>
      </div>
      <div>
        <dt><MapPin size={16} /> Delivery address</dt>
        <dd>{order.address}</dd>
      </div>
    </dl>
    <div className="order-basket-preview">
      <div className="order-thumbs">
        {order.lines.slice(0, 3).map(line => {
          const product = products.get(line.id)
          return <span className="order-thumb" key={line.id}>{product ? <ProductImage product={product} /> : <Package size={19} aria-hidden="true" />}</span>
        })}
      </div>
      <span>{count} {count === 1 ? 'item' : 'items'}</span>
      <div className="order-total"><small>Order total</small><strong>{money(order.total)}</strong></div>
    </div>
    <details className="order-receipt">
      <summary><ReceiptText size={17} /><span className="receipt-open-label">View receipt</span><span className="receipt-close-label">Hide receipt</span><ChevronDown size={16} className="receipt-chevron" /></summary>
      <div className="receipt-body">
        <ul>
          {order.lines.map(line => <li key={line.id}>
            <span>{line.quantity} × {line.title}</span><strong>{money(line.price * line.quantity)}</strong>
          </li>)}
        </ul>
        <dl>
          <div><dt>Subtotal</dt><dd>{money(order.subtotal)}</dd></div>
          {order.discount > 0 && <div><dt>Discount{order.code ? ' · ' + order.code : ''}</dt><dd>−{money(order.discount)}</dd></div>}
          <div><dt>Delivery</dt><dd>{order.delivery ? money(order.delivery) : 'Free'}</dd></div>
          <div><dt>Total</dt><dd>{money(order.total)}</dd></div>
        </dl>
      </div>
    </details>
  </article>
}

export function Orders({ user, onLogin, sessionLoading, confirmed, go, products }) {
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const catalog = new Map(products.map(product => [product.id, product]))

  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    api('/orders', undefined, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setOrders(data)
    }).catch(failure => {
      if (controller.signal.aborted) return
      if (failure.status === 401) onLogin(null)
      else setError(failure.message)
    })
    return () => controller.abort()
  }, [user, onLogin, attempt])

  return <section className="inner-page orders-page" aria-labelledby="orders-title">
    <button className="text-button back" onClick={() => go('/')}><ArrowLeft size={17} /> Back to groceries</button>
    <div className="orders-banner">
      <span className="orders-banner-icon"><ShoppingBasket size={25} /></span>
      <div><h1 id="orders-title">My Orders</h1><p>Check delivery details, see your items and open receipts.</p></div>
    </div>
    {confirmed && user && <div className="order-confirmation" role="status">
      <CheckCircle2 size={22} /><span><strong>Order #{confirmed.id} is confirmed.</strong><small>{dayLabel.format(new Date(confirmed.slot.id))} · {slotLabel(confirmed.slot)}</small></span>
    </div>}
    {sessionLoading && <p className="order-loading-label" role="status">Checking your session…</p>}
    {!sessionLoading && !user && <section className="panel login-panel">
      <h2>Sign in to see your orders</h2><Login onLogin={onLogin} />
    </section>}
    {user && error && <div className="notice warning" role="alert">{error} <button className="text-button" onClick={() => { setError(''); setAttempt(value => value + 1) }}>Retry</button></div>}
    {user && !orders && !error && <div className="order-loading" role="status"><span>Loading orders…</span><div className="skeleton" aria-hidden="true" /></div>}
    {user && orders?.length === 0 && <div className="empty order-empty">
      <span className="feature-icon"><Package size={25} /></span><h2>No orders yet</h2>
      <p>Your confirmed orders will appear here.</p>
      <button className="button primary" onClick={() => go('/')}>Shop groceries <ArrowRight size={17} /></button>
    </div>}
    {user && orders?.length > 0 && <section aria-labelledby="order-history">
      <div className="order-history-head"><h2 id="order-history">Order history</h2><span>{orders.length} {orders.length === 1 ? 'order' : 'orders'}</span></div>
      <div className="order-list">{orders.map(order => <OrderCard key={order.id} order={order} products={catalog} />)}</div>
    </section>}
  </section>
}
