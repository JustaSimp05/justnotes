import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import { addFolder, addSubfolder } from '../folders/operations'
import { addImage } from '../images/operations'
import { pinNote } from '../pins/operations'
import { db } from './db'
import { NotesScreen } from './NotesScreen'
import { addNote } from './operations'

beforeEach(async () => {
  await db.notes.clear()
  await db.table('folders').clear()
  await db.images.clear()
  await db.table('pins').clear()
})

const DAY = 24 * 60 * 60 * 1000

async function openFilters() {
  await userEvent.click(await screen.findByRole('button', { name: /^Filters/ }))
  return screen.findByRole('group', { name: 'Search filters' })
}

const shown = (title: string) => screen.queryByRole('button', { name: new RegExp(title) })

describe('NotesScreen search filters', () => {
  it('keeps the filters hidden until the button is pressed', async () => {
    await addNote({ title: 'Plan' })
    render(<NotesScreen labels={en} />)
    expect(await screen.findByRole('button', { name: 'Filters' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.queryByRole('group', { name: 'Search filters' })).not.toBeInTheDocument()
    await openFilters()
  })

  it('shows only the notes with pictures', async () => {
    const withPicture = await addNote({ title: 'Trip' })
    await addNote({ title: 'Plan' })
    await addImage({
      noteId: withPicture.id,
      blob: new Blob(['x'], { type: 'image/png' }),
      width: 1,
      height: 1,
    })
    render(<NotesScreen labels={en} />)
    await screen.findByRole('button', { name: /Plan/ })
    const panel = await openFilters()
    await userEvent.click(within(panel).getByRole('checkbox', { name: 'Only notes with pictures' }))
    await waitFor(() => expect(shown('Plan')).not.toBeInTheDocument())
    expect(shown('Trip')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filters (1)' })).toBeInTheDocument()
  })

  it('shows only the pinned notes', async () => {
    const folder = await addFolder({ name: 'Work' })
    const pinned = await addNote({ title: 'Important', folderId: folder.id })
    await addNote({ title: 'Plan', folderId: folder.id })
    await pinNote(pinned.id)
    render(<NotesScreen labels={en} />)
    await screen.findByRole('button', { name: /Plan/ })
    const panel = await openFilters()
    await userEvent.click(within(panel).getByRole('checkbox', { name: 'Only pinned notes' }))
    await waitFor(() => expect(shown('Plan')).not.toBeInTheDocument())
    expect(shown('Important')).toBeInTheDocument()
  })

  it('filters by the date of the last edit, and by the date of creation', async () => {
    const now = Date.now()
    const old = await addNote({ title: 'Old one' })
    await addNote({ title: 'Fresh one' })
    await db.notes.update(old.id, { updatedAt: now - 40 * DAY, createdAt: now - 50 * DAY })
    render(<NotesScreen labels={en} />)
    await screen.findByRole('button', { name: /Old one/ })
    const panel = await openFilters()
    await userEvent.selectOptions(within(panel).getByLabelText('Period'), 'Last 30 days')
    await waitFor(() => expect(shown('Old one')).not.toBeInTheDocument())
    expect(shown('Fresh one')).toBeInTheDocument()
    await userEvent.selectOptions(within(panel).getByLabelText('Date to look at'), 'Created')
    // Created 50 days ago, so still out; the fresh one was created today.
    expect(shown('Old one')).not.toBeInTheDocument()
    await userEvent.selectOptions(within(panel).getByLabelText('Period'), 'Any time')
    expect(await screen.findByRole('button', { name: /Old one/ })).toBeInTheDocument()
  })

  it('filters by a range of dates the user chooses', async () => {
    const jan = await addNote({ title: 'January note' })
    await addNote({ title: 'Today note' })
    await db.notes.update(jan.id, { updatedAt: new Date(2026, 0, 10, 12).getTime() })
    render(<NotesScreen labels={en} />)
    await screen.findByRole('button', { name: /January note/ })
    const panel = await openFilters()
    await userEvent.selectOptions(within(panel).getByLabelText('Period'), 'Choose dates')
    await userEvent.type(within(panel).getByLabelText('From'), '2026-01-10')
    await userEvent.type(within(panel).getByLabelText('To'), '2026-01-10')
    await waitFor(() => expect(shown('Today note')).not.toBeInTheDocument())
    expect(shown('January note')).toBeInTheDocument()
  })

  it('looks only in the open folder, and the folders inside it, when asked', async () => {
    const work = await addFolder({ name: 'Work' })
    const classes = (await addSubfolder(work.id, { name: 'Classes' }))!
    await addNote({ title: 'Report one', folderId: work.id })
    await addNote({ title: 'Report two', folderId: classes.id })
    await addNote({ title: 'Report home' })
    render(<NotesScreen labels={en} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Work' }))
    const panel = await openFilters()
    await userEvent.type(screen.getByRole('searchbox'), 'report')
    await waitFor(() => expect(shown('Report home')).toBeInTheDocument())
    await userEvent.click(within(panel).getByRole('checkbox', { name: 'Only in this folder' }))
    await waitFor(() => expect(shown('Report home')).not.toBeInTheDocument())
    expect(shown('Report one')).toBeInTheDocument()
    expect(shown('Report two')).toBeInTheDocument()
  })

  it('cannot ask for the open folder when none is open', async () => {
    await addNote({ title: 'Plan' })
    render(<NotesScreen labels={en} />)
    const panel = await openFilters()
    expect(within(panel).getByRole('checkbox', { name: 'Only in this folder' })).toBeDisabled()
    expect(within(panel).getByText('Open a folder to use this filter.')).toBeInTheDocument()
  })

  it('looks only in the titles when asked', async () => {
    await addNote({ title: 'Groceries', content: 'buy milk' })
    await addNote({ title: 'Milk run' })
    render(<NotesScreen labels={en} />)
    await screen.findByRole('button', { name: /Groceries/ })
    const panel = await openFilters()
    await userEvent.type(screen.getByRole('searchbox'), 'milk')
    await waitFor(() => expect(shown('Groceries')).toBeInTheDocument())
    await userEvent.click(within(panel).getByRole('checkbox', { name: 'Only in titles' }))
    await waitFor(() => expect(shown('Groceries')).not.toBeInTheDocument())
    expect(shown('Milk run')).toBeInTheDocument()
  })

  it('clears every filter with one button', async () => {
    await addNote({ title: 'Plan' })
    render(<NotesScreen labels={en} />)
    await screen.findByRole('button', { name: /Plan/ })
    const panel = await openFilters()
    await userEvent.click(within(panel).getByRole('checkbox', { name: 'Only pinned notes' }))
    await waitFor(() => expect(shown('Plan')).not.toBeInTheDocument())
    await userEvent.click(within(panel).getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByRole('button', { name: /Plan/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filters' })).toBeInTheDocument()
  })

  it('says when no note passes the filters', async () => {
    await addNote({ title: 'Plan' })
    render(<NotesScreen labels={en} />)
    await screen.findByRole('button', { name: /Plan/ })
    const panel = await openFilters()
    await userEvent.click(within(panel).getByRole('checkbox', { name: 'Only pinned notes' }))
    expect(await screen.findByText('No notes found')).toBeInTheDocument()
  })
})
