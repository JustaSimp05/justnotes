import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { folderLockLabels } from '../../test/folderLockLabels'
import { lockLabels } from '../../test/lockLabels'
import { settingsLabels } from '../../test/settingsLabels'
import type { Biometrics } from './biometric'
import { BiometricProvider } from './BiometricProvider'
import { BIOMETRIC_STORAGE_KEY, createBiometricStore } from './biometricStore'
import { createFolderLockStore } from './folderLockStore'
import { FolderLockProvider } from './FolderLockProvider'
import { FolderUnlockDialog } from './FolderLockDialogs'
import { LockProvider } from './LockProvider'
import { AppLockGate } from './LockScreen'
import type { LockStorage } from './lockStorage'
import { createLockStore } from './lockStore'
import { SecuritySection } from './SecuritySection'

function memoryStorage(enabled = false): LockStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  if (enabled) data.set(BIOMETRIC_STORAGE_KEY, 'on')
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

// A phone with a fingerprint that matches or not, as the test says.
function phone(options: { enabled?: boolean; available?: boolean; matches?: boolean } = {}) {
  const { enabled = true, available = true, matches = true } = options
  const authenticate = vi.fn(async () => matches)
  const biometrics: Biometrics = { isAvailable: async () => available, authenticate }
  const store = createBiometricStore(memoryStorage(enabled), biometrics)
  return { store, authenticate }
}

describe('the app lock with the fingerprint', () => {
  async function lockedApp(biometric: ReturnType<typeof phone>) {
    const storage = memoryStorage()
    await createLockStore(storage, { iterations: 1000 }).setPin('4821')
    const store = createLockStore(storage, { iterations: 1000 })
    render(
      <BiometricProvider store={biometric.store}>
        <LockProvider store={store}>
          <AppLockGate labels={lockLabels}>
            <p>The notes</p>
          </AppLockGate>
        </LockProvider>
      </BiometricProvider>,
    )
    return store
  }

  it('asks for the fingerprint by itself when it opens, and shows the app when it matches', async () => {
    const biometric = phone()
    await lockedApp(biometric)
    expect(await screen.findByText('The notes')).toBeInTheDocument()
    expect(biometric.authenticate).toHaveBeenCalledTimes(1)
    expect(biometric.authenticate).toHaveBeenCalledWith({
      reason: 'Unlock JustNotes',
      cancel: 'Use PIN',
    })
  })

  it('stays on the PIN when the fingerprint does not match, and the PIN still opens it', async () => {
    const biometric = phone({ matches: false })
    await lockedApp(biometric)
    await vi.waitFor(() => expect(biometric.authenticate).toHaveBeenCalledTimes(1))
    expect(screen.queryByText('The notes')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('PIN'), '4821{Enter}')
    expect(await screen.findByText('The notes')).toBeInTheDocument()
  })

  it('offers a button to ask for the fingerprint again', async () => {
    const biometric = phone({ matches: false })
    await lockedApp(biometric)
    await vi.waitFor(() => expect(biometric.authenticate).toHaveBeenCalledTimes(1))
    await userEvent.click(await screen.findByRole('button', { name: 'Use fingerprint' }))
    expect(biometric.authenticate).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['the user did not choose it', { enabled: false }],
    ['the device has no fingerprint', { available: false }],
  ])('shows only the PIN when %s', async (_name, options) => {
    const biometric = phone(options)
    await lockedApp(biometric)
    expect(await screen.findByLabelText('PIN')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Use fingerprint' })).not.toBeInTheDocument()
    expect(biometric.authenticate).not.toHaveBeenCalled()
  })
})

describe('a locked folder with the fingerprint', () => {
  async function lockedFolder(biometric: ReturnType<typeof phone>) {
    const storage = memoryStorage()
    await createFolderLockStore(storage, { iterations: 1000 }).setPin('work', '4821')
    const store = createFolderLockStore(storage, { iterations: 1000 })
    const onUnlocked = vi.fn()
    render(
      <BiometricProvider store={biometric.store}>
        <FolderLockProvider store={store}>
          <FolderUnlockDialog
            folderId="work"
            folderName="Work"
            labels={folderLockLabels}
            onUnlocked={onUnlocked}
            onClose={() => {}}
          />
        </FolderLockProvider>
      </BiometricProvider>,
    )
    return { store, onUnlocked }
  }

  it('opens the folder when the fingerprint matches', async () => {
    const biometric = phone()
    const { store, onUnlocked } = await lockedFolder(biometric)
    await vi.waitFor(() => expect(onUnlocked).toHaveBeenCalledTimes(1))
    expect(store.getSnapshot().unlocked.has('work')).toBe(true)
    expect(biometric.authenticate).toHaveBeenCalledWith({
      reason: 'Open this folder',
      cancel: 'Use PIN',
    })
  })

  it('keeps it closed when it does not match, and the PIN still works', async () => {
    const biometric = phone({ matches: false })
    const { store, onUnlocked } = await lockedFolder(biometric)
    await vi.waitFor(() => expect(biometric.authenticate).toHaveBeenCalledTimes(1))
    expect(onUnlocked).not.toHaveBeenCalled()
    expect(store.getSnapshot().unlocked.has('work')).toBe(false)
    await userEvent.type(screen.getByLabelText('PIN'), '4821{Enter}')
    await vi.waitFor(() => expect(onUnlocked).toHaveBeenCalledTimes(1))
  })

  it('shows only the PIN when the user did not choose the fingerprint', async () => {
    const biometric = phone({ enabled: false })
    await lockedFolder(biometric)
    expect(screen.queryByRole('button', { name: 'Use fingerprint' })).not.toBeInTheDocument()
    expect(biometric.authenticate).not.toHaveBeenCalled()
  })
})

describe('the switch in Security', () => {
  const labels = settingsLabels.security

  async function renderSection(options: {
    biometric: ReturnType<typeof phone>
    appPin?: boolean
    folderPin?: boolean
  }) {
    const lock = createLockStore(memoryStorage(), { iterations: 1000 })
    if (options.appPin) await lock.setPin('4821')
    const folders = createFolderLockStore(memoryStorage(), { iterations: 1000 })
    if (options.folderPin) await folders.setPin('work', '4821')
    render(
      <BiometricProvider store={options.biometric.store}>
        <LockProvider store={lock}>
          <FolderLockProvider store={folders}>
            <SecuritySection labels={labels} />
          </FolderLockProvider>
        </LockProvider>
      </BiometricProvider>,
    )
  }

  it('is offered when the device has a fingerprint and the app has a PIN', async () => {
    await renderSection({ biometric: phone({ enabled: false }), appPin: true })
    expect(await screen.findByRole('switch', { name: labels.biometric.setting })).not.toBeChecked()
  })

  it('is also offered when only a folder has a PIN', async () => {
    await renderSection({ biometric: phone({ enabled: false }), folderPin: true })
    expect(await screen.findByRole('switch')).toBeInTheDocument()
  })

  it('is not offered when there is no PIN to skip', async () => {
    const biometric = phone({ enabled: false })
    await renderSection({ biometric })
    await vi.waitFor(() => expect(biometric.store.getSnapshot().available).toBe(true))
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })

  it('is not offered when the device has no fingerprint', async () => {
    await renderSection({ biometric: phone({ available: false }), appPin: true })
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })

  it('turns on once the fingerprint is given', async () => {
    const biometric = phone({ enabled: false })
    await renderSection({ biometric, appPin: true })
    await userEvent.click(await screen.findByRole('switch'))
    await vi.waitFor(() => expect(screen.getByRole('switch')).toBeChecked())
    expect(biometric.authenticate).toHaveBeenCalledWith({
      reason: labels.biometric.reason,
      cancel: labels.biometric.cancel,
    })
  })

  it('stays off and says so when the fingerprint does not match', async () => {
    await renderSection({ biometric: phone({ enabled: false, matches: false }), appPin: true })
    await userEvent.click(await screen.findByRole('switch'))
    expect(await screen.findByText(labels.biometric.failed)).toBeInTheDocument()
    expect(screen.getByRole('switch')).not.toBeChecked()
  })

  it('turns off without asking for the fingerprint', async () => {
    const biometric = phone({ enabled: true })
    await renderSection({ biometric, appPin: true })
    await userEvent.click(await screen.findByRole('switch'))
    await vi.waitFor(() => expect(screen.getByRole('switch')).not.toBeChecked())
    expect(biometric.authenticate).not.toHaveBeenCalled()
  })
})
