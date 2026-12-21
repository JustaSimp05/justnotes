import { useId } from 'react'
import type { InputHTMLAttributes } from 'react'

export type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
  error?: string
  // The label is only for screen readers, and the field says it in its placeholder. For fields
  // where the room matters more than the words.
  hideLabel?: boolean
}

export function TextField({
  label,
  hint,
  error,
  hideLabel = false,
  id,
  className = '',
  ...props
}: TextFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const messageId = `${inputId}-message`
  const message = error ?? hint

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-ink'}>
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        placeholder={hideLabel ? label : undefined}
        className={`h-10 rounded-lg border bg-surface-raised px-3 text-base text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${error ? 'border-accent' : 'border-line'} ${className}`.trim()}
        {...props}
      />
      {message ? (
        <p
          id={messageId}
          role={error ? 'alert' : undefined}
          className={`text-sm ${error ? 'text-accent' : 'text-ink-muted'}`}
        >
          {message}
        </p>
      ) : null}
    </div>
  )
}
