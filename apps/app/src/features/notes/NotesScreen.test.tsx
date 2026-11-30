import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { addFolder } from '../folders/operations'
import { listFolders } from '../folders/storage'
import { db } from './db'
import { NotesScreen } from './NotesScreen'
import type { NotesScreenLabels } from './NotesScreen'
import { addNote } from './operations'
import { getNote, listNotesInFolder } from './storage'

const labels: NotesScreenLabels = {
  menu: 'Open menu',
  newNote: 'New note',
  untitled: 'Untitled',
  emptyList: 'No notes yet',
  emptyFolder: 'This folder is empty',
  noNoteSelected: 'Pick a note',
  title: 'Title',
  content: 'Content',
  deleteNote: 'Delete note',
  deleteTitle: 'Delete this note?',
  deleteMessage: 'The note will leave your list.',
  confirmDelete: 'Delete',
  cancel: 'Cancel',
  folders: 'Folders',
  allNotes: 'All notes',
  folderManager: {
    actions: {
      newFolder: 'New folder',
      newSubfolder: 'New subfolder',
      rename: 'Rename',
      remove: 'Delete folder',
    },
    nameField: 'Name',
    cancel: 'Cancel',
    emptyName: 'Write a name',
    notFound: 'Folder not found',
    createTitle: 'Create folder',
    createSubfolderTitle: 'Create subfolder',
    create: 'Create',
    renameTitle: 'Rename folder',
    save: 'Save',
    deleteTitle: 'Delete folder?',
    deleteConfirm: 'Delete',
    deleteMessage: (folder, contents) =>
      `${folder.name} has ${contents.notes} notes and ${contents.subfolders} folders.`,
  },
}

beforeEach(async () => {
  await db.notes.clear()
  await db.table('folders').clear()
})

describe('NotesScreen', () => {
  it('shows the empty messages when there are no notes', async () => {
    render(<NotesScreen labels={labels} />)
    expect(await screen.findByText('No notes yet')).toBeInTheDocument()
    expect(screen.getByText('Pick a note')).toBeInTheDocument()
  })

  it('creates a note and opens it in the editor', async () => {
    const user = userEvent.setup()
    render(<NotesScreen labels={labels} />)
    await user.click(screen.getByRole('button', { name: 'New note' }))
    expect(await screen.findByLabelText('Title')).toHaveValue('')
    expect(await screen.findByRole('button', { name: /Untitled/ })).toBeInTheDocument()
  })

  it('opens an existing note when it is clicked in the list', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas', content: 'Buy milk' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    expect(await screen.findByLabelText('Title')).toHaveValue('Ideas')
    expect(screen.getByLabelText('Content')).toHaveValue('Buy milk')
  })

  it('saves the edits and shows them in the list', async () => {
    const user = userEvent.setup()
    const note = await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await user.type(await screen.findByLabelText('Title'), '!')
    await waitFor(async () => expect((await getNote(note.id))?.title).toBe('Ideas!'))
    expect(await screen.findByRole('button', { name: /Ideas!/ })).toBeInTheDocument()
  })

  it('deletes a note after the user confirms', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await user.click(await screen.findByRole('button', { name: 'Delete note' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete this note?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('No notes yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Ideas/ })).not.toBeInTheDocument()
  })

  it('keeps the note when the user cancels the deletion', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await user.click(await screen.findByRole('button', { name: 'Delete note' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete this note?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: /Ideas/ })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Ideas')
  })

  it('closes the mobile menu when a note is chosen', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    const menuButton = screen.getByRole('button', { name: 'Open menu' })
    await user.click(menuButton)
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows "All notes" and the folders in the sidebar', async () => {
    await addFolder({ name: 'Projects' })
    render(<NotesScreen labels={labels} />)
    expect(await screen.findByRole('button', { name: 'Projects' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All notes' })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('shows only the notes of the selected folder', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    await addNote({ title: 'Plan', folderId: folder.id })
    await addNote({ title: 'Loose' })
    render(<NotesScreen labels={labels} />)
    const projects = await screen.findByRole('button', { name: 'Projects' })
    expect(await screen.findByRole('button', { name: /Plan/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Loose/ })).toBeInTheDocument()

    await user.click(projects)
    expect(screen.getByRole('button', { name: /Plan/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Loose/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'All notes' }))
    expect(screen.getByRole('button', { name: /Loose/ })).toBeInTheDocument()
  })

  it('creates new notes inside the selected folder', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'Projects' }))
    await user.click(screen.getByRole('button', { name: 'New note' }))
    await screen.findByLabelText('Title')
    expect(await listNotesInFolder(folder.id)).toHaveLength(1)
  })

  it('shows a message when the selected folder has no notes', async () => {
    const user = userEvent.setup()
    await addFolder({ name: 'Projects' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'Projects' }))
    expect(await screen.findByText('This folder is empty')).toBeInTheDocument()
  })

  it('creates a folder from the sidebar and selects it', async () => {
    const user = userEvent.setup()
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'New folder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Create folder' })
    await user.type(within(dialog).getByLabelText('Name'), 'Work')
    await user.click(within(dialog).getByRole('button', { name: 'Create' }))
    expect(await screen.findByRole('button', { name: 'Work' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(screen.getByText('This folder is empty')).toBeInTheDocument()
  })

  it('creates a subfolder inside the selected folder', async () => {
    const user = userEvent.setup()
    const parent = await addFolder({ name: 'Projects' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'Projects' }))
    await user.click(screen.getByRole('button', { name: 'New subfolder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Create subfolder' })
    await user.type(within(dialog).getByLabelText('Name'), 'Plans')
    await user.click(within(dialog).getByRole('button', { name: 'Create' }))
    expect(await screen.findByRole('button', { name: 'Plans' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    const folders = await listFolders()
    expect(folders.find((folder) => folder.name === 'Plans')?.parentId).toBe(parent.id)
  })

  it('renames the selected folder', async () => {
    const user = userEvent.setup()
    await addFolder({ name: 'Projects' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'Projects' }))
    await user.click(screen.getByRole('button', { name: 'Rename' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rename folder' })
    const input = within(dialog).getByLabelText('Name')
    expect(input).toHaveValue('Projects')
    await user.clear(input)
    await user.type(input, 'Work')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('button', { name: 'Work' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(screen.queryByRole('button', { name: 'Projects' })).not.toBeInTheDocument()
  })

  it('deletes the selected folder, keeps its notes and goes back to all notes', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    const note = await addNote({ title: 'Plan', folderId: folder.id })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'Projects' }))
    await user.click(screen.getByRole('button', { name: 'Delete folder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete folder?' })
    expect(
      await within(dialog).findByText('Projects has 1 notes and 0 folders.'),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Projects' })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('button', { name: 'All notes' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(await screen.findByRole('button', { name: /Plan/ })).toBeInTheDocument()
    expect((await getNote(note.id))?.folderId).toBeNull()
  })
})
