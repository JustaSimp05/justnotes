import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { settingsLabels } from '../../test/settingsLabels'
import { NeedsInstallPermission } from './installer'
import type { Installer } from './installer'
import type { AppRelease, UpdateCheck } from './release'
import { UpdateBanner } from './UpdateBanner'
import { UpdateDialog } from './UpdateDialog'
import { UpdateIconButton } from './UpdateIconButton'
import { UpdateContext } from './updateContext'
import { createUpdateStore } from './updateStore'
import { VersionsSection } from './VersionsSection'

const labels = settingsLabels.versions

const release: AppRelease = {
  version: '0.9.0',
  publishedAt: null,
  pageUrl: 'https://example.test/r',
  notes: { version: '0.9.0', date: null, groups: [{ title: 'Added', items: ['Updates'] }] },
  assets: [],
}

function setDesktop(desktop: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: desktop,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

async function storeWith(result: UpdateCheck, installer?: Installer) {
  const store = createUpdateStore('0.8.0', async () => result, installer)
  await store.refresh()
  return store
}

function show(store: Awaited<ReturnType<typeof storeWith>>, ui: React.ReactNode) {
  return render(<UpdateContext.Provider value={store}>{ui}</UpdateContext.Provider>)
}

afterEach(() => vi.unstubAllGlobals())

describe('UpdateBanner', () => {
  it('shows a bar with the update button on a computer, and the user can close it', async () => {
    setDesktop(true)
    const store = await storeWith({ status: 'available', release })
    show(store, <UpdateBanner labels={labels} />)
    expect(screen.getByRole('status')).toHaveTextContent('Version 0.9.0 is available')
    await userEvent.click(screen.getByRole('button', { name: 'Later' }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('installs with one click, with no window, and shows how far the download is', async () => {
    setDesktop(true)
    const finish: { run: () => void } = { run: () => {} }
    const installer: Installer = (_release, report) =>
      new Promise<void>((resolve) => {
        report(40)
        finish.run = resolve
      })
    const store = await storeWith({ status: 'available', release }, installer)
    show(store, <UpdateBanner labels={labels} />)
    await userEvent.click(screen.getByRole('button', { name: 'Update' }))
    expect(store.getSnapshot().dialogOpen).toBe(false)
    expect(await screen.findByText('Downloading the update… 40%')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Update' })).toBeNull()
    finish.run()
  })

  it('says it failed and offers to try again', async () => {
    setDesktop(true)
    const installer: Installer = async () => {
      throw new Error('no space')
    }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const store = await storeWith({ status: 'available', release }, installer)
    show(store, <UpdateBanner labels={labels} />)
    await userEvent.click(screen.getByRole('button', { name: 'Update' }))
    expect(await screen.findByText('Could not update.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('shows nothing on a phone or when there is no newer version', async () => {
    setDesktop(false)
    show(await storeWith({ status: 'available', release }), <UpdateBanner labels={labels} />)
    expect(screen.queryByRole('status')).toBeNull()
    setDesktop(true)
    show(await storeWith({ status: 'current' }), <UpdateBanner labels={labels} />)
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('UpdateIconButton', () => {
  it('shows an icon on a phone that opens what is new', async () => {
    setDesktop(false)
    const store = await storeWith({ status: 'available', release })
    show(store, <UpdateIconButton labels={labels} />)
    await userEvent.click(screen.getByRole('button', { name: 'Version 0.9.0 is available' }))
    expect(store.getSnapshot().dialogOpen).toBe(true)
  })

  it('shows nothing on a computer or when the app is current', async () => {
    setDesktop(true)
    show(await storeWith({ status: 'available', release }), <UpdateIconButton labels={labels} />)
    expect(screen.queryByRole('button')).toBeNull()
    setDesktop(false)
    show(await storeWith({ status: 'unavailable' }), <UpdateIconButton labels={labels} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('UpdateDialog', () => {
  it('shows what the new version brings and updates with its button', async () => {
    const installer = vi.fn<Installer>(async () => {})
    const store = await storeWith({ status: 'available', release }, installer)
    store.openDialog()
    show(store, <UpdateDialog labels={labels} />)
    const dialog = await screen.findByRole('dialog', { name: 'Update to 0.9.0' })
    expect(within(dialog).getByText('Updates')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Update' }))
    expect(installer).toHaveBeenCalledWith(release, expect.any(Function))
    expect(store.getSnapshot().dialogOpen).toBe(false)
  })

  it('shows the download while it goes and the reason when it needs the permission', async () => {
    const installer: Installer = (_release, report) =>
      new Promise<void>(() => {
        report(70)
      })
    const store = await storeWith({ status: 'available', release }, installer)
    store.openDialog()
    show(store, <UpdateDialog labels={labels} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Update' }))
    expect(await screen.findByText('Downloading the update… 70%')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Update' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Later' })).toBeDisabled()
  })

  it('tells the user to allow the install when Android asks for it', async () => {
    const installer: Installer = async () => {
      throw new NeedsInstallPermission()
    }
    const store = await storeWith({ status: 'available', release }, installer)
    store.openDialog()
    show(store, <UpdateDialog labels={labels} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Update' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Allow the app to install apps')
  })

  it('stays closed when there is nothing to update to', async () => {
    const store = await storeWith({ status: 'current' })
    store.openDialog()
    show(store, <UpdateDialog labels={labels} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('VersionsSection check button', () => {
  it('looks for a newer version and says what it found', async () => {
    const store = createUpdateStore('0.9.0', async () => ({ status: 'current' }))
    show(store, <VersionsSection labels={labels} version="0.9.0" />)
    await userEvent.click(screen.getByRole('button', { name: 'Check for updates' }))
    expect(await screen.findByText('You have the latest version.')).toBeInTheDocument()
  })

  it('says it could not check, and offers the update when there is one', async () => {
    const offline = createUpdateStore('0.8.0', async () => ({ status: 'unavailable' }))
    const { unmount } = show(offline, <VersionsSection labels={labels} version="0.8.0" />)
    await userEvent.click(screen.getByRole('button', { name: 'Check for updates' }))
    expect(await screen.findByText(/Could not check/)).toBeInTheDocument()
    unmount()
    const online = await storeWith({ status: 'available', release })
    show(online, <VersionsSection labels={labels} version="0.8.0" />)
    expect(screen.getByRole('button', { name: 'Update' })).toBeInTheDocument()
  })
})
