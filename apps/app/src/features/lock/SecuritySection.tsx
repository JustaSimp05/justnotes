import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { digitsOnly, isValidPin, PIN_MAX_LENGTH } from './pin'
import type { CheckResult } from './lockStore'
import { useBiometrics } from './useBiometrics'
import { useFolderLocks } from './useFolderLocks'
import { useLock } from './useLock'

export type SecurityLabels = {
  title: string
  description: string
  statusOff: string
  statusOn: string
  set: string
  change: string
  remove: string
  current: string
  new: string
  confirm: string
  hint: string
  save: string
  cancel: string
  // The button that takes the PIN off, once the current one is typed.
  confirmRemove: string
  errors: {
    invalid: string
    mismatch: string
    wrong: string
    waiting: (seconds: number) => string
  }
  // What the PIN does not do. It is shown with the section so nobody thinks it is more than it is.
  notice: string
  biometric: {
    // The switch that makes the fingerprint a way to open what has a PIN.
    setting: string
    hint: string
    // Said when the fingerprint did not match while turning it on.
    failed: string
    // The text of the system dialog when it is turned on.
    reason: string
    cancel: string
  }
}

type Mode = 'set' | 'change' | 'remove'
type Field = 'current' | 'new' | 'confirm'

const pinProps = {
  type: 'password',
  inputMode: 'numeric',
  autoComplete: 'off',
  dir: 'ltr',
  maxLength: PIN_MAX_LENGTH,
} as const

function PinForm({
  mode,
  labels,
  onDone,
}: {
  mode: Mode
  labels: SecurityLabels
  onDone: () => void
}) {
  const { store } = useLock()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<{ field: Field; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const needsCurrent = mode !== 'set'
  const needsNew = mode !== 'remove'

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (needsNew && !isValidPin(next)) {
      setError({ field: 'new', text: labels.errors.invalid })
      return
    }
    if (needsNew && next !== confirm) {
      setError({ field: 'confirm', text: labels.errors.mismatch })
      return
    }
    setError(null)
    setBusy(true)
    let result: CheckResult = { ok: true }
    if (mode === 'set') await store.setPin(next)
    else if (mode === 'change') result = await store.changePin(current, next)
    else result = await store.removePin(current)
    setBusy(false)
    if (!result.ok) {
      const text =
        result.reason === 'wrong'
          ? labels.errors.wrong
          : labels.errors.waiting(Math.ceil(result.retryInMs / 1000))
      setError({ field: 'current', text })
      setCurrent('')
      return
    }
    onDone()
  }

  const errorOf = (field: Field) => (error?.field === field ? error.text : undefined)

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface-raised p-4"
    >
      {needsCurrent ? (
        <TextField
          {...pinProps}
          label={labels.current}
          autoFocus
          value={current}
          error={errorOf('current')}
          onChange={(event) => setCurrent(digitsOnly(event.target.value))}
        />
      ) : null}
      {needsNew ? (
        <>
          <TextField
            {...pinProps}
            label={labels.new}
            hint={labels.hint}
            autoFocus={!needsCurrent}
            value={next}
            error={errorOf('new')}
            onChange={(event) => setNext(digitsOnly(event.target.value))}
          />
          <TextField
            {...pinProps}
            label={labels.confirm}
            value={confirm}
            error={errorOf('confirm')}
            onChange={(event) => setConfirm(digitsOnly(event.target.value))}
          />
        </>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {mode === 'remove' ? labels.confirmRemove : labels.save}
        </Button>
        <Button variant="secondary" onClick={onDone}>
          {labels.cancel}
        </Button>
      </div>
    </form>
  )
}

function BiometricSwitch({ labels }: { labels: SecurityLabels['biometric'] }) {
  const { snapshot, store } = useBiometrics()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleChange(checked: boolean) {
    if (busy) return
    setBusy(true)
    setFailed(false)
    const done = await store.setEnabled(checked, { reason: labels.reason, cancel: labels.cancel })
    setBusy(false)
    if (!done) setFailed(true)
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          role="switch"
          className="size-5 accent-[var(--color-accent)]"
          checked={snapshot.enabled}
          disabled={busy}
          onChange={(event) => void handleChange(event.target.checked)}
        />
        {labels.setting}
      </label>
      <p className="text-xs text-ink-muted">{labels.hint}</p>
      {failed ? (
        <p role="alert" className="text-xs text-accent">
          {labels.failed}
        </p>
      ) : null}
    </div>
  )
}

export function SecuritySection({ labels }: { labels: SecurityLabels }) {
  const { snapshot } = useLock()
  const folders = useFolderLocks()
  const biometrics = useBiometrics()
  // The fingerprint is a shortcut to a PIN, so it is only offered when there is a PIN to skip.
  const somethingHasPin = snapshot.config !== null || Object.keys(folders.snapshot.locks).length > 0
  const showBiometric = biometrics.snapshot.available && somethingHasPin
  const [mode, setMode] = useState<Mode | null>(null)
  const hasPin = snapshot.config !== null

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.title}</h3>
          <p className="text-sm text-ink-muted">{labels.description}</p>
        </div>
        <p className="text-sm font-medium">{hasPin ? labels.statusOn : labels.statusOff}</p>
        {mode === null ? (
          <div className="flex flex-wrap gap-2">
            {hasPin ? (
              <>
                <Button variant="secondary" onClick={() => setMode('change')}>
                  {labels.change}
                </Button>
                <Button variant="secondary" onClick={() => setMode('remove')}>
                  {labels.remove}
                </Button>
              </>
            ) : (
              <Button onClick={() => setMode('set')}>{labels.set}</Button>
            )}
          </div>
        ) : (
          <PinForm key={mode} mode={mode} labels={labels} onDone={() => setMode(null)} />
        )}
        {showBiometric ? <BiometricSwitch labels={labels.biometric} /> : null}
        <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-ink-muted">
          {labels.notice}
        </p>
      </section>
    </div>
  )
}
