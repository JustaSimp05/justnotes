import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { exportBackup, importBackup } from '../backup/operations'
import { db } from '../notes/db'
import { addNote, editNote } from '../notes/operations'
import { pullChanges } from '../sync/pull'
import { pushPending } from '../sync/push'
import { toNoteRow } from '../sync/rows'
import { contentToPlainText, parseContent, serializeContent } from './content'

const device = { id: 'device-1', name: 'Windows' }
const other = { id: 'device-2', name: 'Android' }

// A table with everything that can be set on one: lines, merged cells, colors, alignment, widths.
const TABLE_CONTENT = JSON.stringify({
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Horario ñandú 日本' }] },
    {
      type: 'table',
      attrs: { borderStyle: 'outer', borderWidth: 3, borderColor: '#336699' },
      content: [
        {
          type: 'tableRow',
          content: [
            {
              type: 'tableHeader',
              attrs: {
                colspan: 2,
                rowspan: 1,
                colwidth: [120, 200],
                backgroundColor: '#ff0000',
                align: 'center',
                verticalAlign: 'middle',
              },
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Título' }] }],
            },
          ],
        },
        {
          type: 'tableRow',
          content: [
            {
              type: 'tableCell',
              attrs: {
                colspan: 1,
                rowspan: 1,
                colwidth: [120],
                backgroundColor: null,
                align: 'right',
                verticalAlign: null,
              },
              content: [
                { type: 'paragraph', content: [{ type: 'inlineMath', attrs: { latex: 'x^2' } }] },
              ],
            },
            {
              type: 'tableCell',
              attrs: { colspan: 1, rowspan: 1, colwidth: [200] },
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'dos' }] }],
            },
          ],
        },
      ],
    },
  ],
})

beforeEach(async () => {
  await Promise.all([
    db.notes.clear(),
    db.folders.clear(),
    db.tags.clear(),
    db.images.clear(),
    db.pins.clear(),
    db.pending.clear(),
    db.serverRevisions.clear(),
    db.purges.clear(),
    db.syncState.clear(),
  ])
})

describe('a note with a table', () => {
  it('comes back from a backup exactly the same, with every setting of its table', async () => {
    const note = await addNote({ title: 'Con tabla', content: TABLE_CONTENT })
    const before = await db.notes.get(note.id)
    const { bytes } = await exportBackup(new Set(), { now: 5000 })

    await db.notes.clear()
    await importBackup(bytes, { now: 6000 })

    expect(await db.notes.get(note.id)).toEqual(before)
    expect((await db.notes.get(note.id))?.content).toBe(TABLE_CONTENT)
  })

  it('goes to the server as it is and comes to another device as it is', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Con tabla', content: TABLE_CONTENT })
    const summary = await pushPending(server.remote, device)
    expect(summary).toEqual({ saved: 1, conflicts: 0, stopped: null })
    expect(server.notes.get(note.id)?.content).toBe(TABLE_CONTENT)

    // Another device: nothing here, then it pulls.
    await db.notes.clear()
    await db.pending.clear()
    await db.serverRevisions.clear()
    await db.syncState.clear()
    const pulled = await pullChanges(server.remote)
    expect(pulled.conflicts).toBe(0)
    expect((await db.notes.get(note.id))?.content).toBe(TABLE_CONTENT)
  })

  it('takes an edit of the table from another device without a conflict', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Con tabla', content: TABLE_CONTENT })
    await pushPending(server.remote, device)
    const edited = TABLE_CONTENT.replace('dos', 'tres')
    const before = await db.notes.get(note.id)
    server.writeNote(
      toNoteRow({ ...before!, content: edited, updatedAt: (before?.updatedAt ?? 0) + 1000 }, other),
    )

    const pulled = await pullChanges(server.remote)

    expect(pulled).toMatchObject({ applied: 1, conflicts: 0 })
    expect((await db.notes.get(note.id))?.content).toBe(edited)
  })

  it('can be edited like any note', async () => {
    const note = await addNote({ title: 'Con tabla', content: TABLE_CONTENT })
    await editNote(note.id, { title: 'Nuevo título' })
    expect((await db.notes.get(note.id))?.content).toBe(TABLE_CONTENT)
  })

  it('shows the words of its cells in the search and the previews', () => {
    expect(contentToPlainText(TABLE_CONTENT)).toBe('Horario ñandú 日本\nTítulo\n$x^2$ dos')
  })

  it('is read and written without changes by the editor format', () => {
    expect(serializeContent(parseContent(TABLE_CONTENT))).toBe(TABLE_CONTENT)
  })
})

describe('a note without a table', () => {
  it('is stored exactly as before', async () => {
    const content = JSON.stringify({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Título' }] },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Texto', marks: [{ type: 'bold' }] }],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'uno' }] }],
            },
          ],
        },
      ],
    })
    expect(serializeContent(parseContent(content))).toBe(content)
    const note = await addNote({ title: 'Vieja', content })
    expect((await db.notes.get(note.id))?.content).toBe(content)
  })

  it('reads a note of plain text from before the rich editor', () => {
    expect(contentToPlainText('first\nsecond')).toBe('first\nsecond')
  })
})
