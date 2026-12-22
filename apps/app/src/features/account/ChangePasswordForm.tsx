import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import type { AccountLabels } from './AccountSection'
import type { AccountError } from './types'
import { useAccount } from './useAccount'

export type PasswordChangeLabels = {
  // The button that opens the form, and its title.
  title: string
  current: string
  save: string
  cancel: string
  wrongCurrent: string
  done: string
}

// The new password has its own problems; a wrong current one is the other field.
const NEW_PASSWORD_ERRORS: readonly AccountError[] = ['weak-password', 'same-password']

export function ChangePasswordForm({ labels }: { labels: AccountLabels }) {
  const { store } = useAccount()
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<AccountError | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const texts = labels.passwordChange

  // Nothing that was typed stays around once the form is closed.
  function close() {
    setOpen(false)
    setCurrent('')
    setPassword('')
    setShow(false)
    setError(null)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const result = await store.changePassword(current, password)
    setBusy(false)
    if (!result.ok) setError(result.reason)
    else {
      close()
      setDone(true)
    }
  }

  if (!open) {
    return (
      <div className="flex flex-col gap-2">
        {done ? (
          <p role="status" className="text-sm text-ink-muted">
            {texts.done}
          </p>
        ) : null}
        <div>
          <Button
            variant="secondary"
            onClick={() => {
              setDone(false)
              setOpen(true)
            }}
          >
            {texts.title}
          </Button>
        </div>
      </div>
    )
  }

  const wrongCurrent = error === 'invalid-credentials'
  const newError = error !== null && NEW_PASSWORD_ERRORS.includes(error)
  const field = {
    type: show ? 'text' : 'password',
    autoCapitalize: 'none',
    autoCorrect: 'off',
    spellCheck: false,
    dir: 'ltr',
  } as const

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface-raised p-4"
    >
      <h4 className="text-sm font-semibold">{texts.title}</h4>
      <TextField
        {...field}
        label={texts.current}
        autoComplete="current-password"
        autoFocus
        value={current}
        error={wrongCurrent ? texts.wrongCurrent : undefined}
        onChange={(event) => setCurrent(event.target.value)}
      />
      <TextField
        {...field}
        label={labels.newPassword}
        autoComplete="new-password"
        hint={labels.passwordHint}
        value={password}
        error={newError ? labels.errors[error] : undefined}
        onChange={(event) => setPassword(event.target.value)}
      />
      <div>
        <Button variant="secondary" aria-pressed={show} onClick={() => setShow((shown) => !shown)}>
          {show ? labels.hidePassword : labels.showPassword}
        </Button>
      </div>
      {error !== null && !wrongCurrent && !newError ? (
        <p role="alert" className="text-sm text-accent">
          {labels.errors[error]}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {texts.save}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={close}>
          {texts.cancel}
        </Button>
      </div>
    </form>
  )
}
