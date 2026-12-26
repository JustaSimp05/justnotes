import 'fake-indexeddb/auto'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import { conflictLabels } from '../../test/conflictLabels'
import { folderLockLabels } from '../../test/folderLockLabels'
import { lockLabels } from '../../test/lockLabels'
import { profileLabels } from '../../test/profileLabels'
import { settingsLabels } from '../../test/settingsLabels'
import { colorPickerLabels } from '../../test/colorPickerLabels'
import { searchLabels } from '../../test/searchLabels'
import { tagFilterLabels } from '../../test/tagFilterLabels'
import { tagLabels } from '../../test/tagLabels'
import { tagManagerLabels } from '../../test/tagManagerLabels'
import { trashLabels } from '../../test/trashLabels'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { addFolder } from '../folders/operations'
import { getFolder } from '../folders/storage'
import { NOTE_DRAG_TYPE } from '../folders/noteDrag'
import { createFolderLockStore } from '../lock/folderLockStore'
import { FolderLockProvider } from '../lock/FolderLockProvider'
import type { LockStorage } from '../lock/lockStorage'
import { db } from './db'
import { NotesScreen } from './NotesScreen'
import type { NotesScreenLabels } from './NotesScreen'
import { subjectLinkLabels } from '../../test/subjectLinkLabels'
import { addNote, deleteNote } from './operations'
import { getNote } from './storage'

const labels: NotesScreenLabels = {
  menu: 'Menu',
  newNote: 'New note',
  share: 'Share',
  shareFailed: (count) => `Files that could not be received: ${count}`,
  history: {
    menu: 'History',
    none: 'This note has no earlier versions yet',
    hint: 'The current version is kept first, so you can go back to it',
    restore: 'Restore this version',
    back: 'Back',
    close: 'Close',
  },
  attachments: {
    add: 'Attach file',
    save: 'Save',
    remove: 'Remove',
    confirmRemove: (name) => `Remove “${name}” from this note?`,
    cancel: 'Cancel',
    tooBig: 'The file is over 10 MB',
    failed: 'It could not be done',
  },
  importFiles: 'Import files',
  importFailed: (files) => `Could not import: ${files}`,
  emptyList: 'No notes yet',
  emptyFolder: 'This folder is empty',
  noNoteSelected: 'Pick a note',
  title: 'Title',
  content: 'Content',
  editorToolbar: toolbarLabels,
  editorMath: mathLabels,
  deleteNote: 'Delete note',
  noteOptions: 'Note options',
  subjectLink: subjectLinkLabels,
  exportMarkdown: {
    button: 'Export to Markdown',
    working: 'Exporting…',
    done: 'Note exported',
    failed: 'The note could not be exported.',
  },
  exportPdf: {
    button: 'Export to PDF',
    hint: 'The print window opens: choose “Save as PDF”',
    working: 'Preparing…',
    failed: 'The PDF of the note could not be prepared.',
  },
  tabs: {
    list: 'Open notes',
    untitled: 'Untitled',
    close: (title) => `Close tab "${title}"`,
    closeKey: 'Del',
  },
  schedules: en.schedules,
  deleteTitle: 'Delete this note?',
  deleteMessage: 'The note will leave your list.',
  confirmDelete: 'Delete',
  cancel: 'Cancel',
  conflicts: conflictLabels,
  newFolderName: 'Grouped notes',
  lock: lockLabels,
  folderLock: folderLockLabels,
  colorPicker: colorPickerLabels,
  search: searchLabels,
  tags: tagLabels,
  tagFilter: tagFilterLabels,
  tagManager: tagManagerLabels,
  trash: trashLabels,
  profile: profileLabels,
  settings: settingsLabels,
  rail: {
    label: 'Folders',
    allNotes: 'All notes',
    newFolder: 'New folder',
    newSubfolder: 'New subfolder',
    moveTo: 'Move to…',
    topLevel: 'Top level',
    folderOptions: 'Folder options',
    rename: 'Rename',
    delete: 'Delete folder',
    setPin: 'Set PIN',
    changePin: 'Change PIN',
    removePin: 'Remove PIN',
    lockNow: 'Lock now',
    locked: 'Locked',
    conflict: 'In conflict',
    changeColor: 'Change color',
  },
  noteList: {
    untitled: 'Untitled',
    options: 'Note options',
    moreOptions: 'More options',
    moveToFolder: 'Move to folder',
    noFolder: 'No folder',
    unnamedFolder: 'Unnamed folder',
    select: 'Select',
    selectAll: 'Select all',
    cancelSelection: 'Cancel',
    selectedCount: (count) => `Selected: ${count}`,
    deleteSelectedMessage: (count) => `Notes that will go to the trash: ${count}`,
    conflict: 'In conflict',
    deleteNote: 'Remove note',
    pin: 'Pin note',
    unpin: 'Unpin note',
    pinned: 'Pinned note',
    moveUp: 'Move up',
    moveDown: 'Move down',
  },
  searchFilters: {
    button: 'Filters',
    panel: 'Search filters',
    inFolder: 'Only in this folder',
    inFolderHint: 'Open a folder to use this filter.',
    titleOnly: 'Only in titles',
    withImages: 'Only notes with pictures',
    pinnedOnly: 'Only pinned notes',
    dateField: 'Date to look at',
    fieldUpdated: 'Last edit',
    fieldCreated: 'Created',
    period: 'Period',
    anyTime: 'Any time',
    today: 'Today',
    week: 'Last 7 days',
    month: 'Last 30 days',
    custom: 'Choose dates',
    from: 'From',
    to: 'To',
    clear: 'Clear filters',
  },
  folderPath: { path: 'Folder path', subfolders: 'Folders inside' },
  folderDialogs: {
    nameField: 'Name',
    emptyName: 'Write a name',
    notFound: 'Folder not found',
    createTitle: 'Create folder',
    createSubfolderTitle: 'Create subfolder',
    create: 'Create',
    renameTitle: 'Rename folder',
    save: 'Save',
    deleteTitle: 'Delete folder?',
    deleteConfirm: 'Delete',
    colorTitle: 'Folder color',
    colorDone: 'Done',
    deleteMessage: (folder, contents) =>
      `${folder.name} has ${contents.notes} notes and ${contents.subfolders} folders.`,
    contentTitle: 'Delete what is inside too?',
    contentMessage: (folder, inside, locked) =>
      locked
        ? `${folder.name} has a locked folder inside.`
        : `${folder.name} holds ${inside.notes} notes and ${inside.folders} folders in all.`,
    keepContent: 'Keep the content',
    deleteContent: 'Delete the content too',
  },
}

function memoryStorage(): LockStorage {
  const data = new Map<string, string>()
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

// The app just opened, with a folder called Secret that has a PIN (4821) and a note inside, a
// folder without a PIN and a note outside every folder.
async function openApp() {
  const storage = memoryStorage()
  const options = { iterations: 1000 }
  const secret = await addFolder({ name: 'Secret' })
  const open = await addFolder({ name: 'Open' })
  await createFolderLockStore(storage, options).setPin(secret.id, '4821')
  const store = createFolderLockStore(storage, options)
  await addNote({ title: 'Diary', folderId: secret.id })
  await addNote({ title: 'Shopping', folderId: open.id })
  await addNote({ title: 'Loose' })
  render(
    <FolderLockProvider store={store}>
      <NotesScreen labels={labels} />
    </FolderLockProvider>,
  )
  await screen.findByRole('button', { name: 'Loose' })
  // The folders and their locks come from their own queries: wait until the rail is complete.
  await screen.findByRole('button', { name: 'Secret (Locked)' })
  await screen.findByRole('button', { name: 'Open' })
  return { secret, open, store }
}

async function typePin(pin: string) {
  const dialog = await screen.findByRole('dialog')
  await userEvent.type(within(dialog).getByLabelText('PIN'), `${pin}{Enter}`)
}

beforeEach(async () => {
  await db.notes.clear()
  await db.table('folders').clear()
})

describe('NotesScreen trash with a folder that has a PIN', () => {
  it('does not show the title of a deleted note of a locked folder', async () => {
    const user = userEvent.setup()
    const storage = memoryStorage()
    const options = { iterations: 1000 }
    const secret = await addFolder({ name: 'Secret' })
    await createFolderLockStore(storage, options).setPin(secret.id, '4821')
    const store = createFolderLockStore(storage, options)
    const diary = await addNote({ title: 'Diary', folderId: secret.id })
    await addNote({ title: 'Loose' })
    await deleteNote(diary.id)
    render(
      <FolderLockProvider store={store}>
        <NotesScreen labels={labels} />
      </FolderLockProvider>,
    )
    await screen.findByRole('button', { name: 'Loose' })
    await user.click(screen.getByRole('button', { name: 'Profile and account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Trash' }))
    const trash = await screen.findByRole('dialog', { name: 'Trash' })
    expect(within(trash).queryByText('Diary')).not.toBeInTheDocument()
  })
})

describe('NotesScreen with a folder that has a PIN', () => {
  it('shows the folder as locked and none of its notes in "All notes"', async () => {
    await openApp()
    expect(await screen.findByRole('button', { name: 'Secret (Locked)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Shopping' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Loose' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Diary' })).not.toBeInTheDocument()
    expect(screen.queryByText('Diary')).not.toBeInTheDocument()
  })

  it('does not touch the folders that have no PIN', async () => {
    await openApp()
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(await screen.findByRole('button', { name: 'Shopping' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('asks for the PIN when the folder is chosen, and still shows nothing of it', async () => {
    await openApp()
    await userEvent.click(screen.getByRole('button', { name: 'Secret (Locked)' }))
    expect(await screen.findByRole('dialog', { name: 'Secret is locked' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Diary' })).not.toBeInTheDocument()
  })

  it('keeps the notes hidden with a wrong PIN', async () => {
    await openApp()
    await userEvent.click(screen.getByRole('button', { name: 'Secret (Locked)' }))
    await typePin('9999')
    expect(await screen.findByText('Wrong PIN.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Diary' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Secret (Locked)' })).toBeInTheDocument()
  })

  it('opens the folder with the right PIN and shows its notes, also in "All notes"', async () => {
    await openApp()
    await userEvent.click(screen.getByRole('button', { name: 'Secret (Locked)' }))
    await typePin('4821')
    expect(await screen.findByRole('button', { name: 'Diary' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    // Only this folder is shown now.
    expect(screen.queryByRole('button', { name: 'Shopping' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Secret' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'All notes' }))
    expect(await screen.findByRole('button', { name: 'Diary' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Shopping' })).toBeInTheDocument()
  })

  it('locks it again with "Lock now", and closes the note that was open', async () => {
    await openApp()
    await userEvent.click(screen.getByRole('button', { name: 'Secret (Locked)' }))
    await typePin('4821')
    await userEvent.click(await screen.findByRole('button', { name: 'Diary' }))
    expect(await screen.findByLabelText('Title')).toHaveValue('Diary')

    fireEvent.contextMenu(screen.getByRole('button', { name: 'Secret' }), {
      clientX: 100,
      clientY: 50,
    })
    const menu = await screen.findByRole('menu', { name: 'Folder options' })
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Lock now' }))

    expect(await screen.findByRole('button', { name: 'Secret (Locked)' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Diary' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument()
    expect(screen.getByText('Pick a note')).toBeInTheDocument()
  })

  it('does not let a note be dropped into a locked folder', async () => {
    await openApp()
    const loose = screen.getByRole('button', { name: 'Loose' })
    const looseNote = (await db.notes.toArray()).find((note) => note.title === 'Loose')
    const transfer = {
      types: [NOTE_DRAG_TYPE],
      getData: (type: string) => (type === NOTE_DRAG_TYPE ? (looseNote?.id ?? '') : ''),
      dropEffect: 'none',
    }
    expect(loose).toBeInTheDocument()
    fireEvent.drop(screen.getByRole('button', { name: 'Secret (Locked)' }), {
      dataTransfer: transfer,
    })
    expect((await getNote(looseNote?.id ?? ''))?.folderId).toBeNull()
  })

  describe('deleting the folder', () => {
    async function chooseDelete(name: string) {
      const folder = await screen.findByRole('button', { name })
      fireEvent.contextMenu(folder, { clientX: 100, clientY: 50 })
      const menu = await screen.findByRole('menu', { name: 'Folder options' })
      await userEvent.click(within(menu).getByRole('menuitem', { name: 'Delete folder' }))
    }

    it('asks for the PIN first, because deleting would put its notes in view', async () => {
      const { secret } = await openApp()
      await chooseDelete('Secret (Locked)')
      expect(await screen.findByRole('dialog', { name: 'Secret is locked' })).toBeInTheDocument()
      expect(screen.queryByRole('dialog', { name: 'Delete folder?' })).not.toBeInTheDocument()
      expect(await getFolder(secret.id)).toBeDefined()
    })

    it('does not offer to delete with a wrong PIN', async () => {
      await openApp()
      await chooseDelete('Secret (Locked)')
      await typePin('9999')
      expect(await screen.findByText('Wrong PIN.')).toBeInTheDocument()
      expect(screen.queryByRole('dialog', { name: 'Delete folder?' })).not.toBeInTheDocument()
    })

    it('deletes it after the PIN and the confirmation, and forgets the PIN', async () => {
      const { secret, store } = await openApp()
      await chooseDelete('Secret (Locked)')
      await typePin('4821')
      const confirm = await screen.findByRole('dialog', { name: 'Delete folder?' })
      await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }))
      const content = await screen.findByRole('dialog', { name: 'Delete what is inside too?' })
      await userEvent.click(within(content).getByRole('button', { name: 'Keep the content' }))
      await waitFor(async () => expect((await getFolder(secret.id))?.deletedAt).not.toBeNull())
      expect(store.getSnapshot().locks[secret.id]).toBeUndefined()
      // Its notes went up to "All notes".
      expect(await screen.findByRole('button', { name: 'Diary' })).toBeInTheDocument()
    })

    it('does not ask for the PIN of a folder that has none', async () => {
      await openApp()
      await chooseDelete('Open')
      expect(await screen.findByRole('dialog', { name: 'Delete folder?' })).toBeInTheDocument()
    })
  })

  describe('putting a PIN on a folder from the menu', () => {
    it('keeps the folder open for the user, and hides it after "Lock now"', async () => {
      await openApp()
      fireEvent.contextMenu(screen.getByRole('button', { name: 'Open' }), {
        clientX: 100,
        clientY: 50,
      })
      let menu = await screen.findByRole('menu', { name: 'Folder options' })
      await userEvent.click(within(menu).getByRole('menuitem', { name: 'Set PIN' }))
      const dialog = await screen.findByRole('dialog', { name: 'Set a PIN for Open' })
      await userEvent.type(within(dialog).getByLabelText('New PIN'), '1357')
      await userEvent.type(within(dialog).getByLabelText('Repeat the PIN'), '1357')
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      // The user just chose the PIN, so the folder is open.
      expect(screen.getByRole('button', { name: 'Open' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Shopping' })).toBeInTheDocument()

      fireEvent.contextMenu(screen.getByRole('button', { name: 'Open' }), {
        clientX: 100,
        clientY: 50,
      })
      menu = await screen.findByRole('menu', { name: 'Folder options' })
      await userEvent.click(within(menu).getByRole('menuitem', { name: 'Lock now' }))
      expect(await screen.findByRole('button', { name: 'Open (Locked)' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Shopping' })).not.toBeInTheDocument()
    })
  })
})

describe('NotesScreen searching with a folder that has a PIN', () => {
  it('never finds the notes of a locked folder, not even by their text', async () => {
    const user = userEvent.setup()
    await openApp()
    await user.type(screen.getByRole('searchbox'), 'diary')
    expect(await screen.findByText('No notes found')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Diary/ })).not.toBeInTheDocument()
  })

  it('finds them once the folder is open, and loses them when it is locked again', async () => {
    const user = userEvent.setup()
    await openApp()
    await user.click(screen.getByRole('button', { name: 'Secret (Locked)' }))
    await typePin('4821')
    await user.type(screen.getByRole('searchbox'), 'diary')
    expect(await screen.findByRole('button', { name: /Diary/ })).toBeInTheDocument()
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Secret' }), {
      clientX: 100,
      clientY: 50,
    })
    const menu = await screen.findByRole('menu', { name: 'Folder options' })
    await user.click(within(menu).getByRole('menuitem', { name: 'Lock now' }))
    expect(await screen.findByText('No notes found')).toBeInTheDocument()
  })
})
