import 'fake-indexeddb/auto'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import { addFolder, addSubfolder } from '../folders/operations'
import { createFolderLockStore } from '../lock/folderLockStore'
import { FolderLockProvider } from '../lock/FolderLockProvider'
import type { LockStorage } from '../lock/lockStorage'
import { db } from './db'
import { NotesScreen } from './NotesScreen'
import { addNote } from './operations'

function memoryStorage(): LockStorage {
  const data = new Map<string, string>()
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

beforeEach(async () => {
  await db.notes.clear()
  await db.table('folders').clear()
})

// Work > Classes > Physics, with a note in each.
async function setup() {
  const work = await addFolder({ name: 'Work' })
  const classes = (await addSubfolder(work.id, { name: 'Classes' }))!
  const physics = (await addSubfolder(classes.id, { name: 'Physics' }))!
  await addNote({ title: 'Plan', folderId: work.id })
  await addNote({ title: 'Syllabus', folderId: classes.id })
  await addNote({ title: 'Waves', folderId: physics.id })
  await addNote({ title: 'Loose' })
  return { work, classes, physics }
}

function renderApp(store = createFolderLockStore(memoryStorage(), { iterations: 1000 })) {
  render(
    <FolderLockProvider store={store}>
      <NotesScreen labels={en} />
    </FolderLockProvider>,
  )
}

const findPath = () => screen.findByRole('navigation', { name: 'Folder path' })
const path = () => screen.getByRole('navigation', { name: 'Folder path' })

describe('NotesScreen with folders inside folders', () => {
  it('shows only the folders of the top level in the rail', async () => {
    await setup()
    renderApp()
    const rail = await screen.findByRole('navigation', { name: 'Folders' })
    expect(await within(rail).findByRole('button', { name: 'Work' })).toBeInTheDocument()
    expect(within(rail).queryByRole('button', { name: 'Classes' })).not.toBeInTheDocument()
  })

  it('shows the folders inside as rows and only the notes of the open folder', async () => {
    await setup()
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: 'Work' }))
    const rows = await screen.findByRole('list', { name: 'Folders inside' })
    expect(within(rows).getByRole('button', { name: 'Classes' })).toBeInTheDocument()
    expect(within(rows).queryByRole('button', { name: 'Physics' })).not.toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Plan/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Syllabus/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Waves/ })).not.toBeInTheDocument()
  })

  it('opens a folder inside, shows the path and keeps the top-level one marked in the rail', async () => {
    await setup()
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: 'Work' }))
    await userEvent.click(
      within(await screen.findByRole('list', { name: 'Folders inside' })).getByRole('button', {
        name: 'Classes',
      }),
    )
    expect(await screen.findByRole('button', { name: /Syllabus/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Plan/ })).not.toBeInTheDocument()
    expect(within(path()).getByRole('button', { name: 'Work' })).toBeInTheDocument()
    expect(within(path()).getByText('Classes')).toHaveAttribute('aria-current', 'page')
    const rail = screen.getByRole('navigation', { name: 'Folders' })
    expect(within(rail).getByRole('button', { name: 'Work' })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('goes back up from the path', async () => {
    const { physics } = await setup()
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: 'Work' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Classes' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Physics' }))
    expect(await screen.findByRole('button', { name: /Waves/ })).toBeInTheDocument()
    expect(physics.name).toBe('Physics')
    await userEvent.click(within(path()).getByRole('button', { name: 'Classes' }))
    expect(await screen.findByRole('button', { name: /Syllabus/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Waves/ })).not.toBeInTheDocument()
  })

  it('creates a folder inside the open one with the + of the path, and opens it', async () => {
    const { work } = await setup()
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: 'Work' }))
    await userEvent.click(await screen.findByRole('button', { name: 'New subfolder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Create subfolder' })
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Ideas')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }))
    await waitFor(async () => {
      const made = (await db.table('folders').toArray()).find((folder) => folder.name === 'Ideas')
      expect(made?.parentId).toBe(work.id)
    })
    expect(await within(await findPath()).findByText('Ideas')).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('creates a folder inside one from the menu of the rail', async () => {
    const { work } = await setup()
    renderApp()
    const tile = await screen.findByRole('button', { name: 'Work' })
    fireEvent.contextMenu(tile)
    const menu = await screen.findByRole('menu', { name: 'Folder options' })
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'New subfolder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Create subfolder' })
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Archive{Enter}')
    await waitFor(async () => {
      const made = (await db.table('folders').toArray()).find((f) => f.name === 'Archive')
      expect(made?.parentId).toBe(work.id)
    })
  })

  it('renames a folder inside from the "more" button of its row', async () => {
    await setup()
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: 'Work' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Folder options: Classes' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rename folder' })
    const field = within(dialog).getByLabelText('Name')
    await userEvent.clear(field)
    await userEvent.type(field, 'Courses{Enter}')
    expect(await screen.findByRole('button', { name: 'Courses' })).toBeInTheDocument()
  })

  it('stays in the folder above when the open folder is deleted', async () => {
    await setup()
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: 'Work' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Classes' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Folder options' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete folder' }))
    const first = await screen.findByRole('dialog', { name: 'Delete this folder?' })
    await userEvent.click(within(first).getByRole('button', { name: 'Delete' }))
    const second = await screen.findByRole('dialog', { name: 'Delete what is inside too?' })
    await userEvent.click(within(second).getByRole('button', { name: 'Keep the content' }))
    expect(await screen.findByRole('button', { name: /Plan/ })).toBeInTheDocument()
    expect(within(path()).getByText('Work')).toHaveAttribute('aria-current', 'page')
  })

  it('lists the folders to move a note to with their path', async () => {
    await setup()
    renderApp()
    await userEvent.click((await screen.findAllByRole('button', { name: /More note options/ }))[0])
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to folder' }))
    expect(await screen.findByRole('menuitemradio', { name: 'Work / Classes' })).toBeInTheDocument()
    expect(
      screen.getByRole('menuitemradio', { name: 'Work / Classes / Physics' }),
    ).toBeInTheDocument()
  })

  it('moves a folder inside another one from its menu', async () => {
    const { work, classes, physics } = await setup()
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: 'Work' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Classes' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Folder options: Physics' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to…' }))
    expect(screen.queryByRole('menuitemradio', { name: 'Work / Classes / Physics' })).toBeNull()
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Work' }))
    await waitFor(async () =>
      expect((await db.table('folders').get(physics.id)).parentId).toBe(work.id),
    )
    expect(classes.id).not.toBe(work.id)
    // It left Classes, so the row is no longer in it.
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Physics' })).toBeNull())
  })

  it('takes a folder to the top level from its menu', async () => {
    const { classes } = await setup()
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: 'Work' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Folder options: Classes' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to…' }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Top level' }))
    await waitFor(async () =>
      expect((await db.table('folders').get(classes.id)).parentId).toBeNull(),
    )
    const rail = screen.getByRole('navigation', { name: 'Folders' })
    expect(await within(rail).findByRole('button', { name: 'Classes' })).toBeInTheDocument()
  })

  it('does not offer a folder, or the ones inside it, as a place to move it to', async () => {
    await setup()
    renderApp()
    fireEvent.contextMenu(await screen.findByRole('button', { name: 'Work' }))
    const menu = await screen.findByRole('menu', { name: 'Folder options' })
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Move to…' }))
    expect(await screen.findByRole('menuitemradio', { name: 'Top level' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitemradio', { name: /^Work/ })).toBeNull()
  })

  it('asks for the PIN of a locked folder inside, and does not show what is in it', async () => {
    const work = await addFolder({ name: 'Work' })
    const secret = (await addSubfolder(work.id, { name: 'Secret' }))!
    await addNote({ title: 'Diary', folderId: secret.id })
    const storage = memoryStorage()
    await createFolderLockStore(storage, { iterations: 1000 }).setPin(secret.id, '4821')
    renderApp(createFolderLockStore(storage, { iterations: 1000 }))
    await userEvent.click(await screen.findByRole('button', { name: 'Work' }))
    const row = await screen.findByRole('button', { name: 'Secret (Locked)' })
    expect(screen.queryByRole('button', { name: /Diary/ })).not.toBeInTheDocument()
    await userEvent.click(row)
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('PIN'), '4821{Enter}')
    expect(await screen.findByRole('button', { name: /Diary/ })).toBeInTheDocument()
  })
})
