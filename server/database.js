import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { schema } from './schema.js'

export function openDatabase(filename) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true })
  const db = new DatabaseSync(filename, { timeout: 5000 })
  db.exec(['PRAGMA journal_mode = WAL', ...schema].join(';\n'))
  return db
}

