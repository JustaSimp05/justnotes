import type { NotesScreenLabels } from '../features/notes/NotesScreen'
import { en } from './en'
import { es } from './es'
import { fr } from './fr'
import type { LanguageCode } from './languages'
import { pt } from './pt'
import { ru } from './ru'

// The texts of the app in each language.
export const LABELS: Record<LanguageCode, NotesScreenLabels> = { es, en, fr, pt, ru }
