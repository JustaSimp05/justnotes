import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { cleanDeviceName, MAX_DEVICE_NAME_LENGTH, setDeviceName } from '../sync/device'
import { useDeviceName } from '../sync/useDeviceName'
import { SyncPanel } from '../sync/SyncPanel'
import type { SyncLabels } from '../sync/SyncPanel'
import { useAccount } from './useAccount'
import { DeleteAccountForm } from './DeleteAccountForm'
import type { DeletionLabels } from './DeleteAccountForm'
import { ProfilePhotoForm } from './ProfilePhotoForm'
import type { ProfilePhotoLabels } from './ProfilePhotoForm'
import { cleanName, MAX_NAME_LENGTH } from './profile'
import { ChangeEmailForm } from './ChangeEmailForm'
import type { EmailChangeLabels } from './ChangeEmailForm'
import { ChangePasswordForm } from './ChangePasswordForm'
import type { PasswordChangeLabels } from './ChangePasswordForm'
import { MAX_CODE_LENGTH } from './validate'
import type { AccountError } from './types'

export type AccountLabels = {
  title: string
  description: string
  // Says that the notes do not depend on the account.
  offlineNotice: string
  signedInAs: (email: string) => string
  // What the account does for now.
  signedInNotice: string
  signOut: string
  sync: SyncLabels
  photo: ProfilePhotoLabels
  deletion: DeletionLabels
  // The name of the person.
  profileName: string
  profileNameHint: string
  profileNameSave: string
  // The name of this device, shown when a note has a conflict between devices.
  deviceName: string
  deviceNameHint: string
  deviceNameSave: string
  modes: {
    signIn: string
    signUp: string
    confirm: string
    forgot: string
    reset: string
  }
  email: string
  password: string
  newPassword: string
  // Show what was typed in the password field, to check that the keyboard did not change it.
  showPassword: string
  hidePassword: string
  passwordHint: string
  code: string
  codeHint: (email: string) => string
  signIn: string
  signUp: string
  confirm: string
  sendCode: string
  changePassword: string
  resend: string
  resent: string
  goToSignUp: string
  goToSignIn: string
  forgot: string
  back: string
  errors: Record<AccountError, string>
  passwordChange: PasswordChangeLabels
  emailChange: EmailChangeLabels
}

type Mode = 'signIn' | 'signUp' | 'confirm' | 'forgot' | 'reset'
type Field = 'email' | 'password' | 'code' | 'form'

// Which field each problem belongs to, so the message is next to it.
const FIELD_OF: Record<AccountError, Field> = {
  'invalid-email': 'email',
  'weak-password': 'password',
  'same-password': 'password',
  'same-email': 'email',
  'invalid-credentials': 'password',
  'email-not-confirmed': 'form',
  'user-exists': 'email',
  'invalid-code': 'code',
  'rate-limited': 'form',
  offline: 'form',
  unknown: 'form',
}

function DeviceNameForm({ labels }: { labels: AccountLabels }) {
  const saved = useDeviceName()
  // What the user is typing. It is null until they type, so the field shows the saved name.
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const value = draft ?? saved ?? ''
  const changed = draft !== null && cleanDeviceName(draft) !== saved

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || !changed) return
    setBusy(true)
    await setDeviceName(draft ?? '')
    setBusy(false)
    setDraft(null)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <TextField
        label={labels.deviceName}
        hint={labels.deviceNameHint}
        autoComplete="off"
        maxLength={MAX_DEVICE_NAME_LENGTH}
        value={value}
        onChange={(event) => setDraft(event.target.value)}
      />
      <div>
        <Button type="submit" variant="secondary" disabled={busy || !changed}>
          {labels.deviceNameSave}
        </Button>
      </div>
    </form>
  )
}

function ProfileNameForm({ labels }: { labels: AccountLabels }) {
  const { snapshot, store } = useAccount()
  // What the user is typing. It is null until they type, so the field shows the saved name.
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<AccountError | null>(null)
  const [busy, setBusy] = useState(false)
  const saved = snapshot.name ?? ''
  const changed = draft !== null && cleanName(draft) !== saved

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || !changed) return
    setBusy(true)
    setError(null)
    const result = await store.updateName(draft ?? '')
    setBusy(false)
    if (result.ok) setDraft(null)
    else setError(result.reason)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <TextField
        label={labels.profileName}
        hint={labels.profileNameHint}
        autoComplete="name"
        dir="auto"
        maxLength={MAX_NAME_LENGTH}
        value={draft ?? saved}
        error={error === null ? undefined : labels.errors[error]}
        onChange={(event) => setDraft(event.target.value)}
      />
      <div>
        <Button type="submit" variant="secondary" disabled={busy || !changed}>
          {labels.profileNameSave}
        </Button>
      </div>
    </form>
  )
}

function SignedIn({ labels, onDeleted }: { labels: AccountLabels; onDeleted: () => void }) {
  const { snapshot, store } = useAccount()
  const [busy, setBusy] = useState(false)

  return (
    <div className="flex flex-col gap-3">
      {snapshot.name ? (
        <p dir="auto" className="text-lg font-semibold break-words">
          {snapshot.name}
        </p>
      ) : null}
      <p className="text-sm font-medium break-all">{labels.signedInAs(snapshot.email ?? '')}</p>
      <p className="text-sm text-ink-muted">{labels.signedInNotice}</p>
      <ProfilePhotoForm labels={labels} />
      <ProfileNameForm labels={labels} />
      <SyncPanel labels={labels.sync} email={snapshot.email ?? ''} />
      <DeviceNameForm labels={labels} />
      <ChangeEmailForm labels={labels} />
      <ChangePasswordForm labels={labels} />
      <div>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await store.signOut()
            setBusy(false)
          }}
        >
          {labels.signOut}
        </Button>
      </div>
      <DeleteAccountForm labels={labels} onDeleted={onDeleted} />
    </div>
  )
}

function SignedOut({ labels }: { labels: AccountLabels }) {
  const { store } = useAccount()
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState<{ field: Field; reason: AccountError } | null>(null)
  const [resent, setResent] = useState(false)
  const [busy, setBusy] = useState(false)

  function go(next: Mode) {
    setMode(next)
    setError(null)
    setResent(false)
    setCode('')
    setPassword('')
  }

  function fail(reason: AccountError) {
    setError({ field: FIELD_OF[reason], reason })
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    setResent(false)
    try {
      if (mode === 'signIn') {
        const result = await store.signIn(email, password)
        if (!result.ok) {
          // The account exists but was never confirmed: the way on is a new code.
          if (result.reason === 'email-not-confirmed') {
            await store.resendCode(email)
            go('confirm')
          } else fail(result.reason)
        }
      } else if (mode === 'signUp') {
        const result = await store.signUp(email, password)
        if (!result.ok) fail(result.reason)
        else if (result.needsCode) go('confirm')
      } else if (mode === 'confirm') {
        const result = await store.confirmSignUp(email, code)
        if (!result.ok) fail(result.reason)
      } else if (mode === 'forgot') {
        const result = await store.requestPasswordReset(email)
        if (!result.ok) fail(result.reason)
        else go('reset')
      } else {
        const result = await store.resetPassword(email, code, password)
        if (!result.ok) fail(result.reason)
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleResend() {
    if (busy) return
    setBusy(true)
    setError(null)
    setResent(false)
    const result = await store.resendCode(email)
    setBusy(false)
    if (result.ok) setResent(true)
    else fail(result.reason)
  }

  const errorOf = (field: Field) =>
    error?.field === field ? labels.errors[error.reason] : undefined
  const needsEmail = mode !== 'confirm' && mode !== 'reset'
  const needsPassword = mode === 'signIn' || mode === 'signUp' || mode === 'reset'
  const needsCode = mode === 'confirm' || mode === 'reset'
  const submitLabel = {
    signIn: labels.signIn,
    signUp: labels.signUp,
    confirm: labels.confirm,
    forgot: labels.sendCode,
    reset: labels.changePassword,
  }[mode]

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface-raised p-4"
    >
      <h4 className="text-sm font-semibold">{labels.modes[mode]}</h4>
      {needsEmail ? (
        <TextField
          label={labels.email}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          dir="ltr"
          autoFocus
          value={email}
          error={errorOf('email')}
          onChange={(event) => setEmail(event.target.value)}
        />
      ) : null}
      {needsCode ? (
        <TextField
          label={labels.code}
          hint={labels.codeHint(email.trim())}
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          autoFocus
          maxLength={MAX_CODE_LENGTH + 4}
          value={code}
          error={errorOf('code')}
          onChange={(event) => setCode(event.target.value)}
        />
      ) : null}
      {needsPassword ? (
        <TextField
          label={mode === 'reset' ? labels.newPassword : labels.password}
          type={showPassword ? 'text' : 'password'}
          autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
          // A password is typed as it is: no capital letter at the start, no correction and no
          // space after a word, which some keyboards of phones add.
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          dir="ltr"
          hint={mode === 'signIn' ? undefined : labels.passwordHint}
          value={password}
          error={errorOf('password')}
          onChange={(event) => setPassword(event.target.value)}
        />
      ) : null}
      {needsPassword ? (
        <div>
          <LinkButton onClick={() => setShowPassword((shown) => !shown)}>
            {showPassword ? labels.hidePassword : labels.showPassword}
          </LinkButton>
        </div>
      ) : null}
      {error?.field === 'form' ? (
        <p role="alert" className="text-sm text-accent">
          {labels.errors[error.reason]}
        </p>
      ) : null}
      {resent ? (
        <p role="status" className="text-sm text-ink-muted">
          {labels.resent}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {submitLabel}
        </Button>
        {mode === 'confirm' ? (
          <Button variant="secondary" disabled={busy} onClick={() => void handleResend()}>
            {labels.resend}
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {mode === 'signIn' ? (
          <>
            <LinkButton onClick={() => go('signUp')}>{labels.goToSignUp}</LinkButton>
            <LinkButton onClick={() => go('forgot')}>{labels.forgot}</LinkButton>
          </>
        ) : (
          <LinkButton onClick={() => go('signIn')}>
            {mode === 'signUp' ? labels.goToSignIn : labels.back}
          </LinkButton>
        )}
      </div>
    </form>
  )
}

function LinkButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {children}
    </button>
  )
}

export function AccountSection({ labels }: { labels: AccountLabels }) {
  const { snapshot } = useAccount()
  const [deleted, setDeleted] = useState(false)

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.title}</h3>
          <p className="text-sm text-ink-muted">{labels.description}</p>
        </div>
        {snapshot.status === 'signedIn' ? (
          <SignedIn labels={labels} onDeleted={() => setDeleted(true)} />
        ) : (
          <>
            {deleted ? (
              <p role="status" className="text-sm text-ink-muted">
                {labels.deletion.done}
              </p>
            ) : null}
            <SignedOut labels={labels} />
          </>
        )}
        <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-ink-muted">
          {labels.offlineNotice}
        </p>
      </section>
    </div>
  )
}
