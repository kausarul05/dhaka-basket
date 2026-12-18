import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Apple, ArrowDownUp, ArrowRight, Beef, Check, ChevronDown, Clock3, Coffee, Drumstick, Egg, Fish, Grid2X2, MapPin, Milk, Minus, Package, Plus, Search, ShoppingBasket, Sprout, TicketPercent, Truck, Wallet, X } from 'lucide-react'
import { freeDeliveryAbove, maxQuantity, minimumOrder } from '../server/rules.js'
import { maxSearchLength, searchProducts } from '../server/productSearch.js'
import { api } from './api.js'

const bdt = new Intl.NumberFormat('en-BD')
export const money = amount => '৳' + bdt.format(amount)
const categories = [
  { name: 'All groceries', icon: Grid2X2, tags: [] },
  { name: 'Fruit & veg', icon: Apple, tags: ['fruits', 'vegetables'] },
  { name: 'Dairy & eggs', icon: Milk, tags: ['dairy'] },
  { name: 'Meat & fish', icon: Drumstick, tags: ['meat', 'seafood'] },
  { name: 'Drinks', icon: Coffee, tags: ['beverages'] },
  { name: 'Pantry & more', icon: Package, tags: ['condiments', 'grains', 'cooking essentials', 'desserts', 'pet supplies', 'health supplements', 'household essentials'] },
]
export const initialCatalogView = { query: '', categoryName: categories[0].name, sort: 'featured', visible: 12 }
export const productPath = product => '/products/' + product.id
const preferred = [16, 23, 32, 40, 35, 19, 38, 21]
const productIcons = {
  fruits: Apple, vegetables: Sprout, dairy: Milk, meat: Beef, seafood: Fish,
  beverages: Coffee, grains: Package,
}

export function ProductImage({ product, eager = false }) {
  const [failed, setFailed] = useState(false)
  const Icon = product.id === 23 ? Egg : productIcons[product.tags?.[0]] ?? Package
  return failed || !product.thumbnail
    ? <Icon className="product-placeholder" aria-hidden="true" />
    : <img src={product.thumbnail} alt="" width="140" height="140" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} />
}

export function Quantity({ product, quantity, change, disabled = false, addLabel = 'Add' }) {
  const limit = Math.min(product.stock, maxQuantity)
  const moveFocus = useRef(false)
  const add = useRef(null)
  const remove = useRef(null)
  useLayoutEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    const next = add.current?.disabled ? remove.current : add.current
    next?.focus()
  }, [quantity])

  return quantity > 0
    ? <div className="quantity">
        <button ref={remove} aria-label={`Remove one ${product.title}`} disabled={disabled} onClick={event => {
          moveFocus.current = quantity === 1 && event.detail === 0
          change(product.id, -1)
        }}><Minus size={16} /></button>
        <span className="quantity-value" key={quantity} aria-label="Quantity">{quantity}</span>
        <button ref={add} aria-label={`Add one ${product.title}`} disabled={disabled || quantity >= limit} onClick={event => change(product.id, 1, event.currentTarget)}><Plus size={16} /></button>
      </div>
    : <button ref={add} className="add-button" aria-label={`Add ${product.title} to basket`} disabled={disabled || !limit} onClick={event => {
        moveFocus.current = event.detail === 0
        change(product.id, 1, event.currentTarget)
      }}>
        {limit ? <><Plus size={17} /> {addLabel}</> : 'Sold out'}
      </button>
}

export function categoryOf(product) {
  return categories.slice(1).find(category => category.tags.some(tag => product.tags?.includes(tag)))?.name ?? 'Groceries'
}

export function ProductCard({ product, quantity, change, navigate, basketFeedback }) {
  const added = basketFeedback?.id === product.id
  const path = productPath(product)
  return <article className="product" data-basket-product>
    <div className="product-image" data-product-image>
      <ProductImage product={product} />
      {quantity > 0 && <span key={added ? basketFeedback.sequence : 'in-basket'} className={added ? 'product-basket just-added' : 'product-basket'}><Check size={13} /> In basket</span>}
    </div>
    <div className="product-details">
      <small>{categoryOf(product)}</small>
      <h3><a className="product-title" href={path} onClick={event => navigate(event, path)}>{product.title}</a></h3>
      <div className="product-bottom">
        <strong>{money(product.price)}</strong>
        <Quantity product={product} quantity={quantity} change={change} />
      </div>
    </div>
  </article>
}

export function Store({ products, loading, error, reload, cart, change, navigate, basketFeedback, onProductsFound, view, setView }) {
  const { query, categoryName, sort, visible } = view
  const category = categories.find(option => option.name === categoryName) ?? categories[0]
  const [response, setResponse] = useState(null)
  const search = query.trim().toLowerCase()
  const resolved = response?.search === search ? response : null
  const candidates = resolved?.products ?? searchProducts(products, search)

  useEffect(() => {
    const term = query.trim().toLowerCase()
    if (!term) return
    const controller = new AbortController()
    const timeout = setTimeout(async () => {
      try {
        const results = await api('/products?' + new URLSearchParams({ q: term }), undefined, { signal: controller.signal })
        if (!controller.signal.aborted) {
          onProductsFound(results)
          setResponse({ search: term, products: results })
        }
      } catch {
        if (!controller.signal.aborted) setResponse({ search: term, products: null })
      }
    }, 350)
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [query, onProductsFound])

  const matches = candidates.filter(product => (
    category.tags.length === 0 || category.tags.some(tag => product.tags?.includes(tag))
  )).sort((a, b) => {
    if (sort === 'price-asc') return a.price - b.price || a.id - b.id
    if (sort === 'price-desc') return b.price - a.price || a.id - b.id
    const rank = product => preferred.includes(product.id) ? preferred.indexOf(product.id) : preferred.length + product.id
    return rank(a) - rank(b)
  })

  return <>
    <section className="market-hero">
      <div className="market-intro">
        <span className="market-location"><MapPin size={15} /> Grocery delivery in Dhaka</span>
        <h1>Market fresh.<br /><em>At your door.</em></h1>
        <p>From seasonal produce to pantry staples, shop your essentials and choose when they arrive.</p>
        <div className="market-actions">
          <a className="button primary" href="#groceries">Shop groceries <ArrowRight size={18} /></a>
          <a className="market-delivery" href="/delivery" onClick={event => navigate(event, '/delivery')}>Delivery details <ArrowRight size={15} /></a>
        </div>
      </div>
      <figure className="market-photo">
        <img src="/images/grocery-hero-1120.webp"
          srcSet="/images/grocery-hero-560.webp 560w, /images/grocery-hero-1120.webp 1120w"
          sizes="(max-width: 720px) calc(100vw - 28px), (max-width: 1240px) 50vw, 620px"
          alt="A woven market basket full of fresh vegetables and eggs"
          width="1120" height="747" fetchPriority="high" decoding="async" />
        <figcaption><TicketPercent size={19} /> <span>Save 10% with <strong>FRESH10</strong></span></figcaption>
      </figure>
    </section>

    <div className="service-strip">
      <div><span className="service-icon"><Clock3 size={20} /></span><span><strong>Delivery from 2 hours</strong><small>Pick your delivery window</small></span></div>
      <div><span className="service-icon"><Wallet size={20} /></span><span><strong>{money(minimumOrder)} minimum order</strong><small>After coupons and discounts</small></span></div>
      <div><span className="service-icon"><Truck size={21} /></span><span><strong>Free delivery above {money(freeDeliveryAbove)}</strong><small>Within Dhaka</small></span></div>
    </div>

    <section id="groceries" aria-labelledby="grocery-title" className="groceries">
      <div className="section-top">
        <div><h2 id="grocery-title">Shop groceries</h2><p aria-live="polite">{loading && !products.length ? 'Loading catalog…' : `${matches.length} products`}{resolved && !resolved.products ? ' · Cached results' : ''}</p></div>
        <div className="catalog-controls">
          <div className="search">
            <Search size={19} />
            <input type="search" aria-label="Search groceries" placeholder="Search groceries" maxLength={maxSearchLength} value={query} onChange={event => setView({ ...view, query: event.target.value, visible: 12 })} />
            {query && <button aria-label="Clear search" onClick={() => setView({ ...view, query: '', visible: 12 })}><X size={17} /></button>}
          </div>
          <div className="catalog-sort">
            <ArrowDownUp size={17} aria-hidden="true" />
            <select aria-label="Sort groceries" value={sort} onChange={event => setView({ ...view, sort: event.target.value, visible: 12 })}>
              <option value="featured">Featured</option>
              <option value="price-asc">Lowest price</option>
              <option value="price-desc">Highest price</option>
            </select>
          </div>
        </div>
      </div>
      <nav className="categories" aria-label="Grocery categories">
        {categories.map(option => <button key={option.name} aria-pressed={option === category} onClick={() => setView({ ...view, categoryName: option.name, visible: 12 })}>
          <span className="category-icon"><option.icon size={18} /></span>{option.name}
        </button>)}
      </nav>
      {error && <div className="notice warning" role="status">{error} <button className="text-button" onClick={reload}>Try again</button></div>}
      {loading && !products.length && <div className="product-grid" aria-hidden="true">{Array.from({ length: 8 }, (_, index) => <div key={index} className="skeleton" />)}</div>}
      {!loading && products.length > 0 && !matches.length && <div className="empty">
        <Search size={34} /><h3>No matching groceries</h3><p>Try a different search or category.</p>
        <button className="button secondary" onClick={() => setView(initialCatalogView)}>Clear filters</button>
      </div>}
      <div className="product-grid">
        {matches.slice(0, visible).map(product => <ProductCard key={product.id} product={product}
          quantity={cart[product.id] ?? 0} {...{ change, navigate, basketFeedback }} />)}
      </div>
      {matches.length > visible && <button className="button secondary show-more" onClick={() => setView(value => ({ ...value, visible: value.visible + 12 }))}>Show more groceries <ChevronDown size={18} /></button>}
    </section>
  </>
}

export function Brand() {
  return <span className="brand"><span className="brand-icon"><ShoppingBasket size={22} /></span>Dhaka Basket</span>
}
