import { takaPerDollar } from './rules.js'

const maxAge = 30 * 60 * 1000

export function createCatalog(db, fetchUpstream, snapshot = []) {
  const read = db.prepare('SELECT products, fetched_at FROM catalog WHERE singleton = 1')
  const write = db.prepare('INSERT OR REPLACE INTO catalog VALUES (1, ?, ?)')
  let refresh

  async function fetchCatalog() {
    const response = await fetchUpstream('/products/category/groceries?limit=0')
    if (!response.ok) throw new Error('DummyJSON catalog request failed')
    const { products } = await response.json()
    const groceries = products.map(({ id, title, description, price, thumbnail, tags, stock }) => ({
      id, title, description, price: Math.round(price * takaPerDollar), thumbnail, tags, stock,
    }))
    if (!groceries.length) throw new Error('DummyJSON returned an empty catalog')
    write.run(JSON.stringify(groceries), Date.now())
    return groceries
  }

  return async function getCatalog() {
    const saved = read.get()
    const savedProducts = saved && JSON.parse(saved.products)
    if (saved && Date.now() - saved.fetched_at < maxAge) return savedProducts
    refresh ??= fetchCatalog().finally(() => { refresh = undefined })
    if (savedProducts) {
      refresh.catch(() => {})
      return savedProducts
    }
    try {
      return await refresh
    } catch {
      if (snapshot.length) return snapshot
      throw Object.assign(new Error('The grocery catalog is temporarily unavailable. Please try again.'), { status: 503 })
    }
  }
}

