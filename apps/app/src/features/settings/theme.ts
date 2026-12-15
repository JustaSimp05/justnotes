import { languageDirection, languageTag } from '../../i18n/languages'
import type { LanguageCode } from '../../i18n/languages'
import type { AccentChoice, TextSize, ThemeChoice } from './settings'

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

// The accent color. Red is the one of index.css with no attribute; the others are painted by
// the rules of index.css that look for this attribute.
export function applyAccent(accent: AccentChoice, root: HTMLElement = document.documentElement) {
  if (accent === 'red') root.removeAttribute('data-accent')
  else root.setAttribute('data-accent', accent)
}

// Tells the browser the language of the page and the direction of its text.
export function applyLanguage(
  language: LanguageCode,
  root: HTMLElement = document.documentElement,
) {
  root.lang = languageTag(language)
  root.dir = languageDirection(language)
}
