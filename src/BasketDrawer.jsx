import React, { useLayoutEffect, useRef } from 'react'
import { ArrowRight, ShoppingBasket, X } from 'lucide-react'
import { money, ProductImage, Quantity } from './Store.jsx'
import { minimumOrder } from '../server/rules.js'

export function BasketDrawer({ lines, quantity, subtotal, change, close, checkout, shop }) {
  const dialog = useRef(null)
  const pressedBackdrop = useRef(false)

  useLayoutEffect(() => {
    const panel = dialog.current
    panel.showModal()
    return () => {
      if (panel.open) panel.close()
    }
  }, [])

  function finish(action) {
    dialog.current.close()
    action()
  }

  const shortfall = Math.max(0, minimumOrder - subtotal)

  return <dialog className="basket-drawer" ref={dialog} aria-labelledby="basket-drawer-title"
    onCancel={event => { event.preventDefault(); finish(close) }}
    onPointerDown={event => { pressedBackdrop.current = event.target === event.currentTarget }}
    onClick={event => {
      if (pressedBackdrop.current && event.target === event.currentTarget) finish(close)
      pressedBackdrop.current = false
    }}>
    <div className="basket-drawer-layout">
      <header className="basket-drawer-head">
        <span className="feature-icon"><ShoppingBasket size={22} /></span>
        <div><h2 id="basket-drawer-title">Your basket</h2><p>{quantity} {quantity === 1 ? 'item' : 'items'}</p></div>
        <button className="drawer-close" aria-label="Close basket" autoFocus onClick={() => finish(close)}><X size={20} /></button>
      </header>
      {lines.length === 0 ? <div className="drawer-empty">
        <ShoppingBasket size={34} aria-hidden="true" />
        <h3>Your basket is empty</h3>
        <button className="button primary" onClick={() => finish(shop)}>Shop groceries <ArrowRight size={18} /></button>
      </div> : <>
        <ul className="cart-lines drawer-lines">
          {lines.map(({ product, quantity: count }) => <li className="cart-line" key={product.id}>
            <span className="cart-thumbnail"><ProductImage product={product} eager /></span>
            <div className="cart-line-details"><strong>{product.title}</strong><Quantity product={product} quantity={count} change={change} /></div>
            <div className="cart-line-price"><strong>{money(product.price * count)}</strong></div>
          </li>)}
        </ul>
        <footer className="basket-drawer-footer">
          {shortfall > 0 && <p className="drawer-minimum">Add {money(shortfall)} to reach the {money(minimumOrder)} order minimum.</p>}
          <div className="drawer-subtotal"><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
          <p>Delivery and coupons are calculated at checkout.</p>
          <button className="button primary" onClick={() => finish(checkout)}>Continue to checkout <ArrowRight size={19} /></button>
        </footer>
      </>}
    </div>
  </dialog>
}
