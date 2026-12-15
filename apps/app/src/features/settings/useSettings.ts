import { useContext, useEffect, useSyncExternalStore } from 'react'
import { resolveSettings } from './settings'
import type { SettingKey, SettingsValues } from './settings'
import { getDefaultStore, SettingsContext } from './settingsContext'
import { applyTheme } from './theme'

export function useSetting<K extends SettingKey>(
  key: K,
): [SettingsValues[K], (value: SettingsValues[K]) => void] {
  const store = useContext(SettingsContext) ?? getDefaultStore()
  const stored = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return [resolveSettings(stored)[key], (value) => store.set(key, value)]
}

// Keeps the page painted with the theme of the settings. Call it once, at the top of the app.
export function useApplyTheme() {
  const [theme] = useSetting('theme')
  useEffect(() => {
    applyTheme(theme)
  }, [theme])
}
