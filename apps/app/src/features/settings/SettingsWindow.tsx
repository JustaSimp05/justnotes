import { useEffect, useRef, useState } from 'react'
import { useBackAction } from '../../components/back/useBackAction'
import { APP_VERSION } from '../../appVersion'
import { AboutSection } from './AboutSection'
import { AccessibilitySection } from './AccessibilitySection'
import type { AccessibilityLabels } from './AccessibilitySection'
import type { AboutLabels } from './AboutSection'
import { AppearanceSection } from './AppearanceSection'
import { AccountSection } from '../account/AccountSection'
import type { AccountLabels } from '../account/AccountSection'
import { useAccount } from '../account/useAccount'
import { SecuritySection } from '../lock/SecuritySection'
import type { SecurityLabels } from '../lock/SecuritySection'
import { LanguageSection } from './LanguageSection'
import { NotesSection } from './NotesSection'
import type { NotesSettingsLabels } from './NotesSection'
import type { LanguageLabels } from './LanguageSection'
import type { AppearanceLabels } from './AppearanceSection'
import { ShortcutsSection } from './ShortcutsSection'
import type { ShortcutsLabels } from './ShortcutsSection'
import { BackupSection } from '../backup/BackupSection'
import type { BackupLabels } from '../backup/BackupSection'
import { VersionsSection } from '../updates/VersionsSection'
import type { VersionsLabels } from '../updates/WhatsNew'
import { useIsDesktop } from './useIsDesktop'

// The sections of the window, in the order of the list.
export type SettingsSectionId =
  | 'appearance'
  | 'notes'
  | 'accessibility'
  | 'account'
  | 'security'
  | 'backup'
  | 'language'
  | 'shortcuts'
  | 'versions'
  | 'about'
const SECTIONS: SettingsSectionId[] = [
  'appearance',
  'notes',
  'accessibility',
  'account',
  'security',
  'backup',
  'language',
  'shortcuts',
  'versions',
  'about',
]

// The shortcuts are for a keyboard, so that section is only for computers.
const DESKTOP_ONLY: SettingsSectionId[] = ['shortcuts']

export type SettingsLabels = {
  // Tooltip of the button that opens the window.
  open: string
  // Name of the window.
  title: string
  close: string
  // Button that goes from a section back to the list (on the phone).
  back: string
  sections: Record<SettingsSectionId, string>
  appearance: AppearanceLabels
  notes: NotesSettingsLabels
  accessibility: AccessibilityLabels
  account: AccountLabels
  security: SecurityLabels
  backup: BackupLabels
  language: LanguageLabels
  shortcuts: ShortcutsLabels
  versions: VersionsLabels
  about: AboutLabels
}

export type SettingsWindowProps = {
  open: boolean
  onClose: () => void
  labels: SettingsLabels
}

function SectionContent({ id, labels }: { id: SettingsSectionId; labels: SettingsLabels }) {
  switch (id) {
    case 'appearance':
      return <AppearanceSection labels={labels.appearance} />
    case 'notes':
      return <NotesSection labels={labels.notes} />
    case 'accessibility':
      return <AccessibilitySection labels={labels.accessibility} />
    case 'account':
      return <AccountSection labels={labels.account} />
    case 'security':
      return <SecuritySection labels={labels.security} />
    case 'backup':
      return <BackupSection labels={labels.backup} />
    case 'language':
      return <LanguageSection labels={labels.language} />
    case 'shortcuts':
      return <ShortcutsSection labels={labels.shortcuts} />
    case 'versions':
      return <VersionsSection labels={labels.versions} />
    case 'about':
      return <AboutSection labels={labels.about} version={APP_VERSION} />
  }
}

// The part inside the window. It only exists while the window is open, so each time the window
// opens it starts again at the list of sections.
function SettingsContent({ onClose, labels }: { onClose: () => void; labels: SettingsLabels }) {
  // null is the list of sections. Where there is room, the first section is shown anyway.
  const [section, setSection] = useState<SettingsSectionId | null>(null)
  const isDesktop = useIsDesktop()
  // Without a service of accounts in this build there is nothing to show about accounts.
  const hasAccounts = useAccount().snapshot.status !== 'unavailable'
  const sections = SECTIONS.filter(
    (id) => (isDesktop || !DESKTOP_ONLY.includes(id)) && (hasAccounts || id !== 'account'),
  )
  const shown = section !== null && sections.includes(section) ? section : sections[0]
  // On a phone, "back" goes from a section to the list of sections.
  useBackAction(section !== null && !isDesktop, () => setSection(null))

  return (
    <div className="flex h-full w-full pt-[var(--sat)] pr-[var(--sar)] pb-[var(--sab)] pl-[var(--sal)]">
      <nav
        aria-label={labels.title}
        className={`${
          section === null ? 'flex' : 'hidden'
        } w-full shrink-0 flex-col gap-1 overflow-y-auto border-e border-line bg-surface-raised p-4 md:flex md:w-64`}
      >
        <div className="flex items-center justify-between pb-2">
          <h2 className="px-2 text-lg font-semibold">{labels.title}</h2>
          {/* On a phone the list is a page of its own, so it needs its own way out. */}
          <button
            type="button"
            aria-label={labels.close}
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-full border border-line text-lg hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent md:hidden"
          >
            ✕
          </button>
        </div>
        {sections.map((id) => (
          <button
            key={id}
            type="button"
            aria-current={shown === id ? 'page' : undefined}
            onClick={() => setSection(id)}
            className={`rounded-lg px-3 py-2 text-start text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent md:aria-[current=page]:bg-accent-soft md:aria-[current=page]:text-accent hover:bg-accent-soft`}
          >
            {labels.sections[id]}
          </button>
        ))}
      </nav>

      <div className={`${section === null ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col md:flex`}>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4">
          <button
            type="button"
            aria-label={labels.back}
            onClick={() => setSection(null)}
            className="inline-flex size-9 items-center justify-center rounded-md text-xl hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent md:hidden"
          >
            ‹
          </button>
          <h2 className="flex-1 truncate text-base font-semibold">{labels.sections[shown]}</h2>
          <button
            type="button"
            aria-label={labels.close}
            title={`${labels.close} (Esc)`}
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-full border border-line text-lg hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
          >
            ✕
          </button>
        </header>
        {/* It is `relative` so the hidden radio buttons of the options stay inside it and move with
            its scroll. Without it they sit in the window itself, and focusing one scrolls the whole
            window out of place. */}
        <div className="relative flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-2xl">
            <SectionContent id={shown} labels={labels} />
          </div>
        </div>
      </div>
    </div>
  )
}

// A window over the whole app, like the settings of Discord: the list of sections on the left,
// the chosen section on the right. On a phone it is two pages: the list, then the section.
export function SettingsWindow({ open, onClose, labels }: SettingsWindowProps) {
  useBackAction(open, onClose)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      aria-label={labels.title}
      // A click on the dark area around the window (not on its content) closes it.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      // The browser closes the dialog on its own (for example with Escape).
      onClose={() => {
        if (open) onClose()
      }}
      className="fixed inset-0 m-0 hidden h-dvh max-h-none w-dvw max-w-none overflow-clip border-0 bg-surface p-0 text-ink backdrop:bg-black/60 open:flex md:m-auto md:h-[min(46rem,calc(100dvh-4rem))] md:w-[min(60rem,calc(100dvw-4rem))] md:rounded-2xl md:border md:border-line md:shadow-2xl"
    >
      {open ? <SettingsContent onClose={onClose} labels={labels} /> : null}
    </dialog>
  )
}
