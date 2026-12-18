import express from 'express'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'
import { openDatabase } from './database.js'
import { catalogSnapshot } from './snapshot.js'
import { fetchUpstream } from './upstream.js'

const dbPath = process.env.DB_FILE ?? fileURLToPath(new URL('../data/basket.sqlite', import.meta.url))
const app = createApp(openDatabase(dbPath), { fetchUpstream, snapshot: catalogSnapshot })
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
if (existsSync(dist)) {
  app.use(express.static(dist))
  app.get(['/checkout', '/orders', '/login', '/delivery', '/help', '/products/:id'], (_req, res) => res.sendFile('index.html', { root: dist }))
}
const port = Number(process.env.PORT ?? 3001)
app.listen(port, process.env.HOST ?? '127.0.0.1', error => {
  if (error) {
    console.error(`Could not start Dhaka Basket on port ${port}: ${error.message}`)
    process.exitCode = 1
    return
  }
  console.log(`Dhaka Basket API listening at http://localhost:${port}`)
})

