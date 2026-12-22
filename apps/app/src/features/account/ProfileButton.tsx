import { useRef, useState } from 'react'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'
import { useSync } from '../sync/useSync'
import { useAccount } from './useAccount'
import { useAvatar } from './useAvatar'

export type ProfileLabels = {
  // The button at the bottom of the folder column.
  open: string
  // The name of the menu it opens.
  menu: string
  settings: string
  // Opens the window to look after the tags.
  tags: string
  trash: string
  syncNow: string
}

export type ProfileButtonProps = {
  labels: ProfileLabels
  onOpenSettings: () => void
  onOpenTags: () => void
  onOpenTrash: () => void
}

// Only when the app is talking to the account, so "Sync now" has something to do.
const SYNCABLE = new Set(['idle', 'syncing', 'offline', 'auth', 'error'])

// The picture of the account, at the bottom of the folder column. It opens a small menu with the
// settings, the tags, the trash and a quick sync. With no account it shows a generic person.
export function ProfileButton({
  labels,
  onOpenSettings,
  onOpenTags,
  onOpenTrash,
}: ProfileButtonProps) {
  const { snapshot: account } = useAccount()
  const { picture } = useAvatar()
  const { snapshot: sync, engine } = useSync()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)

  const email = account.email
  // The name of the person when there is one, or else the email.
  const who = account.name ?? email
  const initial = who ? (Array.from(who.trim())[0]?.toUpperCase() ?? null) : null

  function handleOpen() {
    const button = buttonRef.current
    if (!button) return
    const rect = button.getBoundingClientRect()
    // Beside the button, on the side where the content is. The menu keeps itself inside the window.
    const rtl = getComputedStyle(button).direction === 'rtl'
    setMenu({ x: rtl ? rect.left - 8 - 192 : rect.right + 8, y: rect.bottom })
  }

  const items: MenuItem[] = [
    { id: 'settings', label: labels.settings, onSelect: onOpenSettings },
    { id: 'tags', label: labels.tags, onSelect: onOpenTags },
    { id: 'trash', label: labels.trash, onSelect: onOpenTrash },
  ]
  if (email !== null && SYNCABLE.has(sync.status)) {
    items.push({
      id: 'sync-now',
      label: labels.syncNow,
      disabled: sync.status === 'syncing',
      onSelect: () => void engine.syncNow(),
    })
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        title={who ?? labels.open}
        aria-label={labels.open}
        aria-haspopup="menu"
        aria-expanded={menu !== null}
        onClick={handleOpen}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {email !== null && picture ? (
          <img src={picture} alt="" className="h-9 w-9 rounded-full object-cover" />
        ) : (
          <span
            aria-hidden="true"
            className={`flex h-9 w-9 items-center justify-center rounded-full text-base font-semibold ${
              initial ? 'bg-accent text-on-accent' : 'bg-accent-soft text-ink-muted'
            }`}
          >
            {initial ?? (
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21a8 8 0 0 1 16 0" />
              </svg>
            )}
          </span>
        )}
      </button>
      <ContextMenu
        open={menu !== null}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        items={items}
        label={labels.menu}
        onClose={() => setMenu(null)}
      />
    </>
  )
}
