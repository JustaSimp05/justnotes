import { parseStoredSettings, withSetting } from './settings'
import type { SettingKey, SettingsValues, StoredSettings } from './settings'

export const SETTINGS_STORAGE_KEY = 'justnotes.settings'

export type SettingsStore = {
  // The same object until a setting changes, as React needs.
  getSnapshot: () => StoredSettings
  subscribe: (listener: () => void) => () => void
  set: <K extends SettingKey>(key: K, value: SettingsValues[K]) => void
}

type StoreOptions = {
  now?: () => number
  // The window whose "storage" events tell that another tab changed the settings.
  events?: Pick<Window, 'addEventListener' | 'removeEventListener'>
}

// The settings live on the device, so they load right away and work without internet.
export function createSettingsStore(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  { now = Date.now, events }: StoreOptions = {},
): SettingsStore {
  function load(): StoredSettings {
    try {
      return parseStoredSettings(storage.getItem(SETTINGS_STORAGE_KEY))
    } catch {
      return {}
    }
  }

  let current = load()
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())

  // Another tab or window of the app changed the settings.
  function handleStorage(event: Event) {
    if ((event as StorageEvent).key !== SETTINGS_STORAGE_KEY) return
    current = load()
    notify()
  }

  return {
    getSnapshot: () => current,
    subscribe(listener) {
      listeners.add(listener)
      events?.addEventListener('storage', handleStorage)
      return () => {
        listeners.delete(listener)
        events?.removeEventListener('storage', handleStorage)
      }
    },
    set(key, value) {
      current = withSetting(current, key, value, now())
      try {
        storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(current))
      } catch {
        // The change still works until the app is closed.
      }
      notify()
    },
  }
}
