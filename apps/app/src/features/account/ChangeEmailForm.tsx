import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import type { AccountLabels } from './AccountSection'
import type { AccountError } from './types'
import { useAccount } from './useAccount'
import { MAX_CODE_LENGTH } from './validate'

export type EmailChangeLabels = {
  // The button that opens the form, and its title.
  title: string
  newEmail: string
  // To read before changing: the other devices have to be up to date.
  notice: string
  send: string
  // The fields of the codes, one for each address.
  codeNew: (email: string) => string
  codeCurrent: (email: string) => string
  confirm: string
  // Said under a code that was already accepted.
  accepted: string
  needOther: string
  done: string
}

type Side = 'new' | 'current'
const SIDES: readonly Side[] = ['new', 'current']

// The addresses as they were when the codes were asked for.
type Sent = Record<Side, string>

export function ChangeEmailForm({ labels }: { labels: AccountLabels }) {
  const { snapshot, store } = useAccount()
  const [open, setOpen] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sent, setSent] = useState<Sent | null>(null)
  const [codes, setCodes] = useState<Record<Side, string>>({ new: '', current: '' })
  const [accepted, setAccepted] = useState<readonly Side[]>([])
  const [error, setError] = useState<{ reason: AccountError; side?: Side } | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const texts = labels.emailChange
  const cancel = labels.passwordChange.cancel

  // Nothing that was typed stays around once the form is closed.
  function close() {
    setOpen(false)
    setNewEmail('')
    setPassword('')
    setSent(null)
    setCodes({ new: '', current: '' })
    setAccepted([])
    setError(null)
  }

  async function send() {
    const current = snapshot.email ?? ''
    const result = await store.requestEmailChange(password, newEmail)
    if (!result.ok) return setError({ reason: result.reason })
    setSent({ new: newEmail.trim(), current })
    setPassword('')
  }

  // Each code that was typed and not accepted yet is checked, until the change is complete.
  async function confirm(addresses: Sent) {
    const waiting = SIDES.filter((side) => !accepted.includes(side) && codes[side].trim() !== '')
    if (waiting.length === 0) return setError({ reason: 'invalid-code', side: 'new' })
    let taken = accepted
    for (const side of waiting) {
      const result = await store.confirmEmailChange(addresses[side], codes[side])
      if (!result.ok) return setError({ reason: result.reason, side })
      if (result.done) {
        close()
        return setDone(true)
      }
      taken = [...taken, side]
      setAccepted(taken)
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    if (sent === null) await send()
    else await confirm(sent)
    setBusy(false)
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

  const wrongPassword = sent === null && error?.reason === 'invalid-credentials'
  const emailError = error?.reason === 'invalid-email' || error?.reason === 'same-email'
  const userExists = error?.reason === 'user-exists'
  const onField = error !== null && (wrongPassword || emailError || userExists || !!error.side)

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface-raised p-4"
    >
      <h4 className="text-sm font-semibold">{texts.title}</h4>
      {sent === null ? (
        <>
          <p className="text-sm text-ink-muted">{texts.notice}</p>
          <TextField
            label={texts.newEmail}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            dir="ltr"
            autoFocus
            value={newEmail}
            error={emailError || userExists ? labels.errors[error.reason] : undefined}
            onChange={(event) => setNewEmail(event.target.value)}
          />
          <TextField
            label={labels.password}
            type="password"
            autoComplete="current-password"
            dir="ltr"
            value={password}
            error={wrongPassword ? labels.passwordChange.wrongCurrent : undefined}
            onChange={(event) => setPassword(event.target.value)}
          />
        </>
      ) : (
        SIDES.map((side) => (
          <TextField
            key={side}
            label={side === 'new' ? texts.codeNew(sent.new) : texts.codeCurrent(sent.current)}
            hint={accepted.includes(side) ? texts.accepted : undefined}
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            autoFocus={side === 'new'}
            disabled={accepted.includes(side)}
            maxLength={MAX_CODE_LENGTH + 4}
            value={codes[side]}
            error={error?.side === side ? labels.errors[error.reason] : undefined}
            onChange={(event) => setCodes({ ...codes, [side]: event.target.value })}
          />
        ))
      )}
      {accepted.length > 0 ? (
        <p role="status" className="text-sm text-ink-muted">
          {texts.needOther}
        </p>
      ) : null}
      {error !== null && !onField ? (
        <p role="alert" className="text-sm text-accent">
          {labels.errors[error.reason]}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {sent === null ? texts.send : texts.confirm}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={close}>
          {cancel}
        </Button>
      </div>
    </form>
  )
}
