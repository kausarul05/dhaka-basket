import groceries from './groceries.json' with { type: 'json' }
import { takaPerDollar } from './rules.js'

export const catalogSnapshot = groceries.map(product => ({
  ...product,
  price: Math.round(product.price * takaPerDollar),
}))

export const savedCatalog = catalogSnapshot.map(product => ({
  ...product,
  thumbnail: '/images/' + product.id + '.webp',
}))
