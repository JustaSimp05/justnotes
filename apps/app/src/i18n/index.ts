import type { NotesScreenLabels } from '../features/notes/NotesScreen'
import { ar } from './ar'
import { en } from './en'
import { es } from './es'
import { fr } from './fr'
import { hi } from './hi'
import { ja } from './ja'
import type { LanguageCode } from './languages'
import { pt } from './pt'
import { ru } from './ru'
import { ur } from './ur'
import { zh } from './zh'

// The texts of the app in each language.
export const LABELS: Record<LanguageCode, NotesScreenLabels> = {
  es,
  en,
  fr,
  pt,
  ru,
  zh,
  hi,
  ja,
  ar,
  ur,
}
