import { createContext, useContext } from 'react'

const prefix = '/assisted'

export const AssistedContext = createContext(false)
export const useAssisted = () => useContext(AssistedContext)

export const isAssisted = pathname => pathname === prefix || pathname.startsWith(`${prefix}/`)

// Both modes share one set of screens, so a screen keeps its photos and text when the mode changes.
export const basePath = pathname => isAssisted(pathname) ? pathname.slice(prefix.length) || '/' : pathname

export function modePath(path, assisted) {
  if (!assisted) return path
  return path === '/' ? prefix : prefix + path
}
