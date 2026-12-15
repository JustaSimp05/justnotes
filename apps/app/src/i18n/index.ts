import type { NotesScreenLabels } from '../features/notes/NotesScreen'
import { en } from './en'
import { es } from './es'
import type { LanguageCode } from './languages'

// The texts of the app in each language.
export const LABELS: Record<LanguageCode, NotesScreenLabels> = { es, en }
