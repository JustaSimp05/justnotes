import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { conflictDialogLabels as labels } from '../../test/conflictLabels'
import { createFakeRemote } from '../../test/fakeRemote'
import { addFolder, updateFolderName } from '../folders/operations'
import { db } from '../notes/db'
import { addNote, editNote } from '../notes/operations'
import { ConflictDialog } from './ConflictDialog'
import type { ConflictTarget } from './ConflictDialog'
import { listConflicts } from './conflicts'
import { listPending } from './pending'
import { pushPending } from './push'
import { toFolderRow, toNoteRow } from './rows'

const device = { id: 'device-1', name: 'Windows' }
const other = { id: 'device-2', name: 'Android' }

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
  await db.syncState.clear()
  await db.conflicts.clear()
})

async function noteInConflict() {
  const server = createFakeRemote()
  const note = await addNote({ title: 'Original', content: 'base' })
  await pushPending(server.remote, device)
  server.writeNote({
    ...toNoteRow(note, other),
    title: 'Theirs',
    content: 'their text',
    updated_at: note.updatedAt + 5000,
  })
  await editNote(note.id, { title: 'Mine', content: 'my text' }, note.updatedAt + 3000)
  await pushPending(server.remote, device)
  return { server, note }
}

function show(target: ConflictTarget | null, onClose = vi.fn()) {
  render(<ConflictDialog target={target} onClose={onClose} labels={labels} language="en" />)
  return { onClose, user: userEvent.setup() }
}

describe('ConflictDialog', () => {
  it('stays closed without a target', () => {
    show(null)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows both versions with their text, date and the device of the other one', async () => {
    const { note } = await noteInConflict()
    show({ kind: 'note', id: note.id })

    const mine = await screen.findByRole('region', { name: labels.mine })
    expect(within(mine).getByText('Mine')).toBeInTheDocument()
    expect(within(mine).getByText('my text')).toBeInTheDocument()
    const theirs = screen.getByRole('region', { name: labels.theirs('Android') })
    expect(within(theirs).getByText('Theirs')).toBeInTheDocument()
    expect(within(theirs).getByText('their text')).toBeInTheDocument()
    expect(within(theirs).getByText(/^Edited: /)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: labels.keepBoth })).toBeInTheDocument()
  })

  it('names an unknown device', async () => {
    const { note } = await noteInConflict()
    await db.conflicts.update(['note', note.id], { remoteDevice: { id: null, name: null } })
    show({ kind: 'note', id: note.id })
    expect(
      await screen.findByRole('region', { name: labels.theirs(labels.unknownDevice) }),
    ).toBeInTheDocument()
  })

  it('keeps this version and lets it go up on top of the other one', async () => {
    const { note, server } = await noteInConflict()
    const { onClose, user } = show({ kind: 'note', id: note.id })

    await user.click(await screen.findByRole('button', { name: labels.keepMine }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(await listConflicts()).toEqual([])
    expect((await listPending())[0]).toMatchObject({ id: note.id })
    expect((await listPending())[0]?.held).toBeUndefined()
    await pushPending(server.remote, device)
    expect(server.notes.get(note.id)?.title).toBe('Mine')
  })

  it('keeps the other version instead of this one', async () => {
    const { note } = await noteInConflict()
    const { onClose, user } = show({ kind: 'note', id: note.id })

    await user.click(await screen.findByRole('button', { name: labels.keepTheirs }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(await db.notes.get(note.id)).toMatchObject({ title: 'Theirs', content: 'their text' })
    expect(await listConflicts()).toEqual([])
    expect(await listPending()).toEqual([])
  })

  it('keeps both: the other becomes a new note', async () => {
    const { note } = await noteInConflict()
    const { onClose, user } = show({ kind: 'note', id: note.id })

    await user.click(await screen.findByRole('button', { name: labels.keepBoth }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const notes = await db.notes.toArray()
    expect(notes.map((n) => n.title).sort()).toEqual(['Mine', 'Theirs (copy)'])
    expect(await listConflicts()).toEqual([])
  })

  it('does nothing until a button is pressed, and closes with its button', async () => {
    const { note } = await noteInConflict()
    const { onClose, user } = show({ kind: 'note', id: note.id })
    await screen.findByRole('button', { name: labels.keepMine })
    expect(await listConflicts()).toHaveLength(1)
    expect(onClose).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: labels.close }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(await listConflicts()).toHaveLength(1)
    expect((await db.notes.get(note.id))?.title).toBe('Mine')
  })

  it('closes by itself when the conflict is not there any more', async () => {
    const { note } = await noteInConflict()
    const { onClose } = show({ kind: 'note', id: note.id })
    await screen.findByRole('button', { name: labels.keepMine })

    await db.conflicts.clear()

    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('shows that a note was deleted on one side', async () => {
    const { note } = await noteInConflict()
    const conflict = await db.conflicts.get(['note', note.id])
    if (!conflict || conflict.kind !== 'note') throw new Error('missing')
    await db.conflicts.update(['note', note.id], {
      remote: { ...conflict.remote, deletedAt: 9000 },
    })
    show({ kind: 'note', id: note.id })
    const theirs = await screen.findByRole('region', { name: labels.theirs('Android') })
    expect(within(theirs).getByText(labels.deleted)).toBeInTheDocument()
  })

  it('resolves a folder, without the option to keep both', async () => {
    const server = createFakeRemote()
    const folder = await addFolder({ name: 'Original' })
    await pushPending(server.remote, device)
    server.writeFolder({ ...toFolderRow(folder, other), name: 'Theirs' })
    await updateFolderName(folder.id, 'Mine')
    await pushPending(server.remote, device)
    const { onClose, user } = show({ kind: 'folder', id: folder.id })

    expect(await screen.findByRole('dialog', { name: labels.folderTitle })).toBeInTheDocument()
    expect(screen.getByText('Mine')).toBeInTheDocument()
    expect(screen.getByText('Theirs')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: labels.keepBoth })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: labels.keepTheirs }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect((await db.folders.get(folder.id))?.name).toBe('Theirs')
  })
})
