import type { ThemeChoice } from './settings'

// "system" has no attribute: the colors follow the light or dark mode of the device.
// Light and dark set the attribute that the color tokens in index.css look for.
export function applyTheme(theme: ThemeChoice, root: HTMLElement = document.documentElement) {
  if (theme === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', theme)
}
