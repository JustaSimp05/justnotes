import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLiveQuery } from 'dexie-react-hooks'
import { beforeEach, describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import { createFakeRemote } from '../../test/fakeRemote'
import { contentToPlainText, plainTextToDocument, serializeContent } from '../editor/content'
import { db } from '../notes/db'
import { addNote, deleteNote, editNote, purgeNote } from '../notes/operations'
import { NoteWithMenu } from '../notes/NoteWithMenu'
import { listPending } from '../sync/pending'
import { pullChanges } from '../sync/pull'
import { pushPending } from '../sync/push'
import { listNoteVersions, restoreVersion, VERSION_INTERVAL_MS, VERSIONS_KEPT } from './operations'

const device = { id: 'device-1', name: 'PC' }
const written = (text: string) => serializeContent(plainTextToDocument(text))

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('the history of a note', () => {
  it('keeps how the note was, not at every change but after a while', async () => {
    const note = await addNote({ title: 'T', content: written('first') })
    const start = Date.now()
    await editNote(note.id, { content: written('second') }, start)
    await editNote(note.id, { content: written('third') }, start + 1000)
    expect((await listNoteVersions(note.id)).map((v) => contentToPlainText(v.content))).toEqual([
      'first',
    ])

    await editNote(note.id, { content: written('fourth') }, start + VERSION_INTERVAL_MS)
    expect((await listNoteVersions(note.id)).map((v) => contentToPlainText(v.content))).toEqual([
      'third',
      'first',
    ])
  })

  it('keeps nothing of an empty note, and only the newest versions', async () => {
    const note = await addNote()
    for (let step = 0; step < VERSIONS_KEPT + 5; step += 1) {
      await editNote(note.id, { content: written(`v${step}`) }, step * VERSION_INTERVAL_MS)
    }
    const versions = await listNoteVersions(note.id)
    expect(versions).toHaveLength(VERSIONS_KEPT)
    expect(versions.some((v) => contentToPlainText(v.content) === '')).toBe(false)
  })

  it('goes back to a version without losing what there was', async () => {
    const note = await addNote({ title: 'Old', content: written('old') })
    await editNote(note.id, { title: 'New', content: written('new') })
    const [version] = await listNoteVersions(note.id)

    await restoreVersion(version.id)

    expect(await db.notes.get(note.id)).toMatchObject({ title: 'Old', content: written('old') })
    expect((await listNoteVersions(note.id)).map((v) => v.title)).toContain('New')
  })

  it('goes with the note when it is deleted for good', async () => {
    const note = await addNote({ title: 'Gone' })
    await editNote(note.id, { title: 'Gone soon' })
    await deleteNote(note.id)
    await purgeNote(note.id)
    expect(await db.noteVersions.count()).toBe(0)
  })

  it('reaches another device', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Before' })
    await editNote(note.id, { title: 'After' })
    await pushPending(server.remote, device)
    expect(await listPending()).toEqual([])

    await Promise.all(db.tables.map((table) => table.clear()))
    await pullChanges(server.remote)

    expect((await listNoteVersions(note.id)).map((v) => v.title)).toEqual(['Before'])
  })

  it('waits without stopping the rest when the server has no table for it', async () => {
    const server = createFakeRemote()
    server.state.withoutNoteVersions = true
    const note = await addNote({ title: 'Before' })
    await editNote(note.id, { title: 'After' })

    expect((await pushPending(server.remote, device)).stopped).toBeNull()
    expect(server.notes.get(note.id)?.title).toBe('After')
    expect((await listPending()).map((change) => change.kind)).toEqual(['noteVersion'])
    expect((await pullChanges(server.remote)).stopped).toBeNull()
  })

  it('is read and restored from the menu of the open note, and the editor shows it', async () => {
    const note = await addNote({ title: 'Old title', content: written('old text') })
    await editNote(note.id, { title: 'New title', content: written('new text') })
    function Open() {
      const current = useLiveQuery(() => db.notes.get(note.id))
      return current ? (
        <NoteWithMenu
          note={current}
          labels={en}
          onChange={(changes) => void editNote(note.id, changes)}
          onDelete={() => {}}
          onLinkSubject={() => {}}
          tags={[]}
          recentColors={[]}
          onAddTag={async () => ({ ok: false, error: 'empty' }) as never}
          onRemoveTag={() => {}}
          onChooseTagColor={() => {}}
        />
      ) : null
    }
    const user = userEvent.setup()
    render(<Open />)

    await user.click(await screen.findByRole('button', { name: en.noteOptions }))
    await user.click(screen.getByRole('menuitem', { name: en.history.menu }))
    await user.click(await screen.findByRole('button', { name: /old text/ }))
    await user.click(screen.getByRole('button', { name: en.history.restore }))

    await waitFor(() => expect(screen.getByDisplayValue('Old title')).toBeInTheDocument())
    await waitFor(() => expect(screen.getByText('old text')).toBeInTheDocument())
    expect(screen.queryByText('new text')).not.toBeInTheDocument()
  })
})
