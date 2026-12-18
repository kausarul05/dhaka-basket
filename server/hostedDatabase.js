import { createClient } from '@libsql/client/web'
import { schema } from './schema.js'

export async function prepareHostedDatabase(client) {
  try {
    await client.batch(schema, 'write')
  } catch (error) {
    client.close()
    throw error
  }
  return {
    prepare(sql) {
      const execute = args => client.execute({ sql, args })
      return {
        get: async (...args) => (await execute(args)).rows[0],
        all: async (...args) => (await execute(args)).rows,
        run: (...args) => execute(args),
      }
    },
    close: () => client.close(),
  }
}

export function openHostedDatabase(url, authToken) {
  return prepareHostedDatabase(createClient({ url, authToken }))
}
