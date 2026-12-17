import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { profileLabels } from '../../test/profileLabels'
import type { SyncEngine, SyncSnapshot } from '../sync/engine'
import { SyncContext } from '../sync/syncContext'
import { AccountProvider } from './AccountProvider'
import { createAccountStore } from './accountStore'
import { ProfileButton } from './ProfileButton'
import { ACCOUNT_STORAGE_KEY } from './storedAccount'
import type { AccountApi } from './types'

function setup(email: string | null, status: SyncSnapshot['status'] = 'idle') {
  const api = { onChange: () => () => {} } as unknown as AccountApi
  const saved = email === null ? null : JSON.stringify({ user: { email } })
  const store = createAccountStore(api, {
    getItem: (key) => (key === ACCOUNT_STORAGE_KEY ? saved : null),
  })
  const snapshot: SyncSnapshot = { status, lastSyncAt: null, held: 0 }
  const engine: SyncEngine = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    syncNow: vi.fn(async () => {}),
    acceptLink: vi.fn(async () => {}),
    declineLink: vi.fn(async () => {}),
  }
  const onOpenSettings = vi.fn()
  const onOpenTrash = vi.fn()
  const onOpenTags = vi.fn()
  render(
    <AccountProvider store={store}>
      <SyncContext.Provider value={engine}>
        <ProfileButton
          labels={profileLabels}
          onOpenSettings={onOpenSettings}
          onOpenTags={onOpenTags}
          onOpenTrash={onOpenTrash}
        />
      </SyncContext.Provider>
    </AccountProvider>,
  )
  return { engine, onOpenSettings, onOpenTags, onOpenTrash, user: userEvent.setup() }
}

const button = () => screen.getByRole('button', { name: profileLabels.open })

describe('ProfileButton', () => {
  it('shows the first letter of the email of the account', () => {
    setup('ana@example.com')
    expect(button()).toHaveTextContent('A')
    expect(button()).toHaveAttribute('title', 'ana@example.com')
  })

  it('shows a person, and no letter, when nobody is signed in', () => {
    setup(null)
    expect(button()).toHaveTextContent('')
    expect(button()).toHaveAttribute('title', profileLabels.open)
  })

  it('opens a menu with the settings and closes with Escape', async () => {
    const { user } = setup('ana@example.com')
    expect(button()).toHaveAttribute('aria-expanded', 'false')
    await user.click(button())
    expect(screen.getByRole('menu', { name: profileLabels.menu })).toBeInTheDocument()
    expect(button()).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('opens the settings from the menu', async () => {
    const { user, onOpenSettings } = setup('ana@example.com')
    await user.click(button())
    await user.click(screen.getByRole('menuitem', { name: profileLabels.settings }))
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('opens the trash from the menu, with or without an account', async () => {
    const { user, onOpenTrash } = setup(null, 'off')
    await user.click(button())
    await user.click(screen.getByRole('menuitem', { name: profileLabels.trash }))
    expect(onOpenTrash).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('opens the tags from the menu, between the settings and the trash', async () => {
    const { user, onOpenTags } = setup(null, 'off')
    await user.click(button())
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      profileLabels.settings,
      profileLabels.tags,
      profileLabels.trash,
    ])
    await user.click(screen.getByRole('menuitem', { name: profileLabels.tags }))
    expect(onOpenTags).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('syncs now from the menu', async () => {
    const { user, engine } = setup('ana@example.com')
    await user.click(button())
    await user.click(screen.getByRole('menuitem', { name: profileLabels.syncNow }))
    expect(engine.syncNow).toHaveBeenCalledTimes(1)
  })

  it('does not let the sync be asked again while it runs', async () => {
    const { user } = setup('ana@example.com', 'syncing')
    await user.click(button())
    expect(screen.getByRole('menuitem', { name: profileLabels.syncNow })).toBeDisabled()
  })

  it('has no sync item without an account', async () => {
    const { user } = setup(null, 'off')
    await user.click(button())
    expect(screen.getByRole('menuitem', { name: profileLabels.settings })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: profileLabels.syncNow })).not.toBeInTheDocument()
  })

  it('has no sync item while the device has to choose what to do with its notes', async () => {
    const { user } = setup('ana@example.com', 'needs-choice')
    await user.click(button())
    expect(screen.queryByRole('menuitem', { name: profileLabels.syncNow })).not.toBeInTheDocument()
  })

  it('opens the menu from the keyboard and moves the focus into it', async () => {
    const { user } = setup('ana@example.com')
    button().focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('menuitem', { name: profileLabels.settings })).toHaveFocus()
  })
})
