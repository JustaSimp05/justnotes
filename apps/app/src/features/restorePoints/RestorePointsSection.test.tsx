import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { settingsLabels } from '../../test/settingsLabels'
import { db } from '../notes/db'
import { addNote, deleteNote } from '../notes/operations'
import { SettingsProvider } from '../settings/SettingsProvider'
import { createSettingsStore } from '../settings/settingsStore'
import { createRestorePoint } from './operations'
import { RestorePointsSection } from './RestorePointsSection'

const labels = settingsLabels.backup.restorePoints
const none: ReadonlySet<string> = new Set()

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.tags.clear()
  await db.images.clear()
  await db.schedules.clear()
  await db.scheduleSubjects.clear()
  await db.restorePoints.clear()
  await db.pending.clear()
})

function freshStore() {
  const memory = new Map<string, string>()
  return createSettingsStore({
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => void memory.set(key, value),
  })
}

function show(store = freshStore()) {
  render(
    <SettingsProvider store={store}>
      <RestorePointsSection labels={labels} language="en" />
    </SettingsProvider>,
  )
  return store
}

const when = (time: number) =>
  new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(time))

const DAY = Date.UTC(2026, 11, 20, 15, 30)

describe('the settings of the restore points', () => {
  it('has them on by default, keeping the last 7, once a day', () => {
    show()
    expect(screen.getByRole('switch', { name: labels.autoTitle })).toBeChecked()
    expect(screen.getByRole('radio', { name: labels.keepOption(7) })).toBeChecked()
    expect(screen.getByRole('radio', { name: labels.every.day })).toBeChecked()
  })

  it('offers 3, 7, 14 and 30 copies', () => {
    show()
    const keep = [3, 7, 14, 30].map((count) => labels.keepOption(count))
    for (const name of keep) expect(screen.getByRole('radio', { name })).toBeInTheDocument()
  })

  it('can be turned off, and the other choices cannot be changed while it is off', async () => {
    const store = show()
    await userEvent.click(screen.getByRole('switch', { name: labels.autoTitle }))
    expect(screen.getByRole('switch', { name: labels.autoTitle })).not.toBeChecked()
    expect(store.getSnapshot().restorePointsOn?.value).toBe(false)
    expect(screen.getByRole('radio', { name: labels.keepOption(14) })).toBeDisabled()
    expect(screen.getByRole('radio', { name: labels.every.week })).toBeDisabled()

    await userEvent.click(screen.getByRole('switch', { name: labels.autoTitle }))
    expect(store.getSnapshot().restorePointsOn?.value).toBe(true)
    expect(screen.getByRole('radio', { name: labels.keepOption(14) })).toBeEnabled()
  })

  it('saves how many copies to keep and how often', async () => {
    const store = show()
    await userEvent.click(screen.getByRole('radio', { name: labels.keepOption(30) }))
    await userEvent.click(screen.getByRole('radio', { name: labels.every.week }))
    expect(store.getSnapshot().restorePointsKeep?.value).toBe(30)
    expect(store.getSnapshot().restorePointsEvery?.value).toBe('week')
    expect(screen.getByRole('radio', { name: labels.keepOption(30) })).toBeChecked()
  })
})

describe('the list of restore points', () => {
  it('says so when there are none', async () => {
    show()
    expect(await screen.findByText(labels.empty)).toBeInTheDocument()
  })

  it('shows each copy with its day, why it was made and what it holds', async () => {
    await addNote({ title: 'A' })
    await createRestorePoint('automatic', none, { now: DAY, id: 'p1', keep: 7 })
    await createRestorePoint('before-import', none, { now: DAY + 1000, id: 'p2', keep: 7 })
    show()
    const items = await screen.findAllByRole('listitem')
    expect(items).toHaveLength(2)
    // The newest first.
    expect(within(items[0]!).getByText(labels.reasons['before-import'])).toBeInTheDocument()
    expect(within(items[1]!).getByText(labels.reasons.automatic)).toBeInTheDocument()
    expect(within(items[1]!).getByText(when(DAY))).toBeInTheDocument()
    expect(
      within(items[1]!).getByText(
        labels.contents({ notes: 1, folders: 0, tags: 0, schedules: 0, subjects: 0 }),
      ),
    ).toBeInTheDocument()
  })

  it('deletes only the copy that was asked, after asking', async () => {
    await addNote({ title: 'A' })
    await createRestorePoint('automatic', none, { now: DAY, id: 'p1', keep: 7 })
    await createRestorePoint('before-import', none, { now: DAY + 60_000, id: 'p2', keep: 7 })
    show()
    await userEvent.click(
      await screen.findByRole('button', { name: `${labels.remove} (${when(DAY)})` }),
    )
    const ask = await screen.findByRole('dialog', { name: labels.deleteTitle(when(DAY)) })
    expect(await db.restorePoints.count()).toBe(2)
    await userEvent.click(within(ask).getByRole('button', { name: labels.deleteConfirm }))
    await waitFor(async () => expect(await db.restorePoints.count()).toBe(1))
    expect((await db.restorePoints.toArray())[0]?.id).toBe('p2')
    expect(await db.notes.count()).toBe(1)
  })

  it('does nothing when the question is cancelled', async () => {
    await addNote({ title: 'A' })
    await createRestorePoint('automatic', none, { now: DAY, id: 'p1', keep: 7 })
    show()
    await userEvent.click(
      await screen.findByRole('button', { name: `${labels.remove} (${when(DAY)})` }),
    )
    const ask = await screen.findByRole('dialog', { name: labels.deleteTitle(when(DAY)) })
    await userEvent.click(within(ask).getByRole('button', { name: labels.cancel }))
    expect(await db.restorePoints.count()).toBe(1)
  })
})

describe('restoring a copy', () => {
  async function pointWithDeletedNote() {
    const note = await addNote({ title: 'Lost', content: 'words' })
    await createRestorePoint('automatic', none, { now: DAY, id: 'p1', keep: 7 })
    await deleteNote(note.id, DAY + 5000)
    return note
  }

  it('asks first, explaining that nothing is replaced, and changes nothing until confirmed', async () => {
    const note = await pointWithDeletedNote()
    show()
    await userEvent.click(
      await screen.findByRole('button', { name: `${labels.restore} (${when(DAY)})` }),
    )
    const ask = await screen.findByRole('dialog', { name: labels.restoreTitle(when(DAY)) })
    expect(within(ask).getByText(labels.restoreMessage)).toBeInTheDocument()
    expect((await db.notes.get(note.id))?.deletedAt).not.toBeNull()
  })

  it('brings back what was deleted and says what came back', async () => {
    const note = await pointWithDeletedNote()
    show()
    await userEvent.click(
      await screen.findByRole('button', { name: `${labels.restore} (${when(DAY)})` }),
    )
    const ask = await screen.findByRole('dialog', { name: labels.restoreTitle(when(DAY)) })
    await userEvent.click(within(ask).getByRole('button', { name: labels.restoreConfirm }))
    expect(await screen.findByText(labels.restoredTitle)).toBeInTheDocument()
    expect(screen.getByText(`${labels.restoredKinds.notesBack}: 1`)).toBeInTheDocument()
    expect((await db.notes.get(note.id))?.deletedAt).toBeNull()
    // A safety copy of how it was before is in the list now.
    expect(await screen.findByText(labels.reasons['before-restore'])).toBeInTheDocument()
  })

  it('says so when there was nothing to bring back', async () => {
    await addNote({ title: 'Same' })
    await createRestorePoint('automatic', none, { now: DAY, id: 'p1', keep: 7 })
    show()
    await userEvent.click(
      await screen.findByRole('button', { name: `${labels.restore} (${when(DAY)})` }),
    )
    const ask = await screen.findByRole('dialog', { name: labels.restoreTitle(when(DAY)) })
    await userEvent.click(within(ask).getByRole('button', { name: labels.restoreConfirm }))
    expect(await screen.findByText(labels.nothingToRestore)).toBeInTheDocument()
  })

  it('marks the old version of an edited note, so it can be told apart', async () => {
    const note = await addNote({ title: 'Plan', content: 'old' })
    await createRestorePoint('automatic', none, { now: DAY, id: 'p1', keep: 7 })
    await db.notes.update(note.id, { content: 'new', updatedAt: DAY + 9000 })
    show()
    await userEvent.click(
      await screen.findByRole('button', { name: `${labels.restore} (${when(DAY)})` }),
    )
    const ask = await screen.findByRole('dialog', { name: labels.restoreTitle(when(DAY)) })
    await userEvent.click(within(ask).getByRole('button', { name: labels.restoreConfirm }))
    expect(await screen.findByText(`${labels.restoredKinds.notesCopied}: 1`)).toBeInTheDocument()
    const titles = (await db.notes.toArray()).map((item) => item.title).sort()
    expect(titles).toEqual([labels.copyTitle('Plan', when(DAY)), 'Plan'].sort())
  })

  it('says it could not when the copy is gone by then, and changes nothing', async () => {
    const note = await pointWithDeletedNote()
    show()
    await userEvent.click(
      await screen.findByRole('button', { name: `${labels.restore} (${when(DAY)})` }),
    )
    const ask = await screen.findByRole('dialog', { name: labels.restoreTitle(when(DAY)) })
    await db.restorePoints.delete('p1')
    await userEvent.click(within(ask).getByRole('button', { name: labels.restoreConfirm }))
    expect(await screen.findByRole('alert')).toHaveTextContent(labels.failed)
    expect((await db.notes.get(note.id))?.deletedAt).not.toBeNull()
  })
})
