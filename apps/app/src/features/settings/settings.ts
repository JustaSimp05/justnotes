// The settings of the app. Each setting has a default, a check for the values it accepts, and
// the time of its last change. The time is what lets the newest change win when the settings
// are shared between the devices of one account.

import type { ShortcutOverrides } from '../editor/shortcuts'

export type ThemeChoice = 'system' | 'light' | 'dark'

export type TextSize = 'small' | 'normal' | 'large'

export type SettingsValues = {
  theme: ThemeChoice
  textSize: TextSize
  // The shortcuts the user changed, by action. An action that is not here has its default.
  shortcuts: ShortcutOverrides
}

export type SettingKey = keyof SettingsValues

export const DEFAULT_SETTINGS: SettingsValues = {
  theme: 'system',
  textSize: 'normal',
  shortcuts: {},
}

// What is kept on the device: only the settings the user changed.
export type StoredSetting<K extends SettingKey> = { value: SettingsValues[K]; updatedAt: number }
export type StoredSettings = { [K in SettingKey]?: StoredSetting<K> }

const ACCEPTED_VALUES: { [K in SettingKey]: (value: unknown) => value is SettingsValues[K] } = {
  theme: (value): value is ThemeChoice =>
    value === 'system' || value === 'light' || value === 'dark',
  textSize: (value): value is TextSize =>
    value === 'small' || value === 'normal' || value === 'large',
  shortcuts: (value): value is ShortcutOverrides =>
    isRecord(value) && Object.values(value).every((shortcut) => typeof shortcut === 'string'),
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
  const shortcuts = readSetting('shortcuts', raw)
  if (shortcuts) stored.shortcuts = shortcuts
  return stored
}

// The value of every setting: the saved one, or the default.
export function resolveSettings(stored: StoredSettings): SettingsValues {
  return {
    theme: stored.theme?.value ?? DEFAULT_SETTINGS.theme,
    textSize: stored.textSize?.value ?? DEFAULT_SETTINGS.textSize,
    shortcuts: stored.shortcuts?.value ?? DEFAULT_SETTINGS.shortcuts,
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
