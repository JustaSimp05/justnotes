import { emptyTabs, sameTab, tabKey } from './tabs'
import type { Tab, TabsState } from './tabs'

// The open tabs are remembered on this device only: each device has the tabs it was using. They
// are not part of the settings, which are shared between the devices of an account. Only the ids
// are kept, never the titles, so a note of a locked folder gives nothing away.

export const TABS_STORAGE_KEY = 'justnotes.tabs'

type StoredTabs = { version: 1; tabs: Tab[]; active: string | null }

type TabsStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function isTab(value: unknown): value is Tab {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as { kind?: unknown; id?: unknown }
  return (
    (candidate.kind === 'note' || candidate.kind === 'schedule') &&
    typeof candidate.id === 'string' &&
    candidate.id !== ''
  )
}

// What was remembered, or no tabs when there is nothing or it cannot be read. A value that was
// damaged or written by another version is ignored; it never stops the app.
export function loadTabs(storage: TabsStorage): TabsState {
  try {
    const raw = storage.getItem(TABS_STORAGE_KEY)
    if (raw === null) return emptyTabs
    const parsed = JSON.parse(raw) as Partial<StoredTabs> | null
    if (parsed === null || parsed.version !== 1 || !Array.isArray(parsed.tabs)) return emptyTabs
    const tabs: Tab[] = []
    for (const candidate of parsed.tabs) {
      // A tab that appears twice is only one.
      if (isTab(candidate) && !tabs.some((tab) => sameTab(tab, candidate))) {
        tabs.push({ kind: candidate.kind, id: candidate.id })
      }
    }
    const active =
      tabs.find((tab) => tabKey(tab) === parsed.active) ?? tabs[tabs.length - 1] ?? null
    return { tabs, active }
  } catch {
    return emptyTabs
  }
}

export function saveTabs(storage: TabsStorage, state: TabsState): void {
  try {
    if (state.tabs.length === 0) {
      storage.removeItem(TABS_STORAGE_KEY)
      return
    }
    const stored: StoredTabs = {
      version: 1,
      tabs: state.tabs,
      active: state.active === null ? null : tabKey(state.active),
    }
    storage.setItem(TABS_STORAGE_KEY, JSON.stringify(stored))
  } catch {
    // Without room or access to the storage, the tabs are simply not remembered.
  }
}
