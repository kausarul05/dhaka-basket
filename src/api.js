function unavailableMessage(path, method) {
  const endpoint = path.split('?')[0]
  if (endpoint === '/products') return 'We couldn’t load groceries. Try again in a moment.'
  if (endpoint === '/login' || endpoint === '/session') return 'Sign-in is temporarily unavailable. Try again in a moment.'
  if (endpoint === '/logout') return 'We couldn’t sign you out. Try again in a moment.'
  if (endpoint === '/slots') return 'We couldn’t load delivery times. Try again in a moment.'
  if (endpoint === '/coupons/validate') return 'We couldn’t check your coupon. Try again in a moment.'
  if (endpoint === '/orders' && method === 'POST') return 'We couldn’t confirm your order. Try again to check or complete it.'
  if (endpoint === '/orders') return 'We couldn’t load your orders. Try again in a moment.'
  return 'We couldn’t complete that request. Try again in a moment.'
}

export async function api(path, body, { signal } = {}) {
  const method = body === undefined ? 'GET' : 'POST'
  const unavailable = status => Object.assign(new Error(unavailableMessage(path, method)), { status })
  const timeout = AbortSignal.timeout(12000)
  let response, data
  try {
    response = await fetch('/api' + path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? { Accept: 'application/json' } : {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    })
    if (response.status === 204) return
    if (!response.headers.get('content-type')?.includes('application/json')) throw unavailable(502)
    data = await response.json()
    if (data === null || typeof data !== 'object') throw unavailable(502)
  } catch {
    if (signal?.aborted) throw signal.reason
    throw unavailable(502)
  }
  if (!response.ok) {
    if (response.status >= 500 || typeof data.message !== 'string') throw unavailable(response.status)
    throw Object.assign(new Error(data.message), { status: response.status, code: data.code })
  }
  return data
}

export function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

export function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Browsing and ordering still work when browser storage is disabled.
  }
}

