import express from 'express'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'
import { openDatabase } from './database.js'
import { takaPerDollar } from './rules.js'

const dbPath = process.env.DB_FILE ?? fileURLToPath(new URL('../data/basket.sqlite', import.meta.url))
const rawSnapshot = JSON.parse(readFileSync(new URL('./groceries.json', import.meta.url), 'utf8'))
const snapshot = rawSnapshot.map(product => ({ ...product, price: Math.round(product.price * takaPerDollar) }))
const fetchUpstream = (path, options) => fetch(new URL(path, 'https://dummyjson.com'), {
  ...options, signal: AbortSignal.timeout(path.startsWith('/auth/') ? 8000 : 2500),
})

const app = createApp(openDatabase(dbPath), { fetchUpstream, snapshot })
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
if (existsSync(dist)) {
  app.use(express.static(dist))
  app.get(['/checkout', '/orders', '/login', '/delivery', '/help', '/products/:id'], (_req, res) => res.sendFile('index.html', { root: dist }))
}
const port = Number(process.env.PORT ?? 3001)
app.listen(port, '127.0.0.1', error => {
  if (error) {
    console.error(`Could not start Dhaka Basket on port ${port}: ${error.message}`)
    process.exitCode = 1
    return
  }
  console.log(`Dhaka Basket API listening at http://localhost:${port}`)
})

