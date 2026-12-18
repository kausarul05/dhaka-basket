import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, Check, LogOut, MapPin, Package, ShoppingBasket, Truck, UserRound } from 'lucide-react'
import { api, readLocal, writeLocal } from './api.js'
import { Brand, money, Store } from './Store.jsx'
import { Checkout, Login, Orders } from './Checkout.jsx'
import { DeliveryPage, Footer, HelpPage } from './Info.jsx'
import { animateBasketAdd } from './basketMotion.js'
import { maxQuantity } from '../server/rules.js'
import './styles.css'
import './presentation.css'

const catalogKey = 'dhaka-basket:catalog'
const cartKey = 'dhaka-basket:cart'
const pageTitles = {
  '/': 'Dhaka Basket · Grocery delivery',
  '/checkout': 'Checkout · Dhaka Basket',
  '/orders': 'My Orders · Dhaka Basket',
  '/login': 'Sign in · Dhaka Basket',
  '/delivery': 'Delivery · Dhaka Basket',
  '/help': 'Help · Dhaka Basket',
}

function App() {
  const [path, setPath] = useState(location.pathname)
  const [products, setProducts] = useState(() => readLocal(catalogKey, []))
  const [cart, setCart] = useState(() => readLocal(cartKey, {}))
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [sessionLoading, setSessionLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [confirmed, setConfirmed] = useState(null)
  const [headerError, setHeaderError] = useState('')
  const [basketFeedback, setBasketFeedback] = useState(null)
  const feedbackSequence = useRef(0)
  const lines = useMemo(() => products.filter(product => cart[product.id] > 0).map(product => ({ product, quantity: cart[product.id] })), [products, cart])
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.product.price, 0)

  async function refreshCatalog() {
    setCatalogLoading(true)
    setCatalogError('')
    try {
      const latest = await api('/products')
      setProducts(latest)
      writeLocal(catalogKey, latest)
    } catch (error) {
      setCatalogError(error.message)
    } finally {
      setCatalogLoading(false)
    }
  }

  useEffect(() => {
    const onPopState = () => setPath(location.pathname)
    addEventListener('popstate', onPopState)
    refreshCatalog()
    api('/session').then(setUser).catch(error => {
      if (error.status !== 401) setHeaderError('Could not restore your session. You can sign in again.')
    }).finally(() => setSessionLoading(false))
    return () => removeEventListener('popstate', onPopState)
  }, [])
  useEffect(() => { writeLocal(cartKey, cart) }, [cart])
  useEffect(() => { document.title = pageTitles[path] ?? pageTitles['/'] }, [path])
  useEffect(() => {
    if (!basketFeedback) return
    const timeout = setTimeout(() => setBasketFeedback(null), 2800)
    return () => clearTimeout(timeout)
  }, [basketFeedback])

  function go(next) {
    if (location.pathname !== next || location.hash) history.pushState({}, '', next)
    setPath(next)
    setBasketFeedback(null)
    window.scrollTo(0, 0)
  }

  function navigate(event, next) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    go(next)
  }

  function change(id, delta, source) {
    const product = products.find(item => item.id === id)
    if (!product) return
    if (delta > 0 && path === '/' && (cart[id] ?? 0) < Math.min(maxQuantity, product.stock)) {
      animateBasketAdd(source, product.thumbnail)
      setBasketFeedback({ id, title: product.title, sequence: ++feedbackSequence.current })
    }
    setCart(current => {
      const entries = { ...current }
      const existing = current[id] ?? 0
      const next = delta < 0 ? existing - 1 : Math.min(existing + 1, maxQuantity, product.stock)
      if (next > 0) entries[id] = next
      else delete entries[id]
      return entries
    })
  }

  async function logout() {
    setHeaderError('')
    try {
      await api('/logout', {})
      setUser(null)
      setConfirmed(null)
      go('/')
    } catch (error) {
      setHeaderError(error.message)
    }
  }

  function orderPlaced(order) {
    setConfirmed({ userId: user.id, order })
    setCart({})
    go('/orders')
  }

  return <>
    <a className="skip-link" href="#content">Skip to content</a>
    <header className="site-header">
      <div className="header-inner">
        <a className="brand-link" href="/" onClick={event => navigate(event, '/')} aria-label="Dhaka Basket home"><Brand /></a>
        <a className="location" href="/delivery" onClick={event => navigate(event, '/delivery')}><MapPin size={17} /> Dhaka</a>
        <nav aria-label="Main navigation">
          <a className="desktop-delivery" href="/delivery" onClick={event => navigate(event, '/delivery')} aria-current={path === '/delivery' ? 'page' : undefined}><Truck size={19} /><span>Delivery</span></a>
          <a href="/orders" onClick={event => navigate(event, '/orders')} aria-current={path === '/orders' ? 'page' : undefined}><Package size={19} /><span>My Orders</span></a>
          {user
            ? <button className="header-link" onClick={logout} aria-label={`Sign out ${user.firstName}`}><LogOut size={19} /><span>Sign out</span></button>
            : <a href="/login" onClick={event => navigate(event, '/login')} aria-current={path === '/login' ? 'page' : undefined}><UserRound size={19} /><span>Sign in</span></a>}
          <a className="header-basket" href="/checkout" onClick={event => navigate(event, '/checkout')} aria-label={`Basket, ${quantity} items`}><ShoppingBasket size={19} /><span>Basket</span><b key={quantity} className={quantity ? 'basket-count' : undefined}>{quantity}</b></a>
        </nav>
      </div>
    </header>
    <div className="visually-hidden" role="status">{basketFeedback ? basketFeedback.title + ' added. ' : ''}{quantity} {quantity === 1 ? 'item' : 'items'} in your basket</div>
    <main id="content" className="shell">
      {headerError && <p className="notice warning" role="alert">{headerError}</p>}
      {path === '/checkout' && <>
        {catalogError && lines.length > 0 && <div className="notice warning" role="alert">{catalogError} <button className="text-button" onClick={refreshCatalog}>Retry</button></div>}
        <Checkout {...{ user, sessionLoading, lines, change, catalogLoading, catalogError, refreshCatalog, go }} onLogin={setUser} onOrder={orderPlaced} />
      </>}
      {path === '/orders' && <Orders key={user?.id} {...{ user, sessionLoading, go }} confirmed={confirmed?.userId === user?.id ? confirmed?.order : null} onLogin={setUser} />}
      {path === '/login' && <section className="inner-page"><h1>Sign in</h1><section className="panel login-panel">
        <Login onLogin={profile => { setUser(profile); setConfirmed(null); go('/') }} />
      </section></section>}
      {path === '/' && <Store {...{ products, cart, change, navigate, basketFeedback }} loading={catalogLoading} error={catalogError} reload={refreshCatalog} />}
      {path === '/delivery' && <DeliveryPage navigate={navigate} />}
      {path === '/help' && <HelpPage navigate={navigate} />}
    </main>
    <Footer navigate={navigate} />
    {path === '/' && basketFeedback && <div className="basket-toast" key={basketFeedback.sequence}>
      <span className="toast-check"><Check size={20} /></span>
      <span><strong>Added to your basket</strong><small>{basketFeedback.title}</small></span>
      <a href="/checkout" onClick={event => navigate(event, '/checkout')} aria-label="Open basket"><ArrowRight size={19} /></a>
    </div>}
    {path === '/' && quantity > 0 && <a className="mobile-basket" href="/checkout" onClick={event => navigate(event, '/checkout')}>
      <span><ShoppingBasket size={19} /> View basket · {quantity}</span><strong>{money(subtotal)}</strong>
    </a>}
  </>
}

createRoot(document.getElementById('root')).render(<App />)

