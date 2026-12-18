import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { colorPickerLabels } from '../../test/colorPickerLabels'
import { tagLabels } from '../../test/tagLabels'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { getNote } from '../notes/storage'
import { NoteTags } from './NoteTags'
import { addTagNamedToNote, changeTagColor, removeTagFromNote } from './operations'
import { getTag } from './storage'
import { useTags } from './useTags'
import { useLiveQuery } from 'dexie-react-hooks'

beforeEach(async () => {
  await db.notes.clear()
  await db.tags.clear()
  await db.pending.clear()
})

function Harness({
  noteId,
  onColor,
}: {
  noteId: string
  onColor?: (id: string, hex: string) => void
}) {
  const tags = useTags()
  const note = useLiveQuery(() => getNote(noteId), [noteId])
  const [recent] = useState<string[]>([])
  if (!note) return null
  return (
    <NoteTags
      tagIds={note.tagIds}
      tags={tags ?? []}
      labels={tagLabels}
      pickerLabels={colorPickerLabels}
      recentColors={recent}
      onAdd={(name) => addTagNamedToNote(noteId, name)}
      onRemove={(id) => void removeTagFromNote(noteId, id)}
      onChooseColor={(id, hex) => {
        void changeTagColor(id, hex)
        onColor?.(id, hex)
      }}
    />
  )
}

async function setup() {
  const note = await addNote({ title: 'A' })
  const user = userEvent.setup()
  render(<Harness noteId={note.id} />)
  await screen.findByRole('button', { name: 'Add tag' })
  return { note, user }
}

describe('NoteTags', () => {
  it('shows only the add button when the note has no tags', async () => {
    await setup()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('adds a new tag by typing its name and pressing Enter', async () => {
    const { note, user } = await setup()
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    const field = screen.getByRole('combobox', { name: 'Tag name' })
    await waitFor(() => expect(field).toHaveFocus())
    await user.type(field, '#Big trip{Enter}')
    await waitFor(() => expect(screen.getByText('Big trip')).toBeInTheDocument(), {
      timeout: 5000,
    })
    await waitFor(async () => expect((await getNote(note.id))?.tagIds).toHaveLength(1))
    await waitFor(() => expect(field).toHaveValue(''))
  })

  it('offers to create what is typed, and the tags that already exist as suggestions', async () => {
    const { note, user } = await setup()
    const other = await addNote({ title: 'B' })
    await addTagNamedToNote(other.id, 'Travel')
    await addTagNamedToNote(other.id, 'Work')
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    await user.type(screen.getByRole('combobox'), 'tra')
    const options = await screen.findAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Travel', 'Create "tra"'])
    await user.click(options[0]!)
    expect(await screen.findByRole('button', { name: 'Remove the tag Travel' })).toBeInTheDocument()
    expect((await getNote(note.id))?.tagIds).toHaveLength(1)
  })

  it('does not offer to create a tag that exists, whatever the capital letters or accents', async () => {
    const { user } = await setup()
    const other = await addNote({ title: 'B' })
    await addTagNamedToNote(other.id, 'Café')
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    await user.type(screen.getByRole('combobox'), 'cafe')
    const options = await screen.findAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Café'])
  })

  it('does not suggest the tags the note already has', async () => {
    const { note, user } = await setup()
    await addTagNamedToNote(note.id, 'Travel')
    await screen.findByRole('button', { name: 'Remove the tag Travel' })
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    await user.type(screen.getByRole('combobox'), 'trav')
    const options = await screen.findAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Create "trav"'])
  })

  it('chooses a suggestion with the arrow keys', async () => {
    const { note, user } = await setup()
    const other = await addNote({ title: 'B' })
    await addTagNamedToNote(other.id, 'Alpha')
    await addTagNamedToNote(other.id, 'Beta')
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    const field = screen.getByRole('combobox')
    await user.click(field)
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(await screen.findByRole('button', { name: 'Remove the tag Beta' })).toBeInTheDocument()
    expect((await getNote(note.id))?.tagIds).toHaveLength(1)
  })

  it('adds the tags before a comma and keeps typing the next one', async () => {
    const { note, user } = await setup()
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    await user.type(screen.getByRole('combobox'), 'one,two,thr')
    await waitFor(async () => expect((await getNote(note.id))?.tagIds).toHaveLength(2))
    expect(screen.getByRole('combobox')).toHaveValue('thr')
    expect(await screen.findByText('one')).toBeInTheDocument()
    expect(await screen.findByText('two')).toBeInTheDocument()
  })

  it('takes a tag off the note with its button and keeps the tag', async () => {
    const { note, user } = await setup()
    await addTagNamedToNote(note.id, 'Travel')
    await user.click(await screen.findByRole('button', { name: 'Remove the tag Travel' }))
    await waitFor(async () => expect((await getNote(note.id))?.tagIds).toEqual([]))
    await waitFor(() => expect(screen.queryByText('Travel')).toBeNull())
    expect(await db.tags.count()).toBe(1)
  })

  it('closes the field with Escape, clearing the text first', async () => {
    const { user } = await setup()
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    await user.type(screen.getByRole('combobox'), 'abc')
    await user.keyboard('{Escape}')
    expect(screen.getByRole('combobox')).toHaveValue('')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getByRole('button', { name: 'Add tag' })).toBeInTheDocument()
  })

  it('closes the field with the cancel button without adding anything', async () => {
    const { note, user } = await setup()
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    await user.type(screen.getByRole('combobox'), 'abc')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('combobox')).toBeNull()
    expect((await getNote(note.id))?.tagIds).toEqual([])
  })

  it('adds with the Add button, which waits for a name', async () => {
    const { note, user } = await setup()
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
    await user.type(screen.getByRole('combobox'), 'idea')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await screen.findByText('idea')
    expect((await getNote(note.id))?.tagIds).toHaveLength(1)
  })

  it('says so when the note has too many tags', async () => {
    const { note, user } = await setup()
    for (let i = 0; i < 20; i += 1) await addTagNamedToNote(note.id, `tag ${i}`)
    await screen.findByRole('button', { name: 'Remove the tag tag 19' })
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    await user.type(screen.getByRole('combobox'), 'extra{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('A note can have up to 20 tags')
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true')
  })

  it('changes the color of a tag from its chip, any color', async () => {
    const { note, user } = await setup()
    const added = await addTagNamedToNote(note.id, 'Travel')
    await user.click(await screen.findByRole('button', { name: 'Change the color of Travel' }))
    const hex = await screen.findByRole('textbox', { name: colorPickerLabels.hex })
    await user.clear(hex)
    await user.type(hex, 'facc15{Enter}')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    const id = added.ok ? added.tag.id : ''
    await waitFor(async () => expect((await getTag(id))?.color).toBe('#facc15'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('onChooseColor', () => {
  it('is not called when the window is closed without choosing', async () => {
    const note = await addNote({ title: 'A' })
    await addTagNamedToNote(note.id, 'Travel')
    const onColor = vi.fn()
    const user = userEvent.setup()
    render(<Harness noteId={note.id} onColor={onColor} />)
    await user.click(await screen.findByRole('button', { name: 'Change the color of Travel' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onColor).not.toHaveBeenCalled()
  })
})
