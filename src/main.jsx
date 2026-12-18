import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, Check, Grid2X2, LogOut, Package, ShoppingBasket, Truck, UserRound } from 'lucide-react'
import { api, readLocal, writeLocal } from './api.js'
import { Brand, initialCatalogView, money, Store } from './Store.jsx'
import { Checkout, Login } from './Checkout.jsx'
import { Orders } from './Orders.jsx'
import { BasketDrawer } from './BasketDrawer.jsx'
import { ProductDetail } from './ProductDetail.jsx'
import { DeliveryPage, Footer, HelpPage } from './Info.jsx'
import { cancelBasketFlight, flyProductToBasket } from './basketAnimation.js'
import { maxQuantity } from '../server/rules.js'
import { savedCatalog } from '../server/snapshot.js'
import './styles.css'
import './presentation.css'
import './shopping.css'

const catalogKey = 'dhaka-basket:catalog'
const cartKey = 'dhaka-basket:cart'
const hasSessionKey = 'dhaka-basket:signed-in'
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
  const [products, setProducts] = useState(() => {
    const previous = readLocal(catalogKey, [])
    return Array.isArray(previous) && previous.length ? previous : savedCatalog
  })
  const [cart, setCart] = useState(() => readLocal(cartKey, {}))
  const [catalogView, setCatalogView] = useState(initialCatalogView)
  const [basketOpen, setBasketOpen] = useState(false)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [sessionLoading, setSessionLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [confirmed, setConfirmed] = useState(null)
  const [headerError, setHeaderError] = useState('')
  const [basketFeedback, setBasketFeedback] = useState(null)
  const feedbackSequence = useRef(0)
  const sessionRefresh = useRef(null)
  const lines = useMemo(() => products.filter(product => cart[product.id] > 0).map(product => ({ product, quantity: cart[product.id] })), [products, cart])
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.product.price, 0)
  const productRoute = path.startsWith('/products/')
  const productId = Number(/^\/products\/(\d+)$/.exec(path)?.[1])
  const activeProduct = productRoute ? products.find(product => product.id === productId) : null

  async function refreshCatalog() {
    setCatalogLoading(true)
    setCatalogError('')
    try {
      const latest = await api('/products')
      if (!Array.isArray(latest) || !latest.length) throw new Error('Catalog unavailable')
      setProducts(latest)
    } catch {
      setCatalogError('You’re viewing a saved catalog. We couldn’t refresh prices and availability just now.')
    } finally {
      setCatalogLoading(false)
    }
  }

  const mergeProducts = useCallback(results => {
    if (!results.length) return
    setProducts(current => {
      const catalog = new Map(current.map(product => [product.id, product]))
      for (const product of results) catalog.set(product.id, product)
      return Array.from(catalog.values())
    })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    sessionRefresh.current = controller
    const onPopState = () => {
      cancelBasketFlight()
      setPath(location.pathname)
      setBasketFeedback(null)
      setBasketOpen(false)
    }
    addEventListener('popstate', onPopState)
    refreshCatalog()
    api('/session', undefined, { signal: controller.signal }).then(profile => {
      if (!controller.signal.aborted) {
        setUser(profile)
        writeLocal(hasSessionKey, true)
      }
    }).catch(error => {
      if (controller.signal.aborted) return
      if (error.status === 401) writeLocal(hasSessionKey, false)
      else if (readLocal(hasSessionKey, false)) {
        setHeaderError('We couldn’t check your sign-in. You can keep browsing and try signing in again.')
      }
    }).finally(() => {
      if (!controller.signal.aborted) setSessionLoading(false)
    })
    return () => {
      controller.abort()
      removeEventListener('popstate', onPopState)
    }
  }, [])
  useEffect(() => { if (products.length) writeLocal(catalogKey, products) }, [products])
  useEffect(() => { writeLocal(cartKey, cart) }, [cart])
  useEffect(() => {
    document.title = productRoute
      ? (activeProduct?.title ?? 'Grocery details') + ' · Dhaka Basket'
      : pageTitles[path] ?? pageTitles['/']
  }, [path, productRoute, activeProduct?.title])
  useEffect(() => {
    if (!basketFeedback) return
    const timeout = setTimeout(() => setBasketFeedback(null), 3200)
    return () => clearTimeout(timeout)
  }, [basketFeedback])

  function go(next) {
    cancelBasketFlight()
    if (location.pathname + location.hash !== next) history.pushState({}, '', next)
    const [nextPath, anchor] = next.split('#')
    setPath(nextPath)
    setBasketOpen(false)
    setBasketFeedback(null)
    if (anchor) requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView())
    else window.scrollTo(0, 0)
  }

  function navigate(event, next) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    go(next)
  }

  function reviewBasket(event) {
    if (event.currentTarget.tagName === 'A') {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
    }
    cancelBasketFlight()
    setBasketFeedback(null)
    setBasketOpen(true)
  }

  function change(id, delta, source) {
    const product = products.find(item => item.id === id)
    if (!product) return
    if (delta > 0 && source?.closest('[data-basket-product]') && (cart[id] ?? 0) < Math.min(maxQuantity, product.stock)) {
      flyProductToBasket(source)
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

  const updateSession = useCallback(profile => {
    sessionRefresh.current?.abort()
    setSessionLoading(false)
    setHeaderError('')
    setUser(profile)
    writeLocal(hasSessionKey, Boolean(profile))
  }, [])

  async function logout() {
    setHeaderError('')
    try {
      await api('/logout', {})
      updateSession(null)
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
        <nav className="primary-nav" aria-label="Main navigation">
          <a className="desktop-nav-link" href="/" onClick={event => navigate(event, '/')} aria-current={path === '/' ? 'page' : undefined}><Grid2X2 size={17} /><span>Groceries</span></a>
          <a className="desktop-nav-link" href="/delivery" onClick={event => navigate(event, '/delivery')} aria-current={path === '/delivery' ? 'page' : undefined}><Truck size={18} /><span>Delivery</span></a>
          <a href="/orders" onClick={event => navigate(event, '/orders')} aria-current={path === '/orders' ? 'page' : undefined}><Package size={19} /><span>My Orders</span></a>
        </nav>
        <div className="header-actions">
          {user
            ? <button className="header-account" onClick={logout} aria-label={`Sign out ${user.firstName}`}>
                <span className="account-initial" aria-hidden="true">{user.firstName.slice(0, 1)}</span>
                <span className="account-label">{user.firstName}</span><LogOut size={16} />
              </button>
            : <a className="header-account" href="/login" onClick={event => navigate(event, '/login')} aria-current={path === '/login' ? 'page' : undefined}><UserRound size={18} /><span className="account-label">Sign in</span></a>}
          <a className="header-basket" href="/checkout" onClick={reviewBasket} aria-haspopup="dialog" aria-label={`Basket, ${quantity} ${quantity === 1 ? 'item' : 'items'}`}>
            <ShoppingBasket size={19} data-basket-target /><span>Basket</span><b key={quantity} className={basketFeedback ? 'basket-count' : undefined}>{quantity}</b>
          </a>
        </div>
      </div>
    </header>
    <div className="visually-hidden" role="status">{basketFeedback ? basketFeedback.title + ' added. ' : ''}{quantity} {quantity === 1 ? 'item' : 'items'} in your basket</div>
    <main id="content" className="shell" tabIndex={-1}>
      {headerError && <p className="notice warning" role="alert">{headerError}</p>}
      {path === '/checkout' && <>
        {catalogError && lines.length > 0 && <div className="notice warning" role="alert">{catalogError} <button className="text-button" onClick={refreshCatalog}>Retry</button></div>}
        <Checkout {...{ user, sessionLoading, lines, change, catalogLoading, catalogError, refreshCatalog, go }} onLogin={updateSession} onOrder={orderPlaced} />
      </>}
      {path === '/orders' && <Orders key={user?.id} {...{ user, sessionLoading, go, products }} confirmed={confirmed?.userId === user?.id ? confirmed?.order : null} onLogin={updateSession} />}
      {path === '/login' && <section className="inner-page sign-in-page"><h1>Sign in</h1><section className="panel login-panel">
        <Login onLogin={profile => { updateSession(profile); setConfirmed(null); go('/') }} />
      </section></section>}
      {path === '/' && <Store {...{ products, cart, change, navigate, basketFeedback }}
        view={catalogView} setView={setCatalogView} loading={catalogLoading} error={catalogError} reload={refreshCatalog} onProductsFound={mergeProducts} />}
      {productRoute && <ProductDetail key={path} product={activeProduct} {...{ products, cart, change, navigate, basketFeedback }}
        loading={catalogLoading} error={catalogError} reload={refreshCatalog} openBasket={reviewBasket} />}
      {path === '/delivery' && <DeliveryPage navigate={navigate} />}
      {path === '/help' && <HelpPage navigate={navigate} />}
    </main>
    <Footer navigate={navigate} />
    {(path === '/' || productRoute) && basketFeedback && <div className="basket-toast">
      <span className="toast-check"><Check size={19} /></span>
      <span className="toast-copy" key={basketFeedback.sequence}><strong>Added to your basket</strong><small>{basketFeedback.title}</small></span>
      <a href="/checkout" onClick={reviewBasket}>View <ArrowRight size={15} /></a>
    </div>}
    {(path === '/' || productRoute) && quantity > 0 && <a className="mobile-basket" href="/checkout" onClick={event => navigate(event, '/checkout')}>
      <span><ShoppingBasket size={19} /> Checkout · {quantity}</span><strong>{money(subtotal)}</strong>
    </a>}
    {basketOpen && <BasketDrawer {...{ lines, quantity, subtotal, change }} close={() => setBasketOpen(false)}
      checkout={() => go('/checkout')} shop={() => go('/#groceries')} />}
  </>
}

createRoot(document.getElementById('root')).render(<App />)

