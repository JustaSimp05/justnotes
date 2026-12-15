import { useContext, useEffect, useSyncExternalStore } from 'react'
import { resolveSettings } from './settings'
import type { SettingKey, SettingsValues } from './settings'
import { getDefaultStore, SettingsContext } from './settingsContext'
import { resolveLanguage } from '../../i18n/languages'
import type { LanguageCode } from '../../i18n/languages'
import {
  applyAccent,
  applyEditorFont,
  applyEditorWidth,
  applyInterfaceSize,
  applyLanguage,
  applyMotion,
  applyTextSize,
  applyTheme,
} from './theme'

export function useSetting<K extends SettingKey>(
  key: K,
): [SettingsValues[K], (value: SettingsValues[K]) => void] {
  const store = useContext(SettingsContext) ?? getDefaultStore()
  const stored = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return [resolveSettings(stored)[key], (value) => store.set(key, value)]
}

// The language the app is in: the one chosen in the settings, or the one of the device.
export function useLanguage(): LanguageCode {
  const [choice] = useSetting('language')
  return resolveLanguage(choice, navigator.languages)
}

// Keeps the page painted with the theme, the text size, the accent, the editor and the language of the settings.
// Call it once, at the top of the app.
export function useApplyAppearance() {
  const [theme] = useSetting('theme')
  const [textSize] = useSetting('textSize')
  const [accent] = useSetting('accent')
  const [editorFont] = useSetting('editorFont')
  const [editorWidth] = useSetting('editorWidth')
  const [interfaceSize] = useSetting('interfaceSize')
  const [motion] = useSetting('motion')
  const language = useLanguage()
  useEffect(() => {
    applyTheme(theme)
  }, [theme])
  useEffect(() => {
    applyTextSize(textSize)
  }, [textSize])
  useEffect(() => {
    applyAccent(accent)
  }, [accent])
  useEffect(() => {
    applyEditorFont(editorFont)
  }, [editorFont])
  useEffect(() => {
    applyEditorWidth(editorWidth)
  }, [editorWidth])
  useEffect(() => {
    applyInterfaceSize(interfaceSize)
  }, [interfaceSize])
  useEffect(() => {
    applyMotion(motion)
  }, [motion])
  useEffect(() => {
    applyLanguage(language)
  }, [language])
}
