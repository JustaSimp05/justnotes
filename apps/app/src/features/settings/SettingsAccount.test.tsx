import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AccountProvider } from '../account/AccountProvider'
import { createAccountStore } from '../account/accountStore'
import type { AccountApi } from '../account/types'
import { settingsLabels } from '../../test/settingsLabels'
import { createSettingsStore } from './settingsStore'
import { SettingsProvider } from './SettingsProvider'
import { SettingsWindow } from './SettingsWindow'

const api: AccountApi = {
  onChange: () => () => {},
  signUp: async () => ({ ok: true, needsCode: true }),
  confirmSignUp: async () => ({ ok: true }),
  resendCode: async () => ({ ok: true }),
  signIn: async () => ({ ok: true }),
  signOut: async () => ({ ok: true }),
  changePassword: async () => ({ ok: true }),
  updateName: async () => ({ ok: true }),
  requestEmailChange: async () => ({ ok: true }),
  confirmEmailChange: async () => ({ ok: true, done: true }),
  requestPasswordReset: async () => ({ ok: true }),
  resetPassword: async () => ({ ok: true }),
}

function renderWindow(accountApi: AccountApi | null) {
  const data = new Map<string, string>()
  const settings = createSettingsStore({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  })
  render(
    <SettingsProvider store={settings}>
      <AccountProvider store={createAccountStore(accountApi, { getItem: () => null })}>
        <SettingsWindow open onClose={() => {}} labels={settingsLabels} />
      </AccountProvider>
    </SettingsProvider>,
  )
}

describe('the account section in the settings', () => {
  it('is in the list when the app has accounts, and opens the sign in form', async () => {
    renderWindow(api)
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: settingsLabels.sections.account }))
    expect(
      screen.getByRole('heading', { name: settingsLabels.account.modes.signIn }),
    ).toBeInTheDocument()
  })

  it('is not in the list when the app has no accounts set up', () => {
    renderWindow(null)
    expect(
      screen.queryByRole('button', { name: settingsLabels.sections.account }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: settingsLabels.sections.security }),
    ).toBeInTheDocument()
  })
})
