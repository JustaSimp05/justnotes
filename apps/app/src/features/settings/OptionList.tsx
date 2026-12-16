// A list of radio options, each with a name and a line that explains it. Used by the sections
// whose choices are easier to understand with a sentence than with a drawing.

export type Option<V extends string> = { value: V; name: string; description: string }

const optionStyles =
  'flex cursor-pointer items-start gap-3 px-4 py-3 text-sm transition-colors hover:bg-accent-soft has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent'

export function OptionList<V extends string>({
  title,
  name,
  options,
  value,
  onChange,
}: {
  // The name of the group, read by screen readers.
  title: string
  // The name of the radio inputs.
  name: string
  options: Option<V>[]
  value: V
  onChange: (value: V) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label={title}
      className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface-raised"
    >
      {options.map((option) => (
        <label key={option.value} className={optionStyles}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="mt-0.5 size-4 accent-accent"
          />
          <span className="flex flex-col">
            <span className="font-medium">{option.name}</span>
            <span className="text-xs text-ink-muted">{option.description}</span>
          </span>
        </label>
      ))}
    </div>
  )
}
