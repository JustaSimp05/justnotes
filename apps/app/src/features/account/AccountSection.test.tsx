import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../notes/db'
import { defaultDeviceName, getDeviceName } from '../sync/device'
import { settingsLabels } from '../../test/settingsLabels'
import { AccountProvider } from './AccountProvider'
import { AccountSection } from './AccountSection'
import { AvatarContext } from './avatarContext'
import { createAccountStore } from './accountStore'
import { ACCOUNT_STORAGE_KEY } from './storedAccount'
import type { AccountApi } from './types'

const labels = settingsLabels.account

beforeEach(async () => {
  await db.syncState.clear()
})

function setup(overrides: Partial<AccountApi> = {}, savedEmail: string | null = null) {
  let emit: (email: string | null) => void = () => {}
  const api: AccountApi = {
    onChange: (listener) => {
      emit = listener
      return () => {}
    },
    signUp: vi.fn().mockResolvedValue({ ok: true, needsCode: true }),
    confirmSignUp: vi.fn(async () => {
      emit('ana@example.com')
      return { ok: true } as const
    }),
    resendCode: vi.fn().mockResolvedValue({ ok: true }),
    signIn: vi.fn(async () => {
      emit('ana@example.com')
      return { ok: true } as const
    }),
    signOut: vi.fn().mockResolvedValue({ ok: true }),
    changePassword: vi.fn().mockResolvedValue({ ok: true }),
    updateName: vi.fn().mockResolvedValue({ ok: true }),
    requestEmailChange: vi.fn().mockResolvedValue({ ok: true }),
    confirmEmailChange: vi.fn().mockResolvedValue({ ok: true, done: true }),
    requestPasswordReset: vi.fn().mockResolvedValue({ ok: true }),
    resetPassword: vi.fn(async () => {
      emit('ana@example.com')
      return { ok: true } as const
    }),
    ...overrides,
  }
  const saved = savedEmail === null ? null : JSON.stringify({ user: { email: savedEmail } })
  const store = createAccountStore(api, {
    getItem: (key) => (key === ACCOUNT_STORAGE_KEY ? saved : null),
  })
  const user = userEvent.setup()
  render(
    <AccountProvider store={store}>
      <AccountSection labels={labels} />
    </AccountProvider>,
  )
  return { api, user }
}

describe('AccountSection signed out', () => {
  it('starts with the form to sign in and says the app needs no account', () => {
    setup()
    expect(screen.getByRole('heading', { name: labels.modes.signIn })).toBeInTheDocument()
    expect(screen.getByLabelText(labels.email)).toBeInTheDocument()
    expect(screen.getByLabelText(labels.password)).toBeInTheDocument()
    expect(screen.getByText(labels.offlineNotice)).toBeInTheDocument()
  })

  it('signs in and then shows the email and the way out', async () => {
    const { api, user } = setup()
    await user.type(screen.getByLabelText(labels.email), 'Ana@Example.com')
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await user.click(screen.getByRole('button', { name: labels.signIn }))
    expect(api.signIn).toHaveBeenCalledWith('Ana@Example.com', 'secret-pass')
    expect(await screen.findByText(labels.signedInAs('ana@example.com'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: labels.signOut })).toBeInTheDocument()
  })

  it('says it next to the field when the password is wrong', async () => {
    const { user } = setup({
      signIn: vi.fn().mockResolvedValue({ ok: false, reason: 'invalid-credentials' }),
    })
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.type(screen.getByLabelText(labels.password), 'wrong')
    await user.click(screen.getByRole('button', { name: labels.signIn }))
    expect(await screen.findByText(labels.errors['invalid-credentials'])).toBeInTheDocument()
    expect(screen.getByLabelText(labels.password)).toHaveAttribute('aria-invalid', 'true')
  })

  it('checks the email on the device before sending anything', async () => {
    const { api, user } = setup()
    await user.type(screen.getByLabelText(labels.email), 'nope')
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await user.click(screen.getByRole('button', { name: labels.signIn }))
    expect(await screen.findByText(labels.errors['invalid-email'])).toBeInTheDocument()
    expect(api.signIn).not.toHaveBeenCalled()
  })

  it('says there is no connection, in the form, without breaking', async () => {
    const { user } = setup({ signIn: vi.fn().mockResolvedValue({ ok: false, reason: 'offline' }) })
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await user.click(screen.getByRole('button', { name: labels.signIn }))
    expect(await screen.findByRole('alert')).toHaveTextContent(labels.errors.offline)
  })

  it('creates an account with the code of the email', async () => {
    const { api, user } = setup()
    await user.click(screen.getByRole('button', { name: labels.goToSignUp }))
    expect(screen.getByRole('heading', { name: labels.modes.signUp })).toBeInTheDocument()
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await user.click(screen.getByRole('button', { name: labels.signUp }))
    expect(api.signUp).toHaveBeenCalledWith('ana@example.com', 'secret-pass')

    expect(await screen.findByRole('heading', { name: labels.modes.confirm })).toBeInTheDocument()
    expect(screen.getByText(labels.codeHint('ana@example.com'))).toBeInTheDocument()
    await user.type(screen.getByLabelText(labels.code), '123456')
    await user.click(screen.getByRole('button', { name: labels.confirm }))
    expect(api.confirmSignUp).toHaveBeenCalledWith('ana@example.com', '123456')
    expect(await screen.findByText(labels.signedInAs('ana@example.com'))).toBeInTheDocument()
  })

  it('does not ask for a code when the user is already in after signing up', async () => {
    const { user } = setup({ signUp: vi.fn().mockResolvedValue({ ok: true, needsCode: false }) })
    await user.click(screen.getByRole('button', { name: labels.goToSignUp }))
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await user.click(screen.getByRole('button', { name: labels.signUp }))
    await waitFor(() => expect(screen.queryByLabelText(labels.code)).not.toBeInTheDocument())
  })

  it('says when the email already has an account', async () => {
    const { user } = setup({
      signUp: vi.fn().mockResolvedValue({ ok: false, reason: 'user-exists' }),
    })
    await user.click(screen.getByRole('button', { name: labels.goToSignUp }))
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await user.click(screen.getByRole('button', { name: labels.signUp }))
    expect(await screen.findByText(labels.errors['user-exists'])).toBeInTheDocument()
  })

  it('sends a new code and says so', async () => {
    const { api, user } = setup()
    await user.click(screen.getByRole('button', { name: labels.goToSignUp }))
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await user.click(screen.getByRole('button', { name: labels.signUp }))
    await user.click(await screen.findByRole('button', { name: labels.resend }))
    expect(api.resendCode).toHaveBeenCalledWith('ana@example.com')
    expect(await screen.findByRole('status')).toHaveTextContent(labels.resent)
  })

  it('says a wrong code next to its field', async () => {
    const { user } = setup({
      confirmSignUp: vi.fn().mockResolvedValue({ ok: false, reason: 'invalid-code' }),
    })
    await user.click(screen.getByRole('button', { name: labels.goToSignUp }))
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await user.click(screen.getByRole('button', { name: labels.signUp }))
    await user.type(await screen.findByLabelText(labels.code), '000000')
    await user.click(screen.getByRole('button', { name: labels.confirm }))
    expect(await screen.findByText(labels.errors['invalid-code'])).toBeInTheDocument()
  })

  it('goes to the code step when the account was never confirmed', async () => {
    const { api, user } = setup({
      signIn: vi.fn().mockResolvedValue({ ok: false, reason: 'email-not-confirmed' }),
    })
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await user.click(screen.getByRole('button', { name: labels.signIn }))
    expect(await screen.findByRole('heading', { name: labels.modes.confirm })).toBeInTheDocument()
    expect(api.resendCode).toHaveBeenCalledWith('ana@example.com')
  })

  it('changes a forgotten password with a code', async () => {
    const { api, user } = setup()
    await user.click(screen.getByRole('button', { name: labels.forgot }))
    expect(screen.getByRole('heading', { name: labels.modes.forgot })).toBeInTheDocument()
    expect(screen.queryByLabelText(labels.password)).not.toBeInTheDocument()
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.click(screen.getByRole('button', { name: labels.sendCode }))
    expect(api.requestPasswordReset).toHaveBeenCalledWith('ana@example.com')

    expect(await screen.findByRole('heading', { name: labels.modes.reset })).toBeInTheDocument()
    await user.type(screen.getByLabelText(labels.code), '123456')
    await user.type(screen.getByLabelText(labels.newPassword), 'brand-new-pass')
    await user.click(screen.getByRole('button', { name: labels.changePassword }))
    expect(api.resetPassword).toHaveBeenCalledWith('ana@example.com', '123456', 'brand-new-pass')
    expect(await screen.findByText(labels.signedInAs('ana@example.com'))).toBeInTheDocument()
  })

  it('goes back to signing in and keeps the email that was typed', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: labels.forgot }))
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.click(screen.getByRole('button', { name: labels.back }))
    expect(screen.getByRole('heading', { name: labels.modes.signIn })).toBeInTheDocument()
    expect(screen.getByLabelText(labels.email)).toHaveValue('ana@example.com')
  })

  it('does not keep a password when moving between forms', async () => {
    const { user } = setup()
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await user.click(screen.getByRole('button', { name: labels.goToSignUp }))
    expect(screen.getByLabelText(labels.password)).toHaveValue('')
  })
})

describe('AccountSection signed in', () => {
  it('knows the user from the device, with no sign in', () => {
    const { api } = setup({}, 'ana@example.com')
    expect(screen.getByText(labels.signedInAs('ana@example.com'))).toBeInTheDocument()
    expect(screen.getByText(labels.signedInNotice)).toBeInTheDocument()
    expect(api.signIn).not.toHaveBeenCalled()
  })

  it('signs out and shows the form again', async () => {
    const { api, user } = setup({}, 'ana@example.com')
    await user.click(screen.getByRole('button', { name: labels.signOut }))
    expect(api.signOut).toHaveBeenCalled()
    expect(await screen.findByRole('heading', { name: labels.modes.signIn })).toBeInTheDocument()
  })

  it('shows the name of this device and lets the user change it', async () => {
    const { user } = setup({}, 'ana@example.com')
    const field = await screen.findByLabelText(labels.deviceName)
    await waitFor(() => expect(field).toHaveValue(defaultDeviceName(navigator.userAgent)))
    const save = screen.getByRole('button', { name: labels.deviceNameSave })
    expect(save).toBeDisabled()

    await user.clear(field)
    await user.type(field, 'Laptop of Ana')
    expect(save).toBeEnabled()
    await user.click(save)
    await waitFor(async () => expect(await getDeviceName()).toBe('Laptop of Ana'))
    await waitFor(() =>
      expect(screen.getByLabelText(labels.deviceName)).toHaveValue('Laptop of Ana'),
    )
    expect(screen.getByRole('button', { name: labels.deviceNameSave })).toBeDisabled()
  })

  it('goes back to the name of the system when the field is emptied', async () => {
    const { user } = setup({}, 'ana@example.com')
    const field = await screen.findByLabelText(labels.deviceName)
    await waitFor(() => expect(field).toHaveValue(defaultDeviceName(navigator.userAgent)))
    await user.clear(field)
    await user.type(field, 'Laptop')
    await user.click(screen.getByRole('button', { name: labels.deviceNameSave }))
    await waitFor(async () => expect(await getDeviceName()).toBe('Laptop'))
    await user.clear(screen.getByLabelText(labels.deviceName))
    await user.click(screen.getByRole('button', { name: labels.deviceNameSave }))
    await waitFor(async () =>
      expect(await getDeviceName()).toBe(defaultDeviceName(navigator.userAgent)),
    )
  })

  it('is not shown when nobody is signed in', () => {
    setup()
    expect(screen.queryByLabelText(labels.deviceName)).not.toBeInTheDocument()
  })
})

describe('AccountSection password field', () => {
  it('tells the keyboard not to change what is typed', () => {
    setup()
    const field = screen.getByLabelText(labels.password)
    expect(field).toHaveAttribute('type', 'password')
    expect(field).toHaveAttribute('autocapitalize', 'none')
    expect(field).toHaveAttribute('autocorrect', 'off')
    expect(field).toHaveAttribute('spellcheck', 'false')
  })

  it('shows what was typed, and hides it again', async () => {
    const { user } = setup()
    await user.type(screen.getByLabelText(labels.password), 'Secret pass')

    await user.click(screen.getByRole('button', { name: labels.showPassword }))
    expect(screen.getByLabelText(labels.password)).toHaveAttribute('type', 'text')
    expect(screen.getByLabelText(labels.password)).toHaveValue('Secret pass')

    await user.click(screen.getByRole('button', { name: labels.hidePassword }))
    expect(screen.getByLabelText(labels.password)).toHaveAttribute('type', 'password')
    expect(screen.queryByRole('button', { name: labels.hidePassword })).not.toBeInTheDocument()
  })

  it('does not change the password that is sent', async () => {
    const { api, user } = setup()
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.type(screen.getByLabelText(labels.password), ' Secret pass ')
    await user.click(screen.getByRole('button', { name: labels.showPassword }))
    await user.click(screen.getByRole('button', { name: labels.signIn }))
    expect(api.signIn).toHaveBeenCalledWith('ana@example.com', ' Secret pass ')
  })

  it('has the button in the form to change a forgotten password', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: labels.forgot }))
    await user.type(screen.getByLabelText(labels.email), 'ana@example.com')
    await user.click(screen.getByRole('button', { name: labels.sendCode }))
    expect(await screen.findByLabelText(labels.newPassword)).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: labels.showPassword })).toBeInTheDocument()
  })
})

describe('AccountSection changing the password', () => {
  const texts = labels.passwordChange

  async function open(overrides: Partial<AccountApi> = {}) {
    const result = setup(overrides, 'ana@example.com')
    await result.user.click(screen.getByRole('button', { name: texts.title }))
    return result
  }

  it('sends the current and the new password, then closes and says it was changed', async () => {
    const { api, user } = await open()
    await user.type(screen.getByLabelText(texts.current), 'old-secret')
    await user.type(screen.getByLabelText(labels.newPassword), 'new-secret')
    await user.click(screen.getByRole('button', { name: texts.save }))
    expect(api.changePassword).toHaveBeenCalledWith('ana@example.com', 'old-secret', 'new-secret')
    expect(await screen.findByText(texts.done)).toBeInTheDocument()
    expect(screen.queryByLabelText(texts.current)).not.toBeInTheDocument()
  })

  it('says it when the current password is wrong and keeps the form', async () => {
    const { user } = await open({
      changePassword: vi.fn().mockResolvedValue({ ok: false, reason: 'invalid-credentials' }),
    })
    await user.type(screen.getByLabelText(texts.current), 'bad-secret')
    await user.type(screen.getByLabelText(labels.newPassword), 'new-secret')
    await user.click(screen.getByRole('button', { name: texts.save }))
    expect(await screen.findByText(texts.wrongCurrent)).toBeInTheDocument()
    expect(screen.getByLabelText(texts.current)).toBeInTheDocument()
  })

  it('forgets what was typed when it is cancelled', async () => {
    const { api, user } = await open()
    await user.type(screen.getByLabelText(texts.current), 'old-secret')
    await user.click(screen.getByRole('button', { name: texts.cancel }))
    await user.click(screen.getByRole('button', { name: texts.title }))
    expect(screen.getByLabelText(texts.current)).toHaveValue('')
    expect(api.changePassword).not.toHaveBeenCalled()
  })
})

describe('AccountSection changing the email', () => {
  const texts = labels.emailChange
  const codeNew = () => screen.getByLabelText(texts.codeNew('new@example.com'))
  const codeCurrent = () => screen.getByLabelText(texts.codeCurrent('ana@example.com'))

  async function askForCodes(overrides: Partial<AccountApi> = {}) {
    const result = setup(overrides, 'ana@example.com')
    await result.user.click(screen.getByRole('button', { name: texts.title }))
    await result.user.type(screen.getByLabelText(texts.newEmail), 'new@example.com')
    await result.user.type(screen.getByLabelText(labels.password), 'secret-pass')
    await result.user.click(screen.getByRole('button', { name: texts.send }))
    return result
  }

  it('asks for the codes and, when one is enough, says the email changed', async () => {
    const { api, user } = await askForCodes()
    expect(api.requestEmailChange).toHaveBeenCalledWith(
      'ana@example.com',
      'secret-pass',
      'new@example.com',
    )
    await user.type(codeNew(), '123456')
    await user.click(screen.getByRole('button', { name: texts.confirm }))
    expect(api.confirmEmailChange).toHaveBeenCalledWith('new@example.com', '123456')
    expect(await screen.findByText(texts.done)).toBeInTheDocument()
  })

  it('keeps an accepted code and asks only for the other one', async () => {
    const confirmEmailChange = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, done: false })
      .mockResolvedValueOnce({ ok: false, reason: 'invalid-code' })
      .mockResolvedValueOnce({ ok: true, done: true })
    const { user } = await askForCodes({ confirmEmailChange })
    await user.type(codeNew(), '111111')
    await user.type(codeCurrent(), '222222')
    await user.click(screen.getByRole('button', { name: texts.confirm }))
    expect(await screen.findByText(labels.errors['invalid-code'])).toBeInTheDocument()
    expect(codeNew()).toBeDisabled()
    expect(screen.getByText(texts.needOther)).toBeInTheDocument()

    await user.clear(codeCurrent())
    await user.type(codeCurrent(), '333333')
    await user.click(screen.getByRole('button', { name: texts.confirm }))
    expect(confirmEmailChange).toHaveBeenLastCalledWith('ana@example.com', '333333')
    expect(confirmEmailChange).toHaveBeenCalledTimes(3)
    expect(await screen.findByText(texts.done)).toBeInTheDocument()
  })

  it('says it when the password is wrong and sends no codes', async () => {
    await askForCodes({
      updateName: vi.fn().mockResolvedValue({ ok: true }),
      requestEmailChange: vi.fn().mockResolvedValue({ ok: false, reason: 'invalid-credentials' }),
    })
    expect(await screen.findByText(labels.passwordChange.wrongCurrent)).toBeInTheDocument()
    expect(screen.getByLabelText(texts.newEmail)).toBeInTheDocument()
  })
})

describe('AccountSection name of the person', () => {
  it('saves the name, without extra spaces, and shows it', async () => {
    const { api, user } = setup({}, 'ana@example.com')
    await user.type(screen.getByLabelText(labels.profileName), '  Ana   Ruiz ')
    await user.click(screen.getByRole('button', { name: labels.profileNameSave }))
    expect(api.updateName).toHaveBeenCalledWith('Ana Ruiz')
    expect(await screen.findByText('Ana Ruiz')).toBeInTheDocument()
  })

  it('keeps what was typed and says it when there is no internet', async () => {
    const { user } = setup(
      { updateName: vi.fn().mockResolvedValue({ ok: false, reason: 'offline' }) },
      'ana@example.com',
    )
    await user.type(screen.getByLabelText(labels.profileName), 'Ana')
    await user.click(screen.getByRole('button', { name: labels.profileNameSave }))
    expect(await screen.findByText(labels.errors.offline)).toBeInTheDocument()
    expect(screen.getByLabelText(labels.profileName)).toHaveValue('Ana')
  })
})

describe('AccountSection profile picture', () => {
  it('sends the chosen picture and says it when it cannot be read', async () => {
    const change = vi.fn().mockResolvedValue({ ok: false, reason: 'unreadable' })
    const avatar = { getSnapshot: () => null, subscribe: () => () => {}, change, remove: vi.fn() }
    const account = createAccountStore({ onChange: () => () => {} } as unknown as AccountApi, {
      getItem: () => JSON.stringify({ user: { email: 'ana@example.com' } }),
    })
    const user = userEvent.setup()
    const { container } = render(
      <AccountProvider store={account}>
        <AvatarContext.Provider value={avatar}>
          <AccountSection labels={labels} />
        </AvatarContext.Provider>
      </AccountProvider>,
    )
    const file = new File(['x'], 'me.png', { type: 'image/png' })
    await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, file)
    expect(change).toHaveBeenCalledWith(file)
    expect(await screen.findByText(labels.photo.unreadable)).toBeInTheDocument()
  })
})

describe('AccountSection deleting the account', () => {
  it('asks for the password and the box before it can be done', async () => {
    const { user } = setup({}, 'ana@example.com')
    await user.click(screen.getByRole('button', { name: labels.deletion.title }))
    const confirm = screen.getByRole('button', { name: labels.deletion.confirm })
    expect(confirm).toBeDisabled()
    await user.type(screen.getByLabelText(labels.password), 'secret-pass')
    expect(confirm).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: labels.deletion.understood }))
    expect(confirm).toBeEnabled()
    await user.click(screen.getByRole('button', { name: labels.passwordChange.cancel }))
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })
})
