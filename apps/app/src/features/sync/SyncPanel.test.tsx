import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { settingsLabels } from '../../test/settingsLabels'
import type { SyncEngine, SyncSnapshot } from './engine'
import { SyncPanel } from './SyncPanel'
import { SyncContext } from './syncContext'

const labels = settingsLabels.account.sync

function setup(snapshot: Partial<SyncSnapshot>) {
  const full: SyncSnapshot = { status: 'idle', lastSyncAt: null, held: 0, ...snapshot }
  const engine: SyncEngine = {
    getSnapshot: () => full,
    subscribe: () => () => {},
    syncNow: vi.fn(async () => {}),
    acceptLink: vi.fn(async () => {}),
    declineLink: vi.fn(async () => {}),
  }
  render(
    <SyncContext.Provider value={engine}>
      <SyncPanel labels={labels} email="ana@example.com" />
    </SyncContext.Provider>,
  )
  return { engine, user: userEvent.setup() }
}

describe('SyncPanel', () => {
  it('shows nothing when there is nothing to sync', () => {
    setup({ status: 'off' })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says it is up to date, when, and lets the user sync now', async () => {
    const { engine, user } = setup({ status: 'idle', lastSyncAt: Date.UTC(2026, 11, 16, 12, 0) })
    expect(screen.getByRole('status')).toHaveTextContent(labels.status.idle)
    expect(screen.getByText(/Last sync:/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: labels.syncNow }))
    expect(engine.syncNow).toHaveBeenCalledTimes(1)
  })

  it('does not show a date when it never synced', () => {
    setup({ status: 'idle', lastSyncAt: null })
    expect(screen.queryByText(/Last sync:/)).not.toBeInTheDocument()
  })

  it('shows syncing and does not let the button be pressed again', () => {
    setup({ status: 'syncing' })
    expect(screen.getByRole('status')).toHaveTextContent(labels.status.syncing)
    expect(screen.getByRole('button', { name: labels.syncNow })).toBeDisabled()
  })

  it.each([
    ['offline', labels.status.offline],
    ['auth', labels.status.auth],
    ['error', labels.status.error],
  ] as const)('explains %s', (status, text) => {
    setup({ status })
    expect(screen.getByRole('status')).toHaveTextContent(text)
  })

  it('does not use the color of conflicts for a problem', () => {
    setup({ status: 'error', held: 2 })
    expect(document.body.innerHTML).not.toMatch(/(text|bg|border)-conflict/)
  })

  it('tells how many things are held back by a conflict, and that nothing is lost', () => {
    setup({ status: 'idle', held: 2 })
    expect(screen.getByText(labels.held(2))).toBeInTheDocument()
    expect(screen.getByText(labels.heldHint)).toBeInTheDocument()
  })

  it('does not mention conflicts when there are none', () => {
    setup({ status: 'idle', held: 0 })
    expect(screen.queryByText(labels.heldHint)).not.toBeInTheDocument()
  })

  it('asks what to do with the notes of another account, and sends them if the user says yes', async () => {
    const { engine, user } = setup({ status: 'needs-choice' })
    expect(screen.getByText(labels.choose.title)).toBeInTheDocument()
    expect(screen.getByText(labels.choose.description('ana@example.com'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: labels.syncNow })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: labels.choose.accept }))
    expect(engine.acceptLink).toHaveBeenCalledTimes(1)
    expect(engine.declineLink).not.toHaveBeenCalled()
  })

  it('keeps the notes only here if the user says no', async () => {
    const { engine, user } = setup({ status: 'needs-choice' })
    await user.click(screen.getByRole('button', { name: labels.choose.decline }))
    expect(engine.declineLink).toHaveBeenCalledTimes(1)
    expect(engine.acceptLink).not.toHaveBeenCalled()
  })

  it('says the sync is paused after a no, and lets the user change their mind', async () => {
    const { engine, user } = setup({ status: 'declined' })
    expect(screen.getByText(labels.declinedHint('ana@example.com'))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: labels.choose.accept }))
    expect(engine.acceptLink).toHaveBeenCalledTimes(1)
  })
})
