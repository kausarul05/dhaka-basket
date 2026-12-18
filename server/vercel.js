import { createApp } from './app.js'
import { openHostedDatabase } from './hostedDatabase.js'
import { catalogSnapshot } from './snapshot.js'
import { fetchUpstream } from './upstream.js'

const appOptions = { fetchUpstream, snapshot: catalogSnapshot, secureCookies: true }
const publicApi = createApp(null, appOptions)
let hostedApi

export default async function handler(req, res) {
  const path = new URL(req.url, 'http://localhost').pathname
  const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: token } = process.env
  const anonymousSession = path === '/api/session' && !req.headers.cookie?.includes('basket_session=')
  if (path === '/api/products' || anonymousSession || !url || !token) return publicApi(req, res)

  hostedApi ??= openHostedDatabase(url, token)
    .then(database => createApp(database, appOptions))
    .catch(error => {
      console.error('Hosted database initialization failed.', error.code ?? 'UNKNOWN')
      hostedApi = undefined
      return publicApi
    })
  const app = await hostedApi
  return app(req, res)
}
