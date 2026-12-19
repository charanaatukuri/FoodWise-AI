// Where the app and its API live. Locally both are empty: the app is at / and the dev server passes /api on.
const trim = text => (text ?? '').trim().replace(/\/+$/, '')

export const apiBase = trim(import.meta.env?.VITE_API_BASE_URL)
export const apiUrl = (path, base = apiBase) => `${trim(base)}${path}`

// Vite's base without its last slash, as React Router wants it.
export const routerBase = trim(import.meta.env?.BASE_URL) || '/'

// 404.html remembers the address that GitHub Pages did not know. Only an address inside the app is opened.
export function rememberedAddress(storage, base = routerBase) {
  try {
    const address = storage.getItem('foodwise.address')
    storage.removeItem('foodwise.address')
    const root = base === '/' ? '/' : `${base}/`
    return address?.startsWith(root) && !address.startsWith('//') ? address : null
  } catch {
    return null
  }
}

// This runs when the file is loaded, so it must be the first import of main.jsx.
if (typeof window !== 'undefined') {
  const address = rememberedAddress(window.sessionStorage)
  if (address) window.history.replaceState(null, '', address)
}
