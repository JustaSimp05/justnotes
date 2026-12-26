import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { en } from '../../i18n/en'
import { createFakeRemote } from '../../test/fakeRemote'
import { packBackup, unpackBackup } from '../backup/format'
import { readBackupData } from '../backup/storage'
import { db } from '../notes/db'
import { addNote, deleteNote, purgeNote } from '../notes/operations'
import { listPending } from '../sync/pending'
import { pullChanges } from '../sync/pull'
import { pushPending } from '../sync/push'
import { AttachmentList } from './AttachmentList'
import {
  addAttachment,
  listNoteAttachments,
  MAX_ATTACHMENT_BYTES,
  removeAttachment,
} from './operations'

const device = { id: 'device-1', name: 'PC' }
const pdf = () => new File(['hello'], 'class.pdf', { type: 'application/pdf' })

// The database of the tests only keeps whole the files of Node, not the ones of the page.
const nodeBuffer = 'node:buffer'
const { Blob: NodeBlob } = await import(/* @vite-ignore */ nodeBuffer)

beforeEach(async () => {
  vi.spyOn(File.prototype, 'slice').mockImplementation(
    () => new NodeBlob(['hello'], { type: 'application/pdf' }) as Blob,
  )
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('the files of a note', () => {
  it('are kept with the note without changing it, up to the limit', async () => {
    const note = await addNote({ title: 'T', content: 'text' })
    await addAttachment(note.id, pdf())
    const big = new File([new Uint8Array(MAX_ATTACHMENT_BYTES + 1)], 'big.bin')

    expect(await addAttachment(note.id, big)).toEqual({ ok: false, reason: 'too-big' })
    expect((await listNoteAttachments(note.id)).map((file) => file.name)).toEqual(['class.pdf'])
    expect(await db.notes.get(note.id)).toEqual(note)
  })

  it('go with the note when it is deleted for good, and not before', async () => {
    const note = await addNote({ title: 'T' })
    await addAttachment(note.id, pdf())
    await deleteNote(note.id)
    expect(await db.attachments.count()).toBe(1)
    await purgeNote(note.id)
    expect(await db.attachments.count()).toBe(0)
  })

  it('reach another device, and so does removing one', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'T' })
    const added = await addAttachment(note.id, pdf(), 10)
    if (!added.ok) throw new Error('not added')
    await pushPending(server.remote, device)
    expect(await listPending()).toEqual([])
    const here = [db.attachments, db.serverRevisions, db.syncState]

    await Promise.all(here.map((table) => table.clear()))
    await pullChanges(server.remote)
    expect((await listNoteAttachments(note.id)).map((file) => file.name)).toEqual(['class.pdf'])

    await removeAttachment(added.attachment.id, 20)
    await pushPending(server.remote, device)
    expect(server.attachments.get(added.attachment.id)?.deleted_at).toBe(20)
  })

  it('wait without stopping the rest when the server cannot take them yet', async () => {
    const server = createFakeRemote()
    server.state.withoutAttachments = true
    const note = await addNote({ title: 'T' })
    await addAttachment(note.id, pdf())

    expect((await pushPending(server.remote, device)).stopped).toBeNull()
    expect(server.notes.has(note.id)).toBe(true)
    expect((await listPending()).map((change) => change.kind)).toEqual(['attachment'])
    expect((await pullChanges(server.remote)).stopped).toBeNull()
  })

  it('are part of a backup', async () => {
    const note = await addNote({ title: 'T' })
    await addAttachment(note.id, pdf())
    const { data } = await readBackupData(new Set())

    const zip = packBackup(data, { now: 1, appVersion: 'test' })
    const [file] = unpackBackup(zip).data.attachments

    expect(file).toMatchObject({ noteId: note.id, name: 'class.pdf' })
    expect(new TextDecoder().decode(file.bytes)).toBe('hello')
  })

  it('are added, saved and removed under the note', async () => {
    const note = await addNote({ title: 'T' })
    const save = vi.fn().mockResolvedValue(true)
    const user = userEvent.setup()
    render(<AttachmentList noteId={note.id} labels={en.attachments} save={save} />)

    await user.upload(screen.getByTestId('attachment-input'), pdf())
    await user.click(await screen.findByRole('button', { name: en.attachments.save }))
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith('class.pdf', expect.anything(), 'application/pdf'),
    )

    await user.click(screen.getByRole('button', { name: en.attachments.remove }))
    const dialog = screen.getByRole('dialog')
    await user.click(screen.getAllByRole('button', { name: en.attachments.remove }).at(-1)!)
    expect(dialog).not.toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('class.pdf')).not.toBeInTheDocument())
  })
})
