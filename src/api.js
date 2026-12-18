export async function api(path, body, { signal } = {}) {
  let response
  const timeout = AbortSignal.timeout(12000)
  try {
    response = await fetch('/api' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    })
  } catch {
    if (signal?.aborted) throw signal.reason
    throw new Error('The connection timed out or was interrupted. Please try again.')
  }
  if (response.status === 204) return
  const data = await response.json()
  if (!response.ok) throw Object.assign(new Error(data.message), { status: response.status, code: data.code })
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

