import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { settingsLabels } from '../../test/settingsLabels'
import { db } from '../notes/db'
import { BackupSection } from './BackupSection'
import { packBackup } from './format'
import type { BackupData } from './types'

const labels = settingsLabels.backup

beforeEach(async () => {
  await Promise.all([
    db.notes.clear(),
    db.folders.clear(),
    db.tags.clear(),
    db.images.clear(),
    db.pins.clear(),
    db.schedules.clear(),
    db.scheduleSubjects.clear(),
    db.pending.clear(),
    db.purges.clear(),
    db.restorePoints.clear(),
  ])
})

const note = (id: string, updatedAt = 10) => ({
  id,
  title: id,
  content: '',
  folderId: null,
  tagIds: [],
  createdAt: 1,
  updatedAt,
  deletedAt: null,
})

const backup = (notes: BackupData['notes']) =>
  packBackup(
    {
      notes,
      folders: [],
      tags: [],
      images: [],
      attachments: [],
      pins: [],
      noteSubjects: [],
      schedules: [],
      scheduleSubjects: [],
    },
    { now: 1_000_000, appVersion: 'x' },
  )

describe('BackupSection', () => {
  it('saves a copy with a dated name and says what it holds', async () => {
    await db.notes.put(note('a'))
    const save = vi.fn(async () => true)
    render(<BackupSection labels={labels} save={save} pick={async () => null} language="en" />)
    await userEvent.click(screen.getByRole('button', { name: labels.exportButton }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    const [fileName, bytes] = save.mock.calls[0] as unknown as [string, Uint8Array]
    expect(fileName).toMatch(/^justnotes-backup-\d{4}-\d{2}-\d{2}\.zip$/)
    expect(bytes.length).toBeGreaterThan(0)
    expect(await screen.findByRole('status')).toHaveTextContent(
      labels.exported({ notes: 1, folders: 0, tags: 0, images: 0 }),
    )
  })

  it('says nothing when the user closes the chooser without saving', async () => {
    render(<BackupSection labels={labels} save={async () => false} pick={async () => null} />)
    await userEvent.click(screen.getByRole('button', { name: labels.exportButton }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: labels.exportButton })).toBeEnabled(),
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('shows what importing would do and changes nothing until it is confirmed', async () => {
    await db.notes.put(note('mine'))
    const bytes = backup([note('mine'), note('new')])
    render(<BackupSection labels={labels} pick={async () => bytes} language="en" />)
    await userEvent.click(screen.getByRole('button', { name: labels.importButton }))
    expect(await screen.findByText(labels.previewSafe)).toBeInTheDocument()
    expect(screen.getByText(labels.kinds.notes)).toBeInTheDocument()
    expect(
      screen.getByText(labels.counts({ added: 1, updated: 0, unchanged: 1, skipped: 0 })),
    ).toBeInTheDocument()
    expect(await db.notes.count()).toBe(1)

    await userEvent.click(screen.getByRole('button', { name: labels.confirm }))
    expect(await screen.findByText(labels.imported)).toBeInTheDocument()
    expect(await db.notes.count()).toBe(2)
  })

  it('keeps a restore point of what was there before importing, so the import can be undone', async () => {
    await db.notes.put(note('mine'))
    const bytes = backup([note('mine'), note('new')])
    render(<BackupSection labels={labels} pick={async () => bytes} language="en" />)
    await userEvent.click(screen.getByRole('button', { name: labels.importButton }))
    await userEvent.click(await screen.findByRole('button', { name: labels.confirm }))
    expect(await screen.findByText(labels.imported)).toBeInTheDocument()
    const [point] = await db.restorePoints.toArray()
    expect(point?.reason).toBe('before-import')
    expect(point?.data.notes.map((item) => item.id)).toEqual(['mine'])
  })

  it('shows the pinned notes of a copy that only differs in them, and imports them', async () => {
    await db.notes.put(note('a'))
    const bytes = packBackup(
      {
        notes: [note('a')],
        folders: [],
        tags: [],
        images: [],
        attachments: [],
        noteSubjects: [],
        pins: [{ noteId: 'a', rank: 1, updatedAt: 5, deletedAt: null }],
        schedules: [],
        scheduleSubjects: [],
      },
      { now: 1_000_000, appVersion: 'x' },
    )
    render(<BackupSection labels={labels} pick={async () => bytes} language="en" />)
    await userEvent.click(screen.getByRole('button', { name: labels.importButton }))
    expect(await screen.findByText(labels.kinds.pins)).toBeInTheDocument()
    expect(screen.queryByText(labels.previewNothing)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: labels.confirm }))
    expect(await screen.findByText(labels.imported)).toBeInTheDocument()
    expect(await db.pins.count()).toBe(1)
  })

  it('shows the schedules of a copy that only differs in them, and imports them', async () => {
    const bytes = packBackup(
      {
        notes: [],
        folders: [],
        tags: [],
        images: [],
        attachments: [],
        pins: [],
        noteSubjects: [],
        schedules: [{ id: 's', name: 'Semester', createdAt: 1, updatedAt: 2, deletedAt: null }],
        scheduleSubjects: [
          {
            id: 'u',
            scheduleId: 's',
            name: 'Math',
            days: [1],
            kind: null,
            modality: null,
            startMinutes: null,
            endMinutes: null,
            room: '',
            teacher: '',
            color: '#2563eb',
            createdAt: 1,
            updatedAt: 2,
            deletedAt: null,
          },
        ],
      },
      { now: 1_000_000, appVersion: 'x' },
    )
    render(<BackupSection labels={labels} pick={async () => bytes} language="en" />)
    await userEvent.click(screen.getByRole('button', { name: labels.importButton }))
    expect(await screen.findByText(labels.kinds.schedules)).toBeInTheDocument()
    expect(screen.getByText(labels.kinds.subjects)).toBeInTheDocument()
    expect(screen.queryByText(labels.previewNothing)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: labels.confirm }))
    expect(await screen.findByText(labels.imported)).toBeInTheDocument()
    expect(await db.schedules.count()).toBe(1)
    expect(await db.scheduleSubjects.count()).toBe(1)
  })

  it('imports nothing when the user cancels', async () => {
    render(<BackupSection labels={labels} pick={async () => backup([note('new')])} />)
    await userEvent.click(screen.getByRole('button', { name: labels.importButton }))
    await userEvent.click(await screen.findByRole('button', { name: labels.cancel }))
    expect(screen.queryByText(labels.previewSafe)).not.toBeInTheDocument()
    expect(await db.notes.count()).toBe(0)
  })

  it('says so, and cannot be confirmed, when the copy has nothing new', async () => {
    await db.notes.put(note('a'))
    render(<BackupSection labels={labels} pick={async () => backup([note('a')])} />)
    await userEvent.click(screen.getByRole('button', { name: labels.importButton }))
    expect(await screen.findByText(labels.previewNothing)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: labels.confirm })).toBeDisabled()
  })

  it('does nothing when no file is chosen', async () => {
    render(<BackupSection labels={labels} pick={async () => null} />)
    await userEvent.click(screen.getByRole('button', { name: labels.importButton }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: labels.importButton })).toBeEnabled(),
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('explains a file that is not a backup, and changes nothing', async () => {
    await db.notes.put(note('mine'))
    render(<BackupSection labels={labels} pick={async () => new Uint8Array([1, 2, 3])} />)
    await userEvent.click(screen.getByRole('button', { name: labels.importButton }))
    expect(await screen.findByRole('alert')).toHaveTextContent(labels.errors['not-a-zip'])
    expect(await db.notes.count()).toBe(1)
  })

  it('explains it when saving the file fails', async () => {
    render(
      <BackupSection
        labels={labels}
        save={async () => {
          throw new Error('no space')
        }}
        pick={async () => null}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: labels.exportButton }))
    expect(await screen.findByRole('alert')).toHaveTextContent(labels.errors.unknown)
  })
})
