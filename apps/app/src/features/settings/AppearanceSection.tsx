import { useSetting } from './useSettings'
import { ACCENT_CHOICES } from './settings'
import type { AccentChoice, TextSize, ThemeChoice } from './settings'

export type AppearanceLabels = {
  themeTitle: string
  themeDescription: string
  themes: Record<ThemeChoice, { name: string; description: string }>
  textSizeTitle: string
  textSizeDescription: string
  textSizes: Record<TextSize, string>
  accentTitle: string
  accentDescription: string
  accents: Record<AccentChoice, string>
}

const THEME_ORDER: ThemeChoice[] = ['system', 'light', 'dark']
const TEXT_SIZE_ORDER: TextSize[] = ['small', 'normal', 'large']

// The letter of each size in the picker, so the choice can be seen before it is made.
const TEXT_SIZE_PREVIEW: Record<TextSize, string> = {
  small: 'text-sm',
  normal: 'text-base',
  large: 'text-xl',
}

// A small drawing of the app in one theme. The data-theme attribute paints it with that
// theme, whatever theme the app has now. "system" shows both, half and half.
function ThemePreview({ theme }: { theme: ThemeChoice }) {
  const themes = theme === 'system' ? (['light', 'dark'] as const) : ([theme] as const)
  return (
    <span aria-hidden="true" className="flex h-16 overflow-hidden rounded-lg border border-line">
      {themes.map((shown) => (
        <span
          key={shown}
          data-theme={shown}
          className="flex flex-1 flex-col gap-1.5 bg-surface p-2"
        >
          <span className="h-2 w-2/3 rounded-full bg-accent" />
          <span className="h-1.5 w-full rounded-full bg-ink-muted" />
          <span className="h-1.5 w-3/4 rounded-full bg-line" />
        </span>
      ))}
    </span>
  )
}

export function AppearanceSection({ labels }: { labels: AppearanceLabels }) {
  const [theme, setTheme] = useSetting('theme')
  const [textSize, setTextSize] = useSetting('textSize')
  const [accent, setAccent] = useSetting('accent')

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.themeTitle}</h3>
          <p className="text-sm text-ink-muted">{labels.themeDescription}</p>
        </div>
        <div
          role="radiogroup"
          aria-label={labels.themeTitle}
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {THEME_ORDER.map((choice) => (
            <label
              key={choice}
              className="flex cursor-pointer flex-col gap-2 rounded-xl border border-line bg-surface-raised p-3 transition-colors hover:bg-accent-soft has-checked:border-accent has-checked:ring-2 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="theme"
                value={choice}
                checked={theme === choice}
                onChange={() => setTheme(choice)}
                className="sr-only"
              />
              <ThemePreview theme={choice} />
              <span className="flex flex-col">
                <span className="text-sm font-medium">{labels.themes[choice].name}</span>
                <span className="text-xs text-ink-muted">{labels.themes[choice].description}</span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.textSizeTitle}</h3>
          <p className="text-sm text-ink-muted">{labels.textSizeDescription}</p>
        </div>
        <div role="radiogroup" aria-label={labels.textSizeTitle} className="grid grid-cols-3 gap-3">
          {TEXT_SIZE_ORDER.map((choice) => (
            <label
              key={choice}
              className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-line bg-surface-raised p-3 transition-colors hover:bg-accent-soft has-checked:border-accent has-checked:ring-2 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="textSize"
                value={choice}
                checked={textSize === choice}
                onChange={() => setTextSize(choice)}
                className="sr-only"
              />
              <span aria-hidden="true" className={`font-semibold ${TEXT_SIZE_PREVIEW[choice]}`}>
                Aa
              </span>
              <span className="text-sm font-medium">{labels.textSizes[choice]}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.accentTitle}</h3>
          <p className="text-sm text-ink-muted">{labels.accentDescription}</p>
        </div>
        <div role="radiogroup" aria-label={labels.accentTitle} className="flex flex-wrap gap-3">
          {ACCENT_CHOICES.map((choice) => (
            <label
              key={choice}
              className="flex w-20 cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-line bg-surface-raised p-3 transition-colors hover:bg-accent-soft has-checked:border-ink has-checked:ring-2 has-checked:ring-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="accent"
                value={choice}
                checked={accent === choice}
                onChange={() => setAccent(choice)}
                className="sr-only"
              />
              {/* This circle is painted with the accent of its own choice. */}
              <span
                aria-hidden="true"
                data-accent={choice}
                className="size-8 rounded-full bg-accent"
              />
              <span className="text-xs font-medium">{labels.accents[choice]}</span>
            </label>
          ))}
        </div>
      </section>
    </div>
  )
}
