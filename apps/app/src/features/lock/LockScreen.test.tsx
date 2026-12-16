import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { lockLabels } from '../../test/lockLabels'
import { LockProvider } from './LockProvider'
import { AppLockGate } from './LockScreen'
import { LOCK_STORAGE_KEY } from './lockStorage'
import type { LockStorage } from './lockStorage'
import { createLockStore } from './lockStore'

function memoryStorage(): LockStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

// An app that has a PIN and has just been opened, so it is locked.
async function lockedApp(pin = '4821') {
  const storage = memoryStorage()
  const clock = { time: 1_000_000 }
  const options = { now: () => clock.time, iterations: 1000 }
  await createLockStore(storage, options).setPin(pin)
  const store = createLockStore(storage, options)
  render(
    <LockProvider store={store}>
      <AppLockGate labels={lockLabels}>
        <p>The notes</p>
      </AppLockGate>
    </LockProvider>,
  )
  return { storage, clock, store }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('AppLockGate', () => {
  it('shows the app when there is no PIN', () => {
    const store = createLockStore(memoryStorage(), { iterations: 1000 })
    render(
      <LockProvider store={store}>
        <AppLockGate labels={lockLabels}>
          <p>The notes</p>
        </AppLockGate>
      </LockProvider>,
    )
    expect(screen.getByText('The notes')).toBeInTheDocument()
    expect(screen.queryByText('JustNotes is locked')).not.toBeInTheDocument()
  })

  it('asks for the PIN and does not draw the app at all while it is locked', async () => {
    await lockedApp()
    expect(screen.getByText('JustNotes is locked')).toBeInTheDocument()
    expect(screen.getByLabelText('PIN')).toBeInTheDocument()
    expect(screen.queryByText('The notes')).not.toBeInTheDocument()
  })

  it('shows the app after the right PIN', async () => {
    await lockedApp()
    await userEvent.type(screen.getByLabelText('PIN'), '4821')
    await userEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    expect(await screen.findByText('The notes')).toBeInTheDocument()
    expect(screen.queryByText('JustNotes is locked')).not.toBeInTheDocument()
  })

  it('opens with Enter', async () => {
    await lockedApp()
    await userEvent.type(screen.getByLabelText('PIN'), '4821{Enter}')
    expect(await screen.findByText('The notes')).toBeInTheDocument()
  })

  it('says the PIN is wrong, clears the field and keeps the app closed', async () => {
    await lockedApp()
    const field = screen.getByLabelText('PIN')
    await userEvent.type(field, '9999')
    await userEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    expect(await screen.findByText('Wrong PIN.')).toBeInTheDocument()
    expect(field).toHaveValue('')
    expect(screen.queryByText('The notes')).not.toBeInTheDocument()
  })

  it('removes the error when the user types again', async () => {
    await lockedApp()
    await userEvent.type(screen.getByLabelText('PIN'), '9999{Enter}')
    await screen.findByText('Wrong PIN.')
    await userEvent.type(screen.getByLabelText('PIN'), '1')
    expect(screen.queryByText('Wrong PIN.')).not.toBeInTheDocument()
  })

  it('takes only digits', async () => {
    await lockedApp()
    await userEvent.type(screen.getByLabelText('PIN'), 'a4b8-2 1x')
    expect(screen.getByLabelText('PIN')).toHaveValue('4821')
  })

  it('takes at most 8 digits', async () => {
    await lockedApp()
    await userEvent.type(screen.getByLabelText('PIN'), '1234567890')
    expect(screen.getByLabelText('PIN')).toHaveValue('12345678')
  })

  it('does not let the user try with fewer than 4 digits', async () => {
    await lockedApp()
    const unlock = screen.getByRole('button', { name: 'Unlock' })
    expect(unlock).toBeDisabled()
    await userEvent.type(screen.getByLabelText('PIN'), '482')
    expect(unlock).toBeDisabled()
    await userEvent.type(screen.getByLabelText('PIN'), '1')
    expect(unlock).toBeEnabled()
  })

  it('makes the user wait after five wrong PINs in a row', async () => {
    await lockedApp()
    for (let index = 0; index < 5; index += 1) {
      await userEvent.type(screen.getByLabelText('PIN'), '0000{Enter}')
      await screen.findByLabelText('PIN')
    }
    expect(await screen.findByText('Too many tries. Wait 10 s.')).toBeInTheDocument()
    expect(screen.getByLabelText('PIN')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Unlock' })).toBeDisabled()
  })

  it('still shows the wait after the app is opened again', async () => {
    const { storage, clock } = await lockedApp()
    // The wait is already on the device: it ends in 10 seconds.
    const config = JSON.parse(storage.data.get(LOCK_STORAGE_KEY) ?? '{}')
    config.attempts = { failures: 5, lockedUntil: clock.time + 10_000 }
    storage.data.set(LOCK_STORAGE_KEY, JSON.stringify(config))
    document.body.innerHTML = ''
    const store = createLockStore(storage, { now: () => clock.time, iterations: 1000 })
    render(
      <LockProvider store={store}>
        <AppLockGate labels={lockLabels}>
          <p>The notes</p>
        </AppLockGate>
      </LockProvider>,
    )
    expect(screen.getByText('Too many tries. Wait 10 s.')).toBeInTheDocument()
    expect(screen.getByLabelText('PIN')).toBeDisabled()
  })

  it('counts the seconds down and opens the field again when the wait is over', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const { storage, clock } = await lockedApp()
    const config = JSON.parse(storage.data.get(LOCK_STORAGE_KEY) ?? '{}')
    config.attempts = { failures: 5, lockedUntil: clock.time + 10_000 }
    storage.data.set(LOCK_STORAGE_KEY, JSON.stringify(config))
    document.body.innerHTML = ''
    const store = createLockStore(storage, { now: () => clock.time, iterations: 1000 })
    render(
      <LockProvider store={store}>
        <AppLockGate labels={lockLabels}>
          <p>The notes</p>
        </AppLockGate>
      </LockProvider>,
    )
    expect(screen.getByText('Too many tries. Wait 10 s.')).toBeInTheDocument()

    clock.time += 4_000
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.getByText('Too many tries. Wait 6 s.')).toBeInTheDocument()

    clock.time += 6_000
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.queryByText(/Too many tries/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('PIN')).toBeEnabled()
  })
})
