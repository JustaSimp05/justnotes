import { useContext, useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { useSync } from '../sync/useSync'
import type { AccountLabels } from './AccountSection'
import { deleteAccount } from './deleteAccount'
import type { DeleteAccountResult } from './deleteAccount'
import { DeletionContext, getDefaultDeletionApi } from './deletionContext'
import { useAccount } from './useAccount'

export type DeletionLabels = {
  // The button that opens the form, and its title.
  title: string
  warning: string
  // The box that has to be ticked.
  understood: string
  confirm: string
  syncFailed: string
  // Said once the account is gone.
  done: string
}

type Reason = Extract<DeleteAccountResult, { ok: false }>['reason']

export function DeleteAccountForm({
  labels,
  onDeleted,
}: {
  labels: AccountLabels
  onDeleted: () => void
}) {
  const { snapshot, store } = useAccount()
  const { engine } = useSync()
  const given = useContext(DeletionContext)
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [understood, setUnderstood] = useState(false)
  const [error, setError] = useState<Reason | null>(null)
  const [busy, setBusy] = useState(false)
  const texts = labels.deletion

  function close() {
    setOpen(false)
    setPassword('')
    setUnderstood(false)
    setError(null)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || !understood || password === '') return
    const api = given ?? getDefaultDeletionApi()
    const userId = store.getUserId()
    if (!api || !userId || !snapshot.email) return setError('unknown')
    setBusy(true)
    setError(null)
    const result = await deleteAccount({
      api,
      sync: engine,
      email: snapshot.email,
      userId,
      password,
      signOut: async () => {
        onDeleted()
        await store.signOut()
      },
    })
    setBusy(false)
    if (!result.ok) setError(result.reason)
  }

  if (!open) {
    return (
      <div>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          {texts.title}
        </Button>
      </div>
    )
  }

  const wrongPassword = error === 'invalid-credentials'

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4 rounded-xl border border-accent bg-surface-raised p-4"
    >
      <h4 className="text-sm font-semibold">{texts.title}</h4>
      <p className="text-sm">{texts.warning}</p>
      <TextField
        label={labels.password}
        type="password"
        autoComplete="current-password"
        dir="ltr"
        value={password}
        error={wrongPassword ? labels.passwordChange.wrongCurrent : undefined}
        onChange={(event) => setPassword(event.target.value)}
      />
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-accent"
          checked={understood}
          onChange={(event) => setUnderstood(event.target.checked)}
        />
        <span>{texts.understood}</span>
      </label>
      {error !== null && !wrongPassword ? (
        <p role="alert" className="text-sm text-accent">
          {error === 'sync-failed' ? texts.syncFailed : labels.errors[error]}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !understood || password === ''}>
          {texts.confirm}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={close}>
          {labels.passwordChange.cancel}
        </Button>
      </div>
    </form>
  )
}
