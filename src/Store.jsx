import React, { useLayoutEffect, useRef, useState } from 'react'
import { Apple, ArrowRight, Beef, Check, ChevronDown, Coffee, Drumstick, Egg, Fish, Grid2X2, Leaf, Milk, Minus, Package, Plus, Search, ShoppingBasket, Sprout, Truck, Wallet, X, Clock3 } from 'lucide-react'
import { maxQuantity } from '../server/rules.js'

export const money = amount => '৳' + new Intl.NumberFormat('en-BD').format(amount)
const categories = [
  { name: 'All groceries', icon: Grid2X2, tags: [] },
  { name: 'Fruit & veg', icon: Apple, tags: ['fruits', 'vegetables'] },
  { name: 'Dairy & eggs', icon: Milk, tags: ['dairy'] },
  { name: 'Meat & fish', icon: Drumstick, tags: ['meat', 'seafood'] },
  { name: 'Drinks', icon: Coffee, tags: ['beverages'] },
  { name: 'Pantry & more', icon: Package, tags: ['condiments', 'grains', 'cooking essentials', 'desserts', 'pet supplies', 'health supplements', 'household essentials'] },
]
const preferred = [16, 23, 32, 40, 35, 19, 38, 21]
const productIcons = {
  fruits: Apple, vegetables: Sprout, dairy: Milk, meat: Beef, seafood: Fish,
  beverages: Coffee, grains: Package,
}

export function ProductImage({ product, className = '', eager = false }) {
  const [failed, setFailed] = useState(false)
  const Icon = product.id === 23 ? Egg : productIcons[product.tags?.[0]] ?? Package
  return failed || !product.thumbnail
    ? <Icon className={className + ' product-placeholder'} aria-hidden="true" />
    : <img className={className} src={product.thumbnail} alt="" width="140" height="140"
        loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} />
}

export function Quantity({ product, quantity, change, disabled = false }) {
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
        <span aria-label="Quantity">{quantity}</span>
        <button ref={add} aria-label={`Add one ${product.title}`} disabled={disabled || quantity >= limit} onClick={event => change(product.id, 1, event.currentTarget)}><Plus size={16} /></button>
      </div>
    : <button ref={add} className="add-button" aria-label={`Add ${product.title} to basket`} disabled={disabled || !limit} onClick={event => {
        moveFocus.current = event.detail === 0
        change(product.id, 1, event.currentTarget)
      }}>
        {limit ? <><Plus size={17} /> Add</> : 'Sold out'}
      </button>
}

function categoryOf(product) {
  return categories.slice(1).find(category => category.tags.some(tag => product.tags?.includes(tag)))?.name ?? 'Groceries'
}

export function Store({ products, loading, error, reload, cart, change, navigate, basketFeedback }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(categories[0])
  const [visible, setVisible] = useState(12)
  const featured = [16, 40, 21].map(id => products.find(product => product.id === id)).filter(Boolean)
  const matches = [...products].sort((a, b) => {
    const rank = product => preferred.includes(product.id) ? preferred.indexOf(product.id) : preferred.length + product.id
    return rank(a) - rank(b)
  }).filter(product => (
    (category.tags.length === 0 || category.tags.some(tag => product.tags?.includes(tag))) &&
    (product.title + ' ' + product.tags?.join(' ')).toLowerCase().includes(query.trim().toLowerCase())
  ))

  return <>
    <section className="hero">
      <div className="hero-copy">
        <span className="hero-kicker"><Leaf size={16} /> Grocery delivery in Dhaka</span>
        <h1>Fresh groceries,<br />on your schedule.</h1>
        <p>Find your everyday essentials and pick a delivery time that works for you.</p>
        <div className="hero-actions">
          <a className="button light" href="#groceries">Shop groceries <ArrowRight size={18} /></a>
          <a className="hero-delivery" href="/delivery" onClick={event => navigate(event, '/delivery')}>Delivery details</a>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <span className="hero-orbit orbit-one" />
        <span className="hero-orbit orbit-two" />
        {featured.map(product => <ProductImage key={product.id} product={product} className={`hero-product produce-${product.id}`} eager />)}
        <Sprout className="hero-sprout" size={92} strokeWidth={1.1} />
      </div>
    </section>

    <div className="service-strip">
      <div><Clock3 /><span><strong>Delivery from 2 hours</strong><small>Choose a one-hour window</small></span></div>
      <div><Wallet /><span><strong>৳500 minimum order</strong><small>Calculated after discounts</small></span></div>
      <div><Truck /><span><strong>Free delivery above ৳1,500</strong><small>Across Dhaka</small></span></div>
    </div>

    <section id="groceries" aria-labelledby="grocery-title" className="groceries">
      <div className="section-top">
        <div><h2 id="grocery-title">Shop groceries</h2><p>{loading && !products.length ? 'Loading catalog…' : `${matches.length} products`}</p></div>
        <div className="search">
          <Search size={19} />
          <input type="search" aria-label="Search groceries" placeholder="Search groceries" value={query} onChange={event => { setQuery(event.target.value); setVisible(12) }} />
          {query && <button aria-label="Clear search" onClick={() => setQuery('')}><X size={17} /></button>}
        </div>
      </div>
      <nav className="categories" aria-label="Grocery categories">
        {categories.map(option => <button key={option.name} aria-pressed={option === category} onClick={() => { setCategory(option); setVisible(12) }}>
          <option.icon size={17} /> {option.name}
        </button>)}
      </nav>
      {error && <div className="notice warning" role="status">{error} <button className="text-button" onClick={reload}>Try again</button></div>}
      {loading && !products.length && <div className="product-grid" aria-hidden="true">{Array.from({ length: 8 }, (_, index) => <div key={index} className="skeleton" />)}</div>}
      {!loading && products.length > 0 && !matches.length && <div className="empty">
        <Search size={34} /><h3>No matching groceries</h3><p>Try a different search or category.</p>
        <button className="button secondary" onClick={() => { setQuery(''); setCategory(categories[0]); setVisible(12) }}>Clear filters</button>
      </div>}
      <div className="product-grid">
        {matches.slice(0, visible).map(product => <article key={product.id} className="product">
          <div className="product-image">
            <ProductImage product={product} />
            {basketFeedback?.id === product.id && <span key={basketFeedback.sequence} className="product-added" aria-hidden="true"><Check size={18} /></span>}
          </div>
          <div className="product-details">
            <small>{categoryOf(product)}</small><h3>{product.title}</h3>
            <div className="product-bottom"><strong>{money(product.price)}</strong><Quantity product={product} quantity={cart[product.id] ?? 0} change={change} /></div>
          </div>
        </article>)}
      </div>
      {matches.length > visible && <button className="button secondary show-more" onClick={() => setVisible(value => value + 12)}>Show more groceries <ChevronDown size={18} /></button>}
    </section>
  </>
}

export function Brand() {
  return <span className="brand"><span className="brand-icon"><ShoppingBasket size={22} /></span>Dhaka Basket</span>
}

export function Success({ order }) {
  return <div className="notice success" role="status"><Check size={19}/> Order #{order.id} is confirmed.</div>
}

