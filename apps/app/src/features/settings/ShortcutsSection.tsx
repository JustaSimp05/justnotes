import { listShortcuts } from './shortcutList'
import type { ShortcutId } from './shortcutList'

export type ShortcutsLabels = {
  title: string
  description: string
  // Name of each action, by action id.
  names: Record<ShortcutId, string>
}

export function ShortcutsSection({ labels }: { labels: ShortcutsLabels }) {
  const shortcuts = listShortcuts()

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h3 className="text-base font-semibold">{labels.title}</h3>
        <p className="text-sm text-ink-muted">{labels.description}</p>
      </div>
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface-raised">
        {shortcuts.map((shortcut) => (
          <li key={shortcut.id} className="flex items-center justify-between gap-4 px-4 py-2.5">
            <span className="text-sm">{labels.names[shortcut.id]}</span>
            <span className="flex shrink-0 items-center gap-1">
              {shortcut.keys.map((key) => (
                <kbd
                  key={key}
                  className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-xs font-medium text-ink-muted"
                >
                  {key}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
