import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import {
  DEFAULT_SHORTCUTS,
  resolveShortcuts,
  sameShortcut,
  shortcutFromEvent,
} from '../editor/shortcuts'
import { checkShortcut } from './shortcutRules'
import { listShortcuts } from './shortcutList'
import type { ShortcutId } from './shortcutList'
import { useSetting } from './useSettings'

export type ShortcutsLabels = {
  title: string
  description: string
  // Name of each action, by action id.
  names: Record<ShortcutId, string>
  change: string
  // Shown in the place of the keys while the app waits for the new ones.
  recording: string
  restore: string
  restoreAll: string
  errors: {
    needsModifier: string
    reserved: string
    // The name of the action that already has those keys.
    conflict: (otherName: string) => string
  }
}

type RowError = { id: ShortcutId; message: string }

const buttonStyles =
  'rounded-lg border border-line px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent'

export function ShortcutsSection({ labels }: { labels: ShortcutsLabels }) {
  const [overrides, setOverrides] = useSetting('shortcuts')
  const [recording, setRecording] = useState<ShortcutId | null>(null)
  const [error, setError] = useState<RowError | null>(null)
  const recorderRef = useRef<HTMLButtonElement>(null)

  const current = resolveShortcuts(overrides)
  const shortcuts = listShortcuts(overrides)
  const anyChanged = shortcuts.some((shortcut) => shortcut.changed)

  // The button that waits for the keys takes the keyboard.
  useEffect(() => {
    if (recording !== null) recorderRef.current?.focus()
  }, [recording])

  function setShortcut(id: ShortcutId, shortcut: string | null) {
    const next = { ...overrides }
    const original = DEFAULT_SHORTCUTS[id]
    if (shortcut === null || (original !== undefined && sameShortcut(shortcut, original))) {
      delete next[id]
    } else {
      next[id] = shortcut
    }
    setOverrides(next)
  }

  function handleRecordKey(event: KeyboardEvent<HTMLButtonElement>, id: ShortcutId) {
    // While the app waits for keys, nothing else may use them (not even Esc or Tab).
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Escape') {
      setRecording(null)
      return
    }
    const shortcut = shortcutFromEvent(event.nativeEvent)
    // Only modifiers are down: wait for the other key.
    if (shortcut === null) return

    const check = checkShortcut(id, shortcut, current)
    setRecording(null)
    if (check.ok) {
      setShortcut(id, shortcut)
      return
    }
    if (check.reason === 'conflict') {
      setError({ id, message: labels.errors.conflict(labels.names[check.with]) })
    } else {
      setError({ id, message: labels.errors[check.reason] })
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold">{labels.title}</h3>
          <p className="text-sm text-ink-muted">{labels.description}</p>
        </div>
        {anyChanged ? (
          <button
            type="button"
            onClick={() => {
              setError(null)
              setOverrides({})
            }}
            className={`${buttonStyles} shrink-0`}
          >
            {labels.restoreAll}
          </button>
        ) : null}
      </div>
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface-raised">
        {shortcuts.map((shortcut) => {
          const name = labels.names[shortcut.id]
          const isRecording = recording === shortcut.id
          const rowError = error?.id === shortcut.id ? error.message : null
          return (
            <li key={shortcut.id} className="flex flex-col gap-1 px-4 py-2.5">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm">{name}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {isRecording ? (
                    <button
                      ref={recorderRef}
                      type="button"
                      aria-label={`${labels.recording} ${name}`}
                      onKeyDown={(event) => handleRecordKey(event, shortcut.id)}
                      onBlur={() => setRecording(null)}
                      className="rounded-md border border-accent bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                    >
                      {labels.recording}
                    </button>
                  ) : (
                    <>
                      {/* The keys are read from left to right in every language. */}
                      <span dir="ltr" className="flex items-center gap-1">
                        {shortcut.keys.map((key) => (
                          <kbd
                            key={key}
                            className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-xs font-medium text-ink-muted"
                          >
                            {key}
                          </kbd>
                        ))}
                      </span>
                      <button
                        type="button"
                        aria-label={`${labels.change} ${name}`}
                        onClick={() => {
                          setError(null)
                          setRecording(shortcut.id)
                        }}
                        className={buttonStyles}
                      >
                        {labels.change}
                      </button>
                      {shortcut.changed ? (
                        <button
                          type="button"
                          aria-label={`${labels.restore} ${name}`}
                          onClick={() => {
                            setError(null)
                            setShortcut(shortcut.id, null)
                          }}
                          className={buttonStyles}
                        >
                          {labels.restore}
                        </button>
                      ) : null}
                    </>
                  )}
                </span>
              </div>
              {rowError ? (
                <p role="alert" className="text-xs text-accent">
                  {rowError}
                </p>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
