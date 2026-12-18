import React, { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Link2, Package, ShoppingBasket, Truck } from 'lucide-react'
import { categoryOf, money, ProductCard, ProductImage, productPath, Quantity } from './Store.jsx'
import { minimumOrder } from '../server/rules.js'

export function ProductDetail({ product, products, loading, error, reload, cart, change, navigate, basketFeedback, openBasket }) {
  const [linkStatus, setLinkStatus] = useState('')
  const back = <a className="text-button back" href="/#groceries" onClick={event => navigate(event, '/#groceries')}><ArrowLeft size={17} /> Back to groceries</a>
  if (!product) {
    return <section className="inner-page product-page">
      {back}
      <div className="empty">
        <Package size={32} aria-hidden="true" />
        <h1>{loading ? 'Loading grocery details…' : error ? 'Could not load grocery details' : 'Product not found'}</h1>
        {error && <p>{error}</p>}
        {error && <button className="button secondary" onClick={reload}>Try again</button>}
      </div>
    </section>
  }

  const quantity = cart[product.id] ?? 0
  const category = categoryOf(product)
  const related = products.filter(candidate => candidate.id !== product.id && categoryOf(candidate) === category).slice(0, 4)

  async function copyProductLink() {
    try {
      await navigator.clipboard.writeText(new URL(productPath(product), location.origin).href)
      setLinkStatus('Link copied')
    } catch {
      setLinkStatus('Copy the link from your browser address bar.')
    }
  }

  return <section className="inner-page product-page">
    {back}
    <article className="product-detail" data-basket-product>
      <div className="detail-photo" data-product-image><ProductImage product={product} eager /></div>
      <div className="detail-content">
        <div className="detail-topline">
          <span className="detail-category">{category}</span>
          <button type="button" className="detail-copy" onClick={copyProductLink}>
            {linkStatus === 'Link copied' ? <Check size={16} /> : <Link2 size={16} />} {linkStatus === 'Link copied' ? 'Link copied' : 'Copy link'}
          </button>
        </div>
        <span className="visually-hidden" role="status">{linkStatus}</span>
        {linkStatus && linkStatus !== 'Link copied' && <p className="detail-copy-note">{linkStatus}</p>}
        <h1>{product.title}</h1>
        {product.description && <p className="detail-description">{product.description}</p>}
        <div className="detail-pricing">
          <div><strong>{money(product.price)}</strong><small>per item</small></div>
          {product.stock > 0
            ? <span className="detail-stock"><Check size={16} /> In stock</span>
            : <span className="detail-stock sold-out">Sold out</span>}
        </div>
        <div className="detail-actions">
          <Quantity product={product} quantity={quantity} change={change} addLabel="Add to basket" />
          {quantity > 0 && <button type="button" className="button secondary" onClick={openBasket}><ShoppingBasket size={18} /> View basket</button>}
        </div>
        <a href="/delivery" className="detail-delivery" onClick={event => navigate(event, '/delivery')}>
          <span className="feature-icon"><Truck size={21} /></span>
          <span><strong>Delivery in Dhaka</strong><small>{money(minimumOrder)} minimum order after discounts</small></span>
          <ArrowRight size={18} aria-hidden="true" />
        </a>
      </div>
    </article>
    {related.length > 0 && <section className="related-groceries" aria-labelledby="related-groceries">
      <h2 id="related-groceries">More in {category}</h2>
      <div className="product-grid">
        {related.map(item => <ProductCard key={item.id} product={item}
          quantity={cart[item.id] ?? 0} {...{ change, navigate, basketFeedback }} />)}
      </div>
    </section>}
  </section>
}
