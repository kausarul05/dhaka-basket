import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export function openDatabase(filename) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true })
  const db = new DatabaseSync(filename, { timeout: 5000 })
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS catalog (
      singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
      products TEXT NOT NULL,
      fetched_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      first_name TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS coupons (
      code TEXT PRIMARY KEY,
      percent INTEGER NOT NULL CHECK (percent BETWEEN 1 AND 100)
    );
    INSERT OR IGNORE INTO coupons VALUES ('FRESH10', 10);
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL,
      request_id TEXT NOT NULL,
      slot_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      details TEXT NOT NULL,
      UNIQUE (user_id, request_id)
    );
    CREATE INDEX IF NOT EXISTS orders_by_slot ON orders(slot_id);
  `)
  return db
}

