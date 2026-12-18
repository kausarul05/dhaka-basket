import React from 'react'
import { ArrowRight, Banknote, CalendarDays, ChevronDown, CircleHelp, Clock3, MapPin, PackageCheck, Truck, Wallet } from 'lucide-react'
import { deliveryFee, freeDeliveryAbove, minimumOrder } from '../server/rules.js'
import { Brand, money } from './Store.jsx'

const deliveryFacts = [
  { icon: Clock3, title: 'From 2 hours', detail: 'Book a one-hour delivery window, subject to availability.' },
  { icon: CalendarDays, title: '9 AM – 10 PM', detail: 'Delivery windows run daily in Dhaka time.' },
  { icon: Wallet, title: money(deliveryFee) + ' standard delivery', detail: 'Delivery is free above ' + money(freeDeliveryAbove) + ' after discounts.' },
]

const answers = [
  ['What is the minimum order?', `Your groceries must total at least ${money(minimumOrder)} after any coupon is applied. Delivery fees are calculated separately.`],
  ['When is delivery free?', `Delivery is free when your discounted grocery subtotal exceeds ${money(freeDeliveryAbove)}. At that amount or below, delivery costs ${money(deliveryFee)}.`],
  ['What if my delivery window fills up?', 'Choose another time or day at checkout. Your basket and address stay in place if the slot fills while you are ordering.'],
  ['How do I use a coupon?', 'Enter the code in the basket summary at checkout and select Apply. If the discount takes you below the minimum, add groceries or remove the coupon.'],
  ['How do I pay and where can I see my order?', 'Payment is due on delivery. Once you confirm checkout, sign in to My Orders to see your items, address, delivery window and total.'],
]

function RouteLink({ href, navigate, children, className }) {
  return <a className={className} href={href} onClick={event => navigate(event, href)}>{children}</a>
}

export function DeliveryPage({ navigate }) {
  return <section className="inner-page info-page">
    <div className="info-hero">
      <div><span className="info-kicker"><MapPin size={16} /> Dhaka, Bangladesh</span><h1>Delivery</h1>
        <p>Choose when your groceries arrive. See our delivery hours, fees and booking rules before you shop.</p>
      </div>
      <Truck className="info-hero-icon" aria-hidden="true" strokeWidth={1.1} />
    </div>
    <div className="info-grid">
      {deliveryFacts.map(({ icon: Icon, title, detail }) => <article className="panel info-card" key={title}>
        <span className="feature-icon"><Icon size={23} /></span><h2>{title}</h2><p>{detail}</p>
      </article>)}
    </div>
    <div className="info-next panel">
      <div><h2>Book your delivery at checkout</h2><p>Enter your Dhaka address and select an available window. Your basket needs at least {money(minimumOrder)} in groceries after discounts.</p></div>
      <RouteLink href="/checkout" navigate={navigate} className="button primary">Go to checkout <ArrowRight size={18} /></RouteLink>
    </div>
  </section>
}

export function HelpPage({ navigate }) {
  return <section className="inner-page info-page">
    <div className="info-hero help-hero">
      <div><span className="info-kicker"><CircleHelp size={16} /> Help centre</span><h1>How can we help?</h1>
        <p>Find answers about delivery windows, coupons and your orders.</p>
      </div>
      <CircleHelp className="info-hero-icon" aria-hidden="true" strokeWidth={1.1} />
    </div>
    <div className="help-layout">
      <section aria-labelledby="questions-heading">
        <h2 id="questions-heading">Common questions</h2>
        <div className="faq-list">
          {answers.map(([question, answer]) => <details key={question}>
            <summary>{question}<ChevronDown size={17} aria-hidden="true" /></summary>
            <p>{answer}</p>
          </details>)}
        </div>
      </section>
      <aside className="help-links" aria-label="Related pages">
        <RouteLink href="/orders" navigate={navigate}><span className="feature-icon"><PackageCheck size={22} /></span><span><strong>My Orders</strong><small>See your delivery and order details</small></span><ArrowRight size={18} /></RouteLink>
        <RouteLink href="/delivery" navigate={navigate}><span className="feature-icon"><Truck size={22} /></span><span><strong>Delivery information</strong><small>Hours, fees and booking</small></span><ArrowRight size={18} /></RouteLink>
      </aside>
    </div>
  </section>
}

export function Footer({ navigate }) {
  return <footer className="site-footer">
    <div className="footer-inner">
      <div className="footer-main">
        <div className="footer-brand">
          <RouteLink href="/" navigate={navigate}><Brand /></RouteLink>
          <p>Everyday groceries delivered to your door in Dhaka.</p>
          <span><MapPin size={17} /> Dhaka, Bangladesh</span>
        </div>
        <nav className="footer-nav" aria-label="Shopping links">
          <h2>Shop</h2>
          <RouteLink href="/" navigate={navigate}>Browse groceries</RouteLink>
          <RouteLink href="/checkout" navigate={navigate}>Your basket</RouteLink>
          <RouteLink href="/orders" navigate={navigate}>My Orders</RouteLink>
        </nav>
        <nav className="footer-nav" aria-label="Customer information">
          <h2>Help & delivery</h2>
          <RouteLink href="/delivery" navigate={navigate}>Delivery information</RouteLink>
          <RouteLink href="/help" navigate={navigate}>Common questions</RouteLink>
        </nav>
        <div className="footer-delivery">
          <span className="feature-icon"><Truck size={23} /></span>
          <div><strong>Delivery hours</strong><p>Daily · 9 AM – 10 PM</p></div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Dhaka Basket</span>
        <span><Banknote size={17} /> Cash on delivery</span>
      </div>
    </div>
  </footer>
}
