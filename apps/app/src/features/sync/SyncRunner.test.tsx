import 'fake-indexeddb/auto'
import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AccountProvider } from '../account/AccountProvider'
import { createAccountStore } from '../account/accountStore'
import type { AccountApi } from '../account/types'
import type { SyncEngine } from './engine'
import { SyncContext } from './syncContext'
import { SyncRunner } from './SyncRunner'

const api: AccountApi = {
  onChange: () => () => {},
  signUp: async () => ({ ok: true, needsCode: true }),
  confirmSignUp: async () => ({ ok: true }),
  resendCode: async () => ({ ok: true }),
  signIn: async () => ({ ok: true }),
  signOut: async () => ({ ok: true }),
  changePassword: vi.fn().mockResolvedValue({ ok: true }),
  updateName: async () => ({ ok: true }),
  requestEmailChange: async () => ({ ok: true }),
  confirmEmailChange: async () => ({ ok: true, done: true }),
  requestPasswordReset: async () => ({ ok: true }),
  resetPassword: async () => ({ ok: true }),
}

function engineWith(syncNow: () => Promise<void>): SyncEngine {
  return {
    getSnapshot: () => ({ status: 'idle', lastSyncAt: null, held: 0 }),
    subscribe: () => () => {},
    syncNow,
    acceptLink: async () => {},
    declineLink: async () => {},
  }
}

function renderRunner(accountApi: AccountApi | null, syncNow: () => Promise<void>) {
  const store = createAccountStore(accountApi, { getItem: () => null })
  return render(
    <AccountProvider store={store}>
      <SyncContext.Provider value={engineWith(syncNow)}>
        <SyncRunner />
      </SyncContext.Provider>
    </AccountProvider>,
  )
}

describe('SyncRunner', () => {
  it('shows nothing and starts the sync when the app has accounts', () => {
    const syncNow = vi.fn(async () => {})
    const { container, unmount } = renderRunner(api, syncNow)
    expect(container).toBeEmptyDOMElement()
    expect(syncNow).toHaveBeenCalled()
    unmount()
  })

  it('does nothing when the app has no accounts', () => {
    const syncNow = vi.fn(async () => {})
    const { unmount } = renderRunner(null, syncNow)
    window.dispatchEvent(new Event('online'))
    expect(syncNow).not.toHaveBeenCalled()
    unmount()
  })

  it('stops when it is removed', () => {
    const syncNow = vi.fn(async () => {})
    const { unmount } = renderRunner(api, syncNow)
    unmount()
    syncNow.mockClear()
    window.dispatchEvent(new Event('online'))
    expect(syncNow).not.toHaveBeenCalled()
  })
})
