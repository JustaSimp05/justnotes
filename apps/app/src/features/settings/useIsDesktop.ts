import { useSyncExternalStore } from 'react'

// A mouse and a hover: a computer, not a phone or a tablet. Phones have no physical keyboard
// to use shortcuts with, so the shortcuts are only shown here.
const DESKTOP_QUERY = '(hover: hover) and (pointer: fine)'

function subscribe(listener: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {}
  const query = window.matchMedia(DESKTOP_QUERY)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

function getSnapshot() {
  return typeof window.matchMedia === 'function' && window.matchMedia(DESKTOP_QUERY).matches
}

export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot)
}
