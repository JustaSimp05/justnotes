import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import { db } from './db'
import { NotesScreen } from './NotesScreen'
import { addNote, deleteNote } from './operations'

beforeEach(async () => {
  await db.notes.clear()
  await db.table('folders').clear()
})

const list = () => within(screen.getByRole('complementary'))
const tabTitles = () => screen.queryAllByRole('tab').map((tab) => tab.textContent)

describe('NotesScreen tabs', () => {
  it('has no bar of tabs until a note is opened', async () => {
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={en} />)
    await list().findByRole('button', { name: /Ideas/ })
    expect(screen.queryByRole('tablist')).toBeNull()
  })

  it('opens each note as a tab, and does not repeat a tab that is open', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Alpha' })
    await addNote({ title: 'Beta' })
    render(<NotesScreen labels={en} />)
    await user.click(await list().findByRole('button', { name: /Alpha/ }))
    await user.click(await list().findByRole('button', { name: /Beta/ }))
    await user.click(await list().findByRole('button', { name: /Alpha/ }))
    expect(tabTitles()).toEqual(['Alpha', 'Beta'])
    expect(screen.getByRole('tab', { name: 'Alpha' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Title')).toHaveValue('Alpha')
  })

  it('shows a note when its tab is clicked', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Alpha' })
    await addNote({ title: 'Beta' })
    render(<NotesScreen labels={en} />)
    await user.click(await list().findByRole('button', { name: /Alpha/ }))
    await user.click(await list().findByRole('button', { name: /Beta/ }))
    expect(screen.getByLabelText('Title')).toHaveValue('Beta')
    await user.click(screen.getByRole('tab', { name: 'Alpha' }))
    expect(await screen.findByDisplayValue('Alpha')).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Alpha')
  })

  it('closes a tab with its X and shows the next one, and the last one leaves the editor empty', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Alpha' })
    await addNote({ title: 'Beta' })
    render(<NotesScreen labels={en} />)
    await user.click(await list().findByRole('button', { name: /Alpha/ }))
    await user.click(await list().findByRole('button', { name: /Beta/ }))
    await user.click(screen.getByRole('tab', { name: 'Alpha' }))
    await user.click(screen.getByRole('button', { name: 'Close tab “Alpha”' }))
    expect(tabTitles()).toEqual(['Beta'])
    expect(screen.getByLabelText('Title')).toHaveValue('Beta')
    await user.click(screen.getByRole('button', { name: 'Close tab “Beta”' }))
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByLabelText('Title')).toBeNull()
    // The notes are not touched by closing their tabs.
    expect(await db.notes.count()).toBe(2)
  })

  it('opens a new note in its own tab', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Alpha' })
    render(<NotesScreen labels={en} />)
    await user.click(await list().findByRole('button', { name: /Alpha/ }))
    await user.click(screen.getByRole('button', { name: 'New note' }))
    await waitFor(() => expect(tabTitles()).toEqual(['Alpha', 'Untitled']))
    expect(screen.getByRole('tab', { name: 'Untitled' })).toHaveAttribute('aria-selected', 'true')
  })

  it('follows the title of the note while it is written', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={en} />)
    await user.click(await list().findByRole('button', { name: /Ideas/ }))
    await user.type(await screen.findByLabelText('Title'), '!')
    await waitFor(() => expect(tabTitles()).toEqual(['Ideas!']))
  })

  it('closes the tab of a note that is deleted, and does not bring it back', async () => {
    const user = userEvent.setup()
    const gone = await addNote({ title: 'Gone' })
    await addNote({ title: 'Stays' })
    render(<NotesScreen labels={en} />)
    await user.click(await list().findByRole('button', { name: /Gone/ }))
    await user.click(await list().findByRole('button', { name: /Stays/ }))
    await deleteNote(gone.id)
    await waitFor(() => expect(tabTitles()).toEqual(['Stays']))
    expect(screen.getByLabelText('Title')).toHaveValue('Stays')
  })
})
