import { languageDirection, languageTag } from '../../i18n/languages'
import type { LanguageCode } from '../../i18n/languages'
import type {
  AccentChoice,
  EditorFont,
  EditorWidth,
  InterfaceSize,
  MotionChoice,
  TextSize,
  ThemeChoice,
} from './settings'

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

// The typeface of the editor. The sans-serif one is the one of index.css with no attribute.
export function applyEditorFont(font: EditorFont, root: HTMLElement = document.documentElement) {
  if (font === 'sans') root.removeAttribute('data-editor-font')
  else root.setAttribute('data-editor-font', font)
}

// The width of the column of the editor. Wide is the one of index.css with no attribute.
export function applyEditorWidth(width: EditorWidth, root: HTMLElement = document.documentElement) {
  if (width === 'wide') root.removeAttribute('data-editor-width')
  else root.setAttribute('data-editor-width', width)
}

// The size of the whole interface. Normal has no attribute; index.css scales the root text size
// of each choice, and everything that is measured in rem follows it.
export function applyInterfaceSize(
  size: InterfaceSize,
  root: HTMLElement = document.documentElement,
) {
  if (size === 'normal') root.removeAttribute('data-ui-size')
  else root.setAttribute('data-ui-size', size)
}

// Whether the app moves. "system" has no attribute: index.css then follows the device.
export function applyMotion(motion: MotionChoice, root: HTMLElement = document.documentElement) {
  if (motion === 'system') root.removeAttribute('data-motion')
  else root.setAttribute('data-motion', motion)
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
