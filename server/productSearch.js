export const maxSearchLength = 100

export function searchProducts(products, query) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return products
  return products.filter(product => {
    const searchable = [product.title, ...(product.tags ?? [])].join(' ').toLowerCase()
    return words.every(word => searchable.includes(word))
  })
}
