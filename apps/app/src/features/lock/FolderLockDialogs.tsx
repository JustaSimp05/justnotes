import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/TextField'
import type { CheckResult } from './lockStore'
import { digitsOnly, isValidPin, PIN_MAX_LENGTH } from './pin'
import { useBiometrics } from './useBiometrics'
import { useBiometricUnlock } from './useBiometricUnlock'
import type { BiometricPromptLabels } from './useBiometricUnlock'
import { useFolderLocks } from './useFolderLocks'
import { useRemainingWait } from './useRemainingWait'

export type FolderLockLabels = {
  // Asked when a locked folder is opened (or deleted). The name is the one of the folder.
  unlockTitle: (name: string) => string
  unlockDescription: string
  pin: string
  unlock: string
  cancel: string
  wrong: string
  waiting: (seconds: number) => string
  biometric: BiometricPromptLabels
  setTitle: (name: string) => string
  changeTitle: (name: string) => string
  removeTitle: (name: string) => string
  current: string
  new: string
  confirm: string
  hint: string
  save: string
  // The button that takes the PIN off, once the current one is typed.
  confirmRemove: string
  errors: {
    invalid: string
    mismatch: string
    wrong: string
    waiting: (seconds: number) => string
  }
  // What the PIN does not do, so nobody thinks it is more than it is.
  notice: string
}

const pinProps = {
  type: 'password',
  inputMode: 'numeric',
  autoComplete: 'off',
  dir: 'ltr',
  maxLength: PIN_MAX_LENGTH,
} as const

// Asks for the PIN of a locked folder. A right one opens the folder and calls `onUnlocked`.
export function FolderUnlockDialog({
  folderId,
  folderName,
  labels,
  onUnlocked,
  onClose,
}: {
  folderId: string
  folderName: string
  labels: FolderLockLabels
  onUnlocked: () => void
  onClose: () => void
}) {
  const { snapshot, store } = useFolderLocks()
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)
  const biometrics = useBiometrics()
  const fingerprint = useBiometricUnlock(
    biometrics.store,
    biometrics.snapshot,
    labels.biometric,
    () => {
      store.openWithDevice(folderId)
      onUnlocked()
    },
  )
  const { wait, refresh } = useRemainingWait(snapshot.locks[folderId]?.attempts, store.now)
  const waiting = wait > 0

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || waiting || !isValidPin(pin)) return
    setBusy(true)
    const result = await store.unlock(folderId, pin)
    setBusy(false)
    if (result.ok) {
      onUnlocked()
      return
    }
    setWrong(result.reason === 'wrong')
    setPin('')
    refresh()
  }

  const message = waiting
    ? labels.waiting(Math.ceil(wait / 1000))
    : wrong
      ? labels.wrong
      : undefined

  return (
    <Modal open onClose={onClose} title={labels.unlockTitle(folderName)}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-sm text-ink-muted">{labels.unlockDescription}</p>
        <TextField
          {...pinProps}
          label={labels.pin}
          autoFocus
          disabled={waiting}
          value={pin}
          error={message}
          onChange={(event) => {
            setPin(digitsOnly(event.target.value))
            setWrong(false)
          }}
        />
        {fingerprint.offered ? (
          <Button variant="secondary" onClick={fingerprint.ask}>
            {labels.biometric.use}
          </Button>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {labels.cancel}
          </Button>
          <Button type="submit" disabled={busy || waiting || !isValidPin(pin)}>
            {labels.unlock}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export type FolderPinMode = 'set' | 'change' | 'remove'
type Field = 'current' | 'new' | 'confirm'

// Sets, changes or removes the PIN of a folder. Changing and removing need the current PIN.
export function FolderPinDialog({
  mode,
  folderId,
  folderName,
  labels,
  onClose,
}: {
  mode: FolderPinMode
  folderId: string
  folderName: string
  labels: FolderLockLabels
  onClose: () => void
}) {
  const { store } = useFolderLocks()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<{ field: Field; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const needsCurrent = mode !== 'set'
  const needsNew = mode !== 'remove'
  const title = { set: labels.setTitle, change: labels.changeTitle, remove: labels.removeTitle }[
    mode
  ](folderName)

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
    if (mode === 'set') await store.setPin(folderId, next)
    else if (mode === 'change') result = await store.changePin(folderId, current, next)
    else result = await store.removePin(folderId, current)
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
    onClose()
  }

  const errorOf = (field: Field) => (error?.field === field ? error.text : undefined)

  return (
    <Modal open onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
        {mode === 'set' ? (
          <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-ink-muted">
            {labels.notice}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {labels.cancel}
          </Button>
          <Button type="submit" disabled={busy}>
            {mode === 'remove' ? labels.confirmRemove : labels.save}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
