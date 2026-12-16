import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { folderLockLabels as labels } from '../../test/folderLockLabels'
import { FolderPinDialog, FolderUnlockDialog } from './FolderLockDialogs'
import { createFolderLockStore } from './folderLockStore'
import type { FolderLockStore } from './folderLockStore'
import { FolderLockProvider } from './FolderLockProvider'
import type { LockStorage } from './lockStorage'

function memoryStorage(): LockStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

// A folder with a PIN, as the app finds it when it is opened: locked.
async function lockedFolder() {
  const storage = memoryStorage()
  const clock = { time: 1_000_000 }
  const options = { now: () => clock.time, iterations: 1000 }
  await createFolderLockStore(storage, options).setPin('work', '4821')
  return { storage, clock, options, store: createFolderLockStore(storage, options) }
}

function inProvider(store: FolderLockStore, children: React.ReactNode) {
  return <FolderLockProvider store={store}>{children}</FolderLockProvider>
}

afterEach(() => {
  vi.useRealTimers()
})

describe('FolderUnlockDialog', () => {
  async function renderUnlock() {
    const parts = await lockedFolder()
    const onUnlocked = vi.fn()
    const onClose = vi.fn()
    render(
      inProvider(
        parts.store,
        <FolderUnlockDialog
          folderId="work"
          folderName="Work"
          labels={labels}
          onUnlocked={onUnlocked}
          onClose={onClose}
        />,
      ),
    )
    return { ...parts, onUnlocked, onClose }
  }

  it('names the folder and asks for its PIN', async () => {
    await renderUnlock()
    expect(screen.getByRole('dialog', { name: 'Work is locked' })).toBeInTheDocument()
    expect(screen.getByText(labels.unlockDescription)).toBeInTheDocument()
    expect(screen.getByLabelText('PIN')).toBeInTheDocument()
  })

  it('opens the folder with the right PIN', async () => {
    const { onUnlocked, store } = await renderUnlock()
    await userEvent.type(screen.getByLabelText('PIN'), '4821{Enter}')
    await vi.waitFor(() => expect(onUnlocked).toHaveBeenCalledTimes(1))
    expect(store.getSnapshot().unlocked.has('work')).toBe(true)
  })

  it('says it is wrong and keeps the folder closed', async () => {
    const { onUnlocked, store } = await renderUnlock()
    await userEvent.type(screen.getByLabelText('PIN'), '9999{Enter}')
    expect(await screen.findByText('Wrong PIN.')).toBeInTheDocument()
    expect(screen.getByLabelText('PIN')).toHaveValue('')
    expect(onUnlocked).not.toHaveBeenCalled()
    expect(store.getSnapshot().unlocked.has('work')).toBe(false)
  })

  it('takes only digits, at most 8, and needs at least 4 to try', async () => {
    await renderUnlock()
    const unlock = screen.getByRole('button', { name: 'Unlock' })
    expect(unlock).toBeDisabled()
    await userEvent.type(screen.getByLabelText('PIN'), 'a1b2-3 ')
    expect(screen.getByLabelText('PIN')).toHaveValue('123')
    expect(unlock).toBeDisabled()
    await userEvent.type(screen.getByLabelText('PIN'), '456789')
    expect(screen.getByLabelText('PIN')).toHaveValue('12345678')
    expect(unlock).toBeEnabled()
  })

  it('closes without opening the folder when the user cancels', async () => {
    const { onClose, onUnlocked } = await renderUnlock()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
    expect(onUnlocked).not.toHaveBeenCalled()
  })

  it('makes the user wait after five wrong PINs in a row', async () => {
    await renderUnlock()
    for (let index = 0; index < 5; index += 1) {
      await userEvent.type(screen.getByLabelText('PIN'), '0000{Enter}')
      await screen.findByLabelText('PIN')
    }
    expect(await screen.findByText('Too many tries. Wait 10 s.')).toBeInTheDocument()
    expect(screen.getByLabelText('PIN')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Unlock' })).toBeDisabled()
  })

  it('counts the seconds down and opens the field again when the wait is over', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const { storage, clock, options } = await lockedFolder()
    // The wait is already on the device: it ends in 10 seconds.
    const locks = JSON.parse(storage.data.get('justnotes.folderLocks') ?? '{}')
    locks.work.attempts = { failures: 5, lockedUntil: clock.time + 10_000 }
    storage.data.set('justnotes.folderLocks', JSON.stringify(locks))
    const store = createFolderLockStore(storage, options)
    render(
      inProvider(
        store,
        <FolderUnlockDialog
          folderId="work"
          folderName="Work"
          labels={labels}
          onUnlocked={() => {}}
          onClose={() => {}}
        />,
      ),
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

describe('FolderPinDialog', () => {
  async function renderPin(mode: 'set' | 'change' | 'remove', withPin: boolean) {
    const storage = memoryStorage()
    const store = createFolderLockStore(storage, { iterations: 1000 })
    if (withPin) await store.setPin('work', '4821')
    const onClose = vi.fn()
    render(
      inProvider(
        store,
        <FolderPinDialog
          mode={mode}
          folderId="work"
          folderName="Work"
          labels={labels}
          onClose={onClose}
        />,
      ),
    )
    return { store, storage, onClose }
  }

  describe('setting the PIN', () => {
    it('has the title of the folder and no field for a current PIN', async () => {
      await renderPin('set', false)
      expect(screen.getByRole('dialog', { name: 'Set a PIN for Work' })).toBeInTheDocument()
      expect(screen.queryByLabelText('Current PIN')).not.toBeInTheDocument()
      expect(screen.getByText(labels.notice)).toBeInTheDocument()
    })

    it('sets it, keeps the folder open for the user, and closes', async () => {
      const { store, storage, onClose } = await renderPin('set', false)
      await userEvent.type(screen.getByLabelText('New PIN'), '4821')
      await userEvent.type(screen.getByLabelText('Repeat the PIN'), '4821')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
      expect(store.getSnapshot().locks.work).toBeDefined()
      expect(store.getSnapshot().unlocked.has('work')).toBe(true)
      expect(storage.data.get('justnotes.folderLocks')).not.toContain('4821')
    })

    it('refuses a PIN that is too short', async () => {
      const { store } = await renderPin('set', false)
      await userEvent.type(screen.getByLabelText('New PIN'), '12')
      await userEvent.type(screen.getByLabelText('Repeat the PIN'), '12')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByText(labels.errors.invalid)).toBeInTheDocument()
      expect(store.getSnapshot().locks).toEqual({})
    })

    it('refuses two PINs that are not the same', async () => {
      const { store } = await renderPin('set', false)
      await userEvent.type(screen.getByLabelText('New PIN'), '4821')
      await userEvent.type(screen.getByLabelText('Repeat the PIN'), '4822')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByText(labels.errors.mismatch)).toBeInTheDocument()
      expect(store.getSnapshot().locks).toEqual({})
    })

    it('closes without a PIN when the user cancels', async () => {
      const { store, onClose } = await renderPin('set', false)
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(onClose).toHaveBeenCalled()
      expect(store.getSnapshot().locks).toEqual({})
    })
  })

  describe('changing the PIN', () => {
    async function fill(current: string) {
      await userEvent.type(screen.getByLabelText('Current PIN'), current)
      await userEvent.type(screen.getByLabelText('New PIN'), '1111')
      await userEvent.type(screen.getByLabelText('Repeat the PIN'), '1111')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    }

    it('needs the current PIN', async () => {
      const { store, onClose } = await renderPin('change', true)
      await fill('0000')
      expect(await screen.findByText(labels.errors.wrong)).toBeInTheDocument()
      expect(onClose).not.toHaveBeenCalled()
      expect(await store.unlock('work', '4821')).toEqual({ ok: true })
    })

    it('changes it when the current one is right', async () => {
      const { store, onClose } = await renderPin('change', true)
      await fill('4821')
      await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
      expect(await store.unlock('work', '1111')).toEqual({ ok: true })
    })

    it('says how long to wait when there were too many failures', async () => {
      const { store } = await renderPin('change', true)
      for (let index = 0; index < 5; index += 1) await store.unlock('work', '0000')
      await fill('4821')
      expect(await screen.findByText(labels.errors.waiting(10))).toBeInTheDocument()
    })
  })

  describe('removing the PIN', () => {
    it('needs the current PIN', async () => {
      const { store } = await renderPin('remove', true)
      await userEvent.type(screen.getByLabelText('Current PIN'), '0000')
      await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
      expect(await screen.findByText(labels.errors.wrong)).toBeInTheDocument()
      expect(store.getSnapshot().locks.work).toBeDefined()
    })

    it('takes the PIN off when the current one is right', async () => {
      const { store, onClose } = await renderPin('remove', true)
      await userEvent.type(screen.getByLabelText('Current PIN'), '4821')
      await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
      await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
      expect(store.getSnapshot().locks).toEqual({})
    })
  })
})
