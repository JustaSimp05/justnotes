// The tabs of the app: what is open, and which one is shown. It is only what the screen shows;
// nothing here touches the notes or the schedules. A tab is a note or a schedule.

export type TabKind = 'note' | 'schedule'

export type Tab = { kind: TabKind; id: string }

export type TabsState = {
  tabs: Tab[]
  // The tab that is shown. It is always one of `tabs`, or null when there are none.
  active: Tab | null
}

export const emptyTabs: TabsState = { tabs: [], active: null }

export function tabKey(tab: Tab): string {
  return `${tab.kind}:${tab.id}`
}

export function sameTab(a: Tab | null, b: Tab | null): boolean {
  return a !== null && b !== null && tabKey(a) === tabKey(b)
}

// Opens a tab at the end, or only shows it when it is already open.
export function openTab(state: TabsState, tab: Tab): TabsState {
  const open = state.tabs.find((candidate) => sameTab(candidate, tab))
  return { tabs: open ? state.tabs : [...state.tabs, tab], active: open ?? tab }
}

// Closes a tab. If it was the one shown, the one that took its place is shown (the next one, or
// the one before when it was the last).
export function closeTab(state: TabsState, tab: Tab): TabsState {
  const index = state.tabs.findIndex((candidate) => sameTab(candidate, tab))
  if (index === -1) return state
  const tabs = state.tabs.filter((_, position) => position !== index)
  const active = sameTab(state.active, tab)
    ? (tabs[index] ?? tabs[index - 1] ?? null)
    : state.active
  return { tabs, active }
}

// Takes out the tabs that cannot be shown (a note that was deleted, or one in a locked folder).
// It gives back the same object when every tab is fine.
export function reconcileTabs(state: TabsState, exists: (tab: Tab) => boolean): TabsState {
  let result = state
  for (const tab of state.tabs) {
    if (!exists(tab)) result = closeTab(result, tab)
  }
  return result
}
