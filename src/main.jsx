import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LogOut, MapPin, Package, ShoppingBasket, UserRound } from 'lucide-react'
import { api, readLocal, writeLocal } from './api.js'
import { Brand, money, Store } from './Store.jsx'
import { Checkout, Login, Orders } from './Checkout.jsx'
import { maxQuantity } from '../server/rules.js'
import './styles.css'

const catalogKey = 'dhaka-basket:catalog'
const cartKey = 'dhaka-basket:cart'
const pageTitles = {
  '/': 'Dhaka Basket · Grocery delivery',
  '/checkout': 'Checkout · Dhaka Basket',
  '/orders': 'My Orders · Dhaka Basket',
  '/login': 'Sign in · Dhaka Basket',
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

  function go(next) {
    if (location.pathname !== next || location.hash) history.pushState({}, '', next)
    setPath(next)
    window.scrollTo(0, 0)
  }

  function navigate(event, next) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    go(next)
  }

  function change(id, delta) {
    const product = products.find(item => item.id === id)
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
        <span className="location"><MapPin size={17} /> Dhaka</span>
        <nav aria-label="Main navigation">
          <a href="/orders" onClick={event => navigate(event, '/orders')} aria-current={path === '/orders' ? 'page' : undefined}><Package size={19} /><span>My Orders</span></a>
          {user
            ? <button className="header-link" onClick={logout} aria-label={`Sign out ${user.firstName}`}><LogOut size={19} /><span>Sign out</span></button>
            : <a href="/login" onClick={event => navigate(event, '/login')} aria-current={path === '/login' ? 'page' : undefined}><UserRound size={19} /><span>Sign in</span></a>}
          <a className="header-basket" href="/checkout" onClick={event => navigate(event, '/checkout')} aria-label={`Basket, ${quantity} items`}><ShoppingBasket size={19} /><span>Basket</span><b>{quantity}</b></a>
        </nav>
      </div>
    </header>
    <div className="visually-hidden" role="status">{quantity} {quantity === 1 ? 'item' : 'items'} in your basket</div>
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
      {path === '/' && <Store {...{ products, cart, change }} loading={catalogLoading} error={catalogError} reload={refreshCatalog} />}
    </main>
    <footer className="site-footer"><Brand /><span><MapPin size={16} /> Dhaka, Bangladesh</span></footer>
    {path === '/' && quantity > 0 && <a className="mobile-basket" href="/checkout" onClick={event => navigate(event, '/checkout')}>
      <span><ShoppingBasket size={19} /> View basket · {quantity}</span><strong>{money(subtotal)}</strong>
    </a>}
  </>
}

createRoot(document.getElementById('root')).render(<App />)

