// The settings of the app. Each setting has a default, a check for the values it accepts, and
// the time of its last change. The time is what lets the newest change win when the settings
// are shared between the devices of one account.

import { isLanguageChoice } from '../../i18n/languages'
import type { LanguageChoice } from '../../i18n/languages'
import { isHexColor } from '../colors/colors'
import type { ShortcutOverrides } from '../editor/shortcuts'

export type ThemeChoice = 'system' | 'light' | 'dark'

export type TextSize = 'small' | 'normal' | 'large'

// The typeface of the text of the editor.
export type EditorFont = 'sans' | 'serif' | 'mono'

// How wide the column of the editor is. Wide is all the room there is, as it always was.
export type EditorWidth = 'narrow' | 'medium' | 'wide'

// How big the whole interface is: the buttons, the menus and the texts. Normal is 100%.
export type InterfaceSize = 'compact' | 'normal' | 'large' | 'xlarge'

// Whether the app moves: "system" follows the setting of the device to reduce motion.
export type MotionChoice = 'system' | 'reduced' | 'full'

// The order of the list of notes.
export type NoteSort = 'edited' | 'created' | 'title'

// What each note of the list shows: its title alone, or also its date and the start of its text.
export type NoteListView = 'title' | 'preview'

// How many automatic restore points are kept (the oldest are forgotten first).
export const RESTORE_POINTS_KEEP_CHOICES = [3, 7, 14, 30] as const
export type RestorePointsKeep = (typeof RESTORE_POINTS_KEEP_CHOICES)[number]

// How often the app makes an automatic restore point: every time it opens, once a day or once a
// week. A point is only made when something changed since the last one.
export type RestorePointsEvery = 'open' | 'day' | 'week'

// The colors the user can pick for the accent. Yellow is not here on purpose: it is reserved for
// notes in conflict. The colors themselves are in index.css.
export const ACCENT_CHOICES = ['red', 'orange', 'green', 'teal', 'blue', 'violet', 'pink'] as const
export type AccentChoice = (typeof ACCENT_CHOICES)[number]

export type SettingsValues = {
  theme: ThemeChoice
  textSize: TextSize
  accent: AccentChoice
  editorFont: EditorFont
  editorWidth: EditorWidth
  interfaceSize: InterfaceSize
  motion: MotionChoice
  noteSort: NoteSort
  noteListView: NoteListView
  // The language of the app. Spanish until the user chooses another or "system".
  language: LanguageChoice
  // The shortcuts the user changed, by action. An action that is not here has its default.
  shortcuts: ShortcutOverrides
  // The colors the user chose lately for folders, the last one first.
  recentColors: string[]
  // Whether the app makes restore points by itself. Off stops only those: the safety copies made
  // before an import, a deletion for good or a restore are made anyway, and so are the ones that
  // already exist kept.
  restorePointsOn: boolean
  restorePointsKeep: RestorePointsKeep
  restorePointsEvery: RestorePointsEvery
  // The schedule the user is taking now, or an empty text when none is marked. It is of this
  // device only, like the rest of the settings.
  currentScheduleId: string
}

export type SettingKey = keyof SettingsValues

export const DEFAULT_SETTINGS: SettingsValues = {
  theme: 'system',
  textSize: 'normal',
  accent: 'red',
  editorFont: 'sans',
  editorWidth: 'wide',
  interfaceSize: 'normal',
  motion: 'system',
  noteSort: 'edited',
  noteListView: 'title',
  language: 'es',
  shortcuts: {},
  recentColors: [],
  restorePointsOn: true,
  restorePointsKeep: 7,
  restorePointsEvery: 'day',
  currentScheduleId: '',
}

// What is kept on the device: only the settings the user changed.
export type StoredSetting<K extends SettingKey> = { value: SettingsValues[K]; updatedAt: number }
export type StoredSettings = { [K in SettingKey]?: StoredSetting<K> }

const ACCEPTED_VALUES: { [K in SettingKey]: (value: unknown) => value is SettingsValues[K] } = {
  theme: (value): value is ThemeChoice =>
    value === 'system' || value === 'light' || value === 'dark',
  textSize: (value): value is TextSize =>
    value === 'small' || value === 'normal' || value === 'large',
  accent: (value): value is AccentChoice => ACCENT_CHOICES.some((accent) => accent === value),
  editorFont: (value): value is EditorFont =>
    value === 'sans' || value === 'serif' || value === 'mono',
  editorWidth: (value): value is EditorWidth =>
    value === 'narrow' || value === 'medium' || value === 'wide',
  interfaceSize: (value): value is InterfaceSize =>
    value === 'compact' || value === 'normal' || value === 'large' || value === 'xlarge',
  motion: (value): value is MotionChoice =>
    value === 'system' || value === 'reduced' || value === 'full',
  noteSort: (value): value is NoteSort =>
    value === 'edited' || value === 'created' || value === 'title',
  noteListView: (value): value is NoteListView => value === 'title' || value === 'preview',
  language: isLanguageChoice,
  shortcuts: (value): value is ShortcutOverrides =>
    isRecord(value) && Object.values(value).every((shortcut) => typeof shortcut === 'string'),
  recentColors: (value): value is string[] => Array.isArray(value) && value.every(isHexColor),
  restorePointsOn: (value): value is boolean => typeof value === 'boolean',
  restorePointsKeep: (value): value is RestorePointsKeep =>
    RESTORE_POINTS_KEEP_CHOICES.some((choice) => choice === value),
  restorePointsEvery: (value): value is RestorePointsEvery =>
    value === 'open' || value === 'day' || value === 'week',
  currentScheduleId: (value): value is string => typeof value === 'string',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readSetting<K extends SettingKey>(
  key: K,
  raw: Record<string, unknown>,
): StoredSetting<K> | undefined {
  const entry = raw[key]
  if (!isRecord(entry)) return undefined
  const { value, updatedAt } = entry
  if (!ACCEPTED_VALUES[key](value) || typeof updatedAt !== 'number') return undefined
  return { value, updatedAt }
}

// Reads what was saved. Anything that is broken or unknown is ignored, never an error.
export function parseStoredSettings(text: string | null): StoredSettings {
  if (text === null) return {}
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return {}
  }
  if (!isRecord(raw)) return {}
  const stored: StoredSettings = {}
  const theme = readSetting('theme', raw)
  if (theme) stored.theme = theme
  const textSize = readSetting('textSize', raw)
  if (textSize) stored.textSize = textSize
  const accent = readSetting('accent', raw)
  if (accent) stored.accent = accent
  const editorFont = readSetting('editorFont', raw)
  if (editorFont) stored.editorFont = editorFont
  const editorWidth = readSetting('editorWidth', raw)
  if (editorWidth) stored.editorWidth = editorWidth
  const interfaceSize = readSetting('interfaceSize', raw)
  if (interfaceSize) stored.interfaceSize = interfaceSize
  const motion = readSetting('motion', raw)
  if (motion) stored.motion = motion
  const noteSort = readSetting('noteSort', raw)
  if (noteSort) stored.noteSort = noteSort
  const noteListView = readSetting('noteListView', raw)
  if (noteListView) stored.noteListView = noteListView
  const language = readSetting('language', raw)
  if (language) stored.language = language
  const shortcuts = readSetting('shortcuts', raw)
  if (shortcuts) stored.shortcuts = shortcuts
  const recentColors = readSetting('recentColors', raw)
  if (recentColors) stored.recentColors = recentColors
  const restorePointsOn = readSetting('restorePointsOn', raw)
  if (restorePointsOn) stored.restorePointsOn = restorePointsOn
  const restorePointsKeep = readSetting('restorePointsKeep', raw)
  if (restorePointsKeep) stored.restorePointsKeep = restorePointsKeep
  const restorePointsEvery = readSetting('restorePointsEvery', raw)
  if (restorePointsEvery) stored.restorePointsEvery = restorePointsEvery
  const currentScheduleId = readSetting('currentScheduleId', raw)
  if (currentScheduleId) stored.currentScheduleId = currentScheduleId
  return stored
}

// The value of every setting: the saved one, or the default.
export function resolveSettings(stored: StoredSettings): SettingsValues {
  return {
    theme: stored.theme?.value ?? DEFAULT_SETTINGS.theme,
    textSize: stored.textSize?.value ?? DEFAULT_SETTINGS.textSize,
    accent: stored.accent?.value ?? DEFAULT_SETTINGS.accent,
    editorFont: stored.editorFont?.value ?? DEFAULT_SETTINGS.editorFont,
    editorWidth: stored.editorWidth?.value ?? DEFAULT_SETTINGS.editorWidth,
    interfaceSize: stored.interfaceSize?.value ?? DEFAULT_SETTINGS.interfaceSize,
    motion: stored.motion?.value ?? DEFAULT_SETTINGS.motion,
    noteSort: stored.noteSort?.value ?? DEFAULT_SETTINGS.noteSort,
    noteListView: stored.noteListView?.value ?? DEFAULT_SETTINGS.noteListView,
    language: stored.language?.value ?? DEFAULT_SETTINGS.language,
    shortcuts: stored.shortcuts?.value ?? DEFAULT_SETTINGS.shortcuts,
    recentColors: stored.recentColors?.value ?? DEFAULT_SETTINGS.recentColors,
    restorePointsOn: stored.restorePointsOn?.value ?? DEFAULT_SETTINGS.restorePointsOn,
    restorePointsKeep: stored.restorePointsKeep?.value ?? DEFAULT_SETTINGS.restorePointsKeep,
    restorePointsEvery: stored.restorePointsEvery?.value ?? DEFAULT_SETTINGS.restorePointsEvery,
    currentScheduleId: stored.currentScheduleId?.value ?? DEFAULT_SETTINGS.currentScheduleId,
  }
}

export function withSetting<K extends SettingKey>(
  stored: StoredSettings,
  key: K,
  value: SettingsValues[K],
  now: number,
): StoredSettings {
  return { ...stored, [key]: { value, updatedAt: now } }
}
