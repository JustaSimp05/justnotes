import type { TextSize, ThemeChoice } from './settings'

// "system" has no attribute: the colors follow the light or dark mode of the device.
// Light and dark set the attribute that the color tokens in index.css look for.
export function applyTheme(theme: ThemeChoice, root: HTMLElement = document.documentElement) {
  if (theme === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', theme)
}

// The size of the text of the editor. The normal size has no attribute; index.css sets the
// size of each choice.
export function applyTextSize(size: TextSize, root: HTMLElement = document.documentElement) {
  if (size === 'normal') root.removeAttribute('data-text-size')
  else root.setAttribute('data-text-size', size)
}
