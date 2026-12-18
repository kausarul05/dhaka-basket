export function fetchUpstream(path, options) {
  return fetch(new URL(path, 'https://dummyjson.com'), {
    ...options,
    signal: AbortSignal.timeout(path.startsWith('/auth/') ? 8000 : 2500),
  })
}
