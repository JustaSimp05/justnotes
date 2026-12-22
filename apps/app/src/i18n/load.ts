import type { NotesScreenLabels } from '../features/notes/NotesScreen'
import { es } from './es'
import type { LanguageCode } from './languages'

// The texts of each language are a piece of the app of their own, read only when that language is
// used, so opening the app does not read the other nine. Spanish comes with the app: it is what is
// shown if the texts of another language cannot be read. The pieces are files of the installed
// app, so this needs no internet.
const loaders: Record<Exclude<LanguageCode, 'es'>, () => Promise<NotesScreenLabels>> = {
  en: () => import('./en').then((module) => module.en),
  fr: () => import('./fr').then((module) => module.fr),
  pt: () => import('./pt').then((module) => module.pt),
  ru: () => import('./ru').then((module) => module.ru),
  zh: () => import('./zh').then((module) => module.zh),
  hi: () => import('./hi').then((module) => module.hi),
  ja: () => import('./ja').then((module) => module.ja),
  ar: () => import('./ar').then((module) => module.ar),
  ur: () => import('./ur').then((module) => module.ur),
}

const loaded = new Map<LanguageCode, NotesScreenLabels>([['es', es]])

export const FALLBACK_LABELS = es

// The texts of a language if they were already read.
export function loadedLabels(code: LanguageCode): NotesScreenLabels | undefined {
  return loaded.get(code)
}

export async function loadLabels(code: LanguageCode): Promise<NotesScreenLabels> {
  const known = loaded.get(code)
  if (known !== undefined || code === 'es') return known ?? es
  const labels = await loaders[code]()
  loaded.set(code, labels)
  return labels
}
