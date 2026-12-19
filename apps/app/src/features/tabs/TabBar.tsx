import { useEffect, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

export type TabBarLabels = {
  // The name of the bar of tabs, for screen readers.
  list: string
  // The title shown for a note that has none.
  untitled: string
  // The name of the button that closes a tab, and the key that does the same.
  close: (title: string) => string
  closeKey: string
}

// A small picture before the title tells what kind of tab it is (a note has none).
export type TabItem = { key: string; title: string; icon?: ReactNode }

export type TabBarProps = {
  tabs: TabItem[]
  activeKey: string | null
  labels: TabBarLabels
  onSelect: (key: string) => void
  onClose: (key: string) => void
}

// The tabs of the open notes. Each has its own button to close it, so it works on a phone too.
// The bar slides sideways when there are many tabs, and keeps the one shown in view.
export function TabBar({ tabs, activeKey, labels, onSelect, onClose }: TabBarProps) {
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const shown = list.current?.querySelector('[aria-selected="true"]')
    if (shown instanceof HTMLElement)
      shown.scrollIntoView?.({ inline: 'nearest', block: 'nearest' })
  }, [activeKey, tabs.length])

  function focusTab(key: string) {
    onSelect(key)
    const buttons = list.current?.querySelectorAll<HTMLElement>('[role="tab"]')
    const index = tabs.findIndex((tab) => tab.key === key)
    buttons?.[index]?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>, index: number) {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight'
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft'
    let target: number | null = null
    if (event.key === forward) target = (index + 1) % tabs.length
    else if (event.key === backward) target = (index - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') target = 0
    else if (event.key === 'End') target = tabs.length - 1
    if (target !== null) {
      event.preventDefault()
      const tab = tabs[target]
      if (tab) focusTab(tab.key)
      return
    }
    if (event.key === 'Delete') {
      event.preventDefault()
      const tab = tabs[index]
      if (tab) onClose(tab.key)
    }
  }

  return (
    <div
      ref={list}
      role="tablist"
      aria-label={labels.list}
      className="flex shrink-0 overflow-x-auto border-b border-line bg-surface-raised"
    >
      {tabs.map((tab, index) => {
        const active = tab.key === activeKey
        const title = tab.title.trim() === '' ? labels.untitled : tab.title.trim()
        return (
          <div
            key={tab.key}
            role="presentation"
            className={`flex h-10 w-44 shrink-0 items-center border-e border-line md:w-52 ${
              active
                ? 'border-t-2 border-t-accent bg-surface text-ink'
                : 'border-t-2 border-t-transparent text-ink-muted hover:bg-accent-soft'
            }`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              title={title}
              onClick={() => onSelect(tab.key)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className="h-full min-w-0 flex-1 truncate px-3 text-start text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            >
              {tab.icon ? (
                <span className="me-2 inline-flex align-middle text-accent">{tab.icon}</span>
              ) : null}
              {title}
            </button>
            <button
              type="button"
              tabIndex={active ? 0 : -1}
              aria-label={labels.close(title)}
              title={`${labels.close(title)} (${labels.closeKey})`}
              onClick={() => onClose(tab.key)}
              className="me-1 flex size-7 shrink-0 items-center justify-center rounded-md text-base leading-none hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        )
      })}
    </div>
  )
}
