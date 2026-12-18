import { takaPerDollar } from './rules.js'

const maxAge = 30 * 60 * 1000

export function createCatalog(db, fetchUpstream, snapshot = []) {
  const read = db?.prepare('SELECT products, fetched_at FROM catalog WHERE singleton = 1')
  const write = db?.prepare('INSERT OR REPLACE INTO catalog VALUES (1, ?, ?)')
  let saved
  let refresh

  async function fetchCatalog() {
    const response = await fetchUpstream('/products/category/groceries?limit=0')
    if (!response.ok) throw new Error('DummyJSON catalog request failed')
    const { products } = await response.json()
    const groceries = products.map(({ id, title, description, price, thumbnail, tags, stock }) => ({
      id, title, description, price: Math.round(price * takaPerDollar), thumbnail, tags, stock,
    }))
    if (!groceries.length) throw new Error('DummyJSON returned an empty catalog')
    saved = { products: groceries, timestamp: Date.now() }
    try {
      await write?.run(JSON.stringify(groceries), saved.timestamp)
    } catch {
      console.warn('Could not save the catalog cache.')
    }
    return groceries
  }

  return async function getCatalog() {
    if (!saved && read) {
      try {
        const record = await read.get()
        if (record && !saved) saved = { products: JSON.parse(record.products), timestamp: record.fetched_at }
      } catch {
        console.warn('Could not read the catalog cache.')
      }
    }
    if (saved && Date.now() - saved.timestamp < maxAge) return saved.products
    refresh ??= fetchCatalog().finally(() => { refresh = undefined })
    if (saved) {
      refresh.catch(() => {})
      return saved.products
    }
    try {
      return await refresh
    } catch {
      if (snapshot.length) return snapshot
      throw Object.assign(new Error('We couldn’t load groceries. Please try again shortly.'), { status: 503, userFacing: true })
    }
  }
}

