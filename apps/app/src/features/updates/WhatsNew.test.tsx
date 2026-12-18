import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { settingsLabels } from '../../test/settingsLabels'
import { VersionsSection } from './VersionsSection'
import { WhatsNew } from './WhatsNew'

const labels = settingsLabels.versions

beforeEach(async () => {
  await Promise.all([db.notes.clear(), db.folders.clear(), db.versionHistory.clear()])
})

describe('WhatsNew', () => {
  it('writes the version down and says nothing on a fresh install', async () => {
    render(<WhatsNew labels={labels} version="0.9.0" />)
    await waitFor(async () => expect(await db.versionHistory.count()).toBe(1))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('tells the user what is new once, after an update', async () => {
    await db.versionHistory.put({
      version: '0.8.0',
      firstRunAt: 1,
      notes: null,
      announced: true,
    })
    const user = userEvent.setup()
    render(<WhatsNew labels={labels} version="0.9.0" />)
    expect(await screen.findByRole('dialog', { name: 'What’s new in 0.9.0' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Got it' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect((await db.versionHistory.get('0.9.0'))?.announced).toBe(true)
  })
})

describe('VersionsSection', () => {
  it('lists the versions that ran, the newest first, with the current one marked', async () => {
    await db.versionHistory.bulkPut([
      { version: '0.8.0', firstRunAt: 1, notes: null, announced: true },
      {
        version: '0.9.0',
        firstRunAt: 2,
        notes: { version: '0.9.0', date: null, groups: [{ title: 'Added', items: ['Updates'] }] },
        announced: true,
      },
    ])
    render(<VersionsSection labels={labels} version="0.9.0" />)
    await screen.findByText('0.9.0')
    const items = screen
      .getAllByRole('listitem')
      .filter((item) => item.querySelector('summary') !== null)
    expect(items[0].textContent).toContain('0.9.0')
    expect(items[0].textContent).toContain('Current')
    expect(items[0].textContent).toContain('Updates')
    expect(items[1].textContent).toContain('0.8.0')
  })
})
