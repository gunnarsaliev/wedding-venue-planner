'use client'

import { useCallback, useSyncExternalStore } from 'react'

/** Same-tab updates (the `storage` event only fires in other tabs). */
const EVENT = 'vv-stored-value'

const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null // storage blocked (private mode, policies)
  }
}

const write = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    return
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: key }))
}

function useStored(key: string): string | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const handler = (e: Event) => {
        if (e instanceof StorageEvent ? e.key === key : (e as CustomEvent<string>).detail === key) onChange()
      }
      window.addEventListener('storage', handler)
      window.addEventListener(EVENT, handler)
      return () => {
        window.removeEventListener('storage', handler)
        window.removeEventListener(EVENT, handler)
      }
    },
    [key],
  )
  // null on the server and during hydration, then the stored value: no mismatch.
  return useSyncExternalStore(subscribe, () => read(key), () => null)
}

/** One of `options`, remembered in localStorage; `fallback` until one is chosen. */
export function useStoredChoice<T extends string>(key: string, options: readonly T[], fallback: T): [T, (next: T) => void] {
  const stored = useStored(key)
  const value = stored !== null && (options as readonly string[]).includes(stored) ? (stored as T) : fallback
  const set = useCallback((next: T) => write(key, next === fallback ? null : next), [key, fallback])
  return [value, set]
}

/** A boolean remembered in localStorage (false until set). */
export function useStoredFlag(key: string): [boolean, (next: boolean | ((current: boolean) => boolean)) => void] {
  const value = useStored(key) === '1'
  const set = useCallback(
    (next: boolean | ((current: boolean) => boolean)) => {
      const resolved = typeof next === 'function' ? next(read(key) === '1') : next
      write(key, resolved ? '1' : null)
    },
    [key],
  )
  return [value, set]
}
