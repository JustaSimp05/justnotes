import { LANGUAGES } from '../../i18n/languages'
import type { LanguageChoice } from '../../i18n/languages'
import { useSetting } from './useSettings'

export type LanguageLabels = {
  title: string
  description: string
  // The choice that follows the language of the device.
  system: string
}

const optionStyles =
  'flex cursor-pointer items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-accent-soft has-checked:bg-accent-soft has-checked:font-medium has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent'

export function LanguageSection({ labels }: { labels: LanguageLabels }) {
  const [language, setLanguage] = useSetting('language')

  const options: { value: LanguageChoice; name: string }[] = [
    { value: 'system', name: labels.system },
    // Each language is written in itself, so it can be found in any language.
    ...LANGUAGES.map((item) => ({ value: item.code, name: item.name })),
  ]

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h3 className="text-base font-semibold">{labels.title}</h3>
        <p className="text-sm text-ink-muted">{labels.description}</p>
      </div>
      <div
        role="radiogroup"
        aria-label={labels.title}
        className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface-raised"
      >
        {options.map((option) => (
          <label key={option.value} className={optionStyles}>
            <input
              type="radio"
              name="language"
              value={option.value}
              checked={language === option.value}
              onChange={() => setLanguage(option.value)}
              className="size-4 accent-accent"
            />
            <span>{option.name}</span>
          </label>
        ))}
      </div>
    </section>
  )
}
