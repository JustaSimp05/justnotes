import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { remainingWait } from './lockout'
import type { Attempts } from './lockout'
import { digitsOnly, isValidPin, PIN_MAX_LENGTH } from './pin'
import { useBiometrics } from './useBiometrics'
import { useBiometricUnlock } from './useBiometricUnlock'
import type { BiometricPromptLabels } from './useBiometricUnlock'
import { useLock } from './useLock'

export type LockScreenLabels = {
  title: string
  description: string
  pin: string
  unlock: string
  wrong: string
  // Said while the user has to wait after too many failures.
  waiting: (seconds: number) => string
  biometric: BiometricPromptLabels
}

function LockScreen({ labels, attempts }: { labels: LockScreenLabels; attempts: Attempts }) {
  const { store } = useLock()
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)
  const biometrics = useBiometrics()
  const fingerprint = useBiometricUnlock(
    biometrics.store,
    biometrics.snapshot,
    labels.biometric,
    () => store.openWithDevice(),
  )
  // The time lives in state: reading the clock while drawing would make the drawing depend on
  // something that changes by itself.
  const [now, setNow] = useState(() => store.now())
  const wait = remainingWait(attempts, now)
  const waiting = wait > 0

  // While there is a wait, the clock runs so the seconds go down and the field opens again.
  useEffect(() => {
    if (!waiting) return
    const timer = window.setInterval(() => setNow(store.now()), 250)
    return () => window.clearInterval(timer)
  }, [waiting, store])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || waiting || !isValidPin(pin)) return
    setBusy(true)
    const result = await store.unlock(pin)
    setBusy(false)
    if (!result.ok) {
      setWrong(result.reason === 'wrong')
      setPin('')
      setNow(store.now())
    }
  }

  const message = waiting
    ? labels.waiting(Math.ceil(wait / 1000))
    : wrong
      ? labels.wrong
      : undefined

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface pt-[var(--sat)] pr-[var(--sar)] pb-[var(--sab)] pl-[var(--sal)] text-ink">
      <form
        onSubmit={handleSubmit}
        className="m-6 flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-line bg-surface-raised p-6"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-10 self-center text-accent"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        <div className="text-center">
          <h1 className="text-lg font-semibold">{labels.title}</h1>
          <p className="text-sm text-ink-muted">{labels.description}</p>
        </div>
        <TextField
          label={labels.pin}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          dir="ltr"
          maxLength={PIN_MAX_LENGTH}
          autoFocus
          disabled={waiting}
          value={pin}
          error={message}
          onChange={(event) => {
            setPin(digitsOnly(event.target.value))
            setWrong(false)
          }}
        />
        <Button type="submit" disabled={busy || waiting || !isValidPin(pin)}>
          {labels.unlock}
        </Button>
        {fingerprint.offered ? (
          <Button variant="secondary" onClick={fingerprint.ask}>
            {labels.biometric.use}
          </Button>
        ) : null}
      </form>
    </main>
  )
}

// Stands in front of the app. With a PIN, nothing of the app is drawn until the PIN is given, so
// the notes are not even on the page. Without a PIN, or once it was given, the app is just there.
export function AppLockGate({
  labels,
  children,
}: {
  labels: LockScreenLabels
  children: ReactNode
}) {
  const { snapshot } = useLock()
  if (snapshot.config === null || snapshot.unlocked) return <>{children}</>
  return <LockScreen labels={labels} attempts={snapshot.config.attempts} />
}
