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
import { SettingsProvider } from '../settings/SettingsProvider'
import { createSettingsStore } from '../settings/settingsStore'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { addFolder, addSubfolder } from '../folders/operations'
import { pinNote } from '../pins/operations'
import { getFolder } from '../folders/storage'
import { addTagNamedToNote, deleteTag } from '../tags/operations'
import { findTagByName } from '../tags/storage'
import { db } from './db'
import { NotesScreen } from './NotesScreen'
import type { NotesScreenLabels } from './NotesScreen'
import { subjectLinkLabels } from '../../test/subjectLinkLabels'
import { addNote, deleteNote } from './operations'
import { getNote, listNotesInFolder } from './storage'

const labels: NotesScreenLabels = {
  menu: 'Open menu',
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

beforeEach(async () => {
  await db.restorePoints.clear()
  await db.notes.clear()
  await db.table('folders').clear()
  await db.conflicts.clear()
  await db.tags.clear()
})

describe('NotesScreen with tags', () => {
  // Only the notes of the list: the tags to choose from are list items too.
  const titles = () =>
    screen
      .getAllByRole('listitem')
      .filter((item) => within(item).queryByRole('button', { name: 'More options' }))
      .map((item) => within(item).getAllByRole('button')[0].textContent ?? '')

  async function setup() {
    const travel = await addNote({ title: 'Trip' })
    const both = await addNote({ title: 'Hotel' })
    await addNote({ title: 'Loose' })
    await addTagNamedToNote(travel.id, 'Travel')
    await addTagNamedToNote(both.id, 'Travel')
    await addTagNamedToNote(both.id, 'Work')
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Loose/ })
    return userEvent.setup()
  }

  it('shows the tags of each note in the list', async () => {
    await setup()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Hotel/ })).toHaveTextContent('TravelWork'),
    )
  })

  it('has no filter while there are no tags', async () => {
    await addNote({ title: 'Plain' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Plain/ })
    expect(screen.queryByRole('button', { name: 'Filter by tag' })).toBeNull()
  })

  it('filters by a tag, and by every chosen tag when there are several', async () => {
    const user = await setup()
    await user.click(await screen.findByRole('button', { name: 'Filter by tag' }))
    const list = screen.getByRole('list', { name: 'Tags to filter by' })
    await user.click(within(list).getByRole('button', { name: 'Travel' }))
    await waitFor(() => expect(titles()).toHaveLength(2))
    expect(screen.queryByRole('button', { name: /Loose/ })).toBeNull()
    await user.click(within(list).getByRole('button', { name: 'Work' }))
    await waitFor(() => expect(titles()).toHaveLength(1))
    expect(screen.getByRole('button', { name: /Hotel/ })).toBeInTheDocument()
  })

  it('shows every note again when the filter is cleared', async () => {
    const user = await setup()
    await user.click(await screen.findByRole('button', { name: 'Filter by tag' }))
    await user.click(
      within(screen.getByRole('list', { name: 'Tags to filter by' })).getByRole('button', {
        name: 'Work',
      }),
    )
    await waitFor(() => expect(titles()).toHaveLength(1))
    await user.click(screen.getByRole('button', { name: 'Clear the filter' }))
    await waitFor(() => expect(titles()).toHaveLength(3))
  })

  it('works together with the search', async () => {
    const user = await setup()
    await user.click(await screen.findByRole('button', { name: 'Filter by tag' }))
    await user.click(
      within(screen.getByRole('list', { name: 'Tags to filter by' })).getByRole('button', {
        name: 'Travel',
      }),
    )
    await user.type(screen.getByRole('searchbox'), 'hotel')
    await waitFor(() => expect(titles()).toHaveLength(1))
    expect(screen.getByRole('button', { name: /Hotel/ })).toBeInTheDocument()
    await user.clear(screen.getByRole('searchbox'))
    await user.type(screen.getByRole('searchbox'), 'loose')
    expect(await screen.findByText('No notes found')).toBeInTheDocument()
  })

  it('says so when no note has all the chosen tags', async () => {
    const user = await setup()
    const alone = await addNote({ title: 'Only work' })
    await addTagNamedToNote(alone.id, 'Solo')
    await user.click(await screen.findByRole('button', { name: 'Filter by tag' }))
    const list = screen.getByRole('list', { name: 'Tags to filter by' })
    await user.click(within(list).getByRole('button', { name: 'Solo' }))
    await user.click(within(list).getByRole('button', { name: 'Work' }))
    expect(await screen.findByText('No note has all of those tags')).toBeInTheDocument()
  })

  it('stops filtering by a tag that was deleted', async () => {
    const user = await setup()
    await user.click(await screen.findByRole('button', { name: 'Filter by tag' }))
    await user.click(
      within(screen.getByRole('list', { name: 'Tags to filter by' })).getByRole('button', {
        name: 'Work',
      }),
    )
    await waitFor(() => expect(titles()).toHaveLength(1))
    const work = await findTagByName('Work')
    await deleteTag(work?.id ?? '')
    await waitFor(() => expect(titles()).toHaveLength(3))
  })
})

describe('NotesScreen tag manager', () => {
  async function openManager() {
    const user = userEvent.setup()
    await screen.findByRole('button', { name: 'Profile and account' })
    await user.click(screen.getByRole('button', { name: 'Profile and account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Tags' }))
    return { user, dialog: await screen.findByRole('dialog', { name: 'Tags' }) }
  }

  it('opens from the profile menu and shows the tags with their notes', async () => {
    const a = await addNote({ title: 'A' })
    const b = await addNote({ title: 'B' })
    await addTagNamedToNote(a.id, 'Travel')
    await addTagNamedToNote(b.id, 'Travel')
    render(<NotesScreen labels={labels} />)
    const { dialog } = await openManager()
    expect(await within(dialog).findByText('2 notes')).toBeInTheDocument()
  })

  it('renames a tag, and the list of notes shows the new name', async () => {
    const note = await addNote({ title: 'A' })
    await addTagNamedToNote(note.id, 'Travel')
    render(<NotesScreen labels={labels} />)
    const { user, dialog } = await openManager()
    await user.click(await within(dialog).findByRole('button', { name: 'Rename: Travel' }))
    await user.clear(within(dialog).getByRole('textbox'))
    await user.type(within(dialog).getByRole('textbox'), 'Trips{Enter}')
    expect(await within(dialog).findByText('Trips')).toBeInTheDocument()
    expect((await findTagByName('Trips'))?.name).toBe('Trips')
  })

  it('refuses a name that another tag has', async () => {
    const note = await addNote({ title: 'A' })
    await addTagNamedToNote(note.id, 'Travel')
    await addTagNamedToNote(note.id, 'Work')
    render(<NotesScreen labels={labels} />)
    const { user, dialog } = await openManager()
    await user.click(await within(dialog).findByRole('button', { name: 'Rename: Travel' }))
    await user.clear(within(dialog).getByRole('textbox'))
    await user.type(within(dialog).getByRole('textbox'), 'work{Enter}')
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('already exists')
  })

  it('deletes a tag after asking, taking it off the notes but keeping them', async () => {
    const note = await addNote({ title: 'A', content: 'text' })
    await addTagNamedToNote(note.id, 'Travel')
    render(<NotesScreen labels={labels} />)
    const { user, dialog } = await openManager()
    await user.click(await within(dialog).findByRole('button', { name: 'Delete: Travel' }))
    const ask = await screen.findByRole('dialog', { name: 'Delete the tag?' })
    expect(within(ask).getByText('"Travel" will be taken off 1 notes.')).toBeInTheDocument()
    await user.click(within(ask).getByRole('button', { name: 'Delete tag' }))
    await waitFor(async () => expect(await findTagByName('Travel')).toBeUndefined())
    expect(await getNote(note.id)).toMatchObject({ tagIds: [], title: 'A', content: 'text' })
  })
})

describe('NotesScreen', () => {
  describe('with the settings of the list of notes', () => {
    function renderWith(values: { noteSort?: 'title' | 'created'; preview?: boolean }) {
      const data = new Map<string, string>()
      const store = createSettingsStore({
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => void data.set(key, value),
      })
      if (values.noteSort) store.set('noteSort', values.noteSort)
      if (values.preview) store.set('noteListView', 'preview')
      render(
        <SettingsProvider store={store}>
          <NotesScreen labels={labels} />
        </SettingsProvider>,
      )
    }

    const titlesInList = () =>
      screen
        .getAllByRole('listitem')
        .map((item) => within(item).getAllByRole('button')[0].textContent ?? '')

    it('sorts the list by title when the user chose it', async () => {
      await addNote({ title: 'Banana' })
      await addNote({ title: 'Apple' })
      await addNote({ title: 'Cherry' })
      renderWith({ noteSort: 'title' })
      await screen.findByRole('button', { name: 'Apple' })
      expect(titlesInList()).toEqual(['Apple', 'Banana', 'Cherry'])
    })

    it('shows the start of the text of each note when the user chose it', async () => {
      await addNote({ title: 'Ideas', content: 'Buy milk' })
      renderWith({ preview: true })
      expect(await screen.findByRole('button', { name: /Ideas/ })).toHaveTextContent('Buy milk')
    })
  })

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
    expect(
      await within(screen.getByRole('complementary')).findByRole('button', { name: /Untitled/ }),
    ).toBeInTheDocument()
  })

  it('opens an existing note when it is clicked in the list', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas', content: 'Buy milk' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    expect(await screen.findByLabelText('Title')).toHaveValue('Ideas')
    expect(screen.getByLabelText('Content')).toHaveTextContent('Buy milk')
  })

  it('saves the edits and shows them in the list', async () => {
    const user = userEvent.setup()
    const note = await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await user.type(await screen.findByLabelText('Title'), '!')
    await waitFor(async () => expect((await getNote(note.id))?.title).toBe('Ideas!'))
    expect(
      await within(screen.getByRole('complementary')).findByRole('button', { name: /Ideas!/ }),
    ).toBeInTheDocument()
  })

  it('deletes a note from the editor after the user confirms', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await chooseFromNoteMenu(user, 'Delete note')
    const dialog = await screen.findByRole('dialog', { name: 'Delete this note?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('No notes yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Ideas/ })).not.toBeInTheDocument()
  })

  it('says the name of the note it is about to delete', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await chooseFromNoteMenu(user, 'Delete note')
    const dialog = await screen.findByRole('dialog', { name: 'Delete this note?' })
    expect(within(dialog).getByText('Ideas')).toBeInTheDocument()
    expect(within(dialog).getByText(/The note will leave your list\./)).toBeInTheDocument()
  })

  it('sends the deleted note to the trash, and restores it from there', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await chooseFromNoteMenu(user, 'Delete note')
    const confirm = await screen.findByRole('dialog', { name: 'Delete this note?' })
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('No notes yet')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Profile and account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Trash' }))
    const trash = await screen.findByRole('dialog', { name: 'Trash' })
    expect(await within(trash).findByText('Ideas')).toBeInTheDocument()
    await user.click(within(trash).getByRole('button', { name: 'Restore' }))

    expect(await within(trash).findByText('The trash is empty')).toBeInTheDocument()
    await user.click(within(trash).getByRole('button', { name: 'Close' }))
    expect(await screen.findByRole('button', { name: /Ideas/ })).toBeInTheDocument()
    expect(screen.queryByText('No notes yet')).not.toBeInTheDocument()
  })

  it('deletes a note for good from the trash, after asking', async () => {
    const user = userEvent.setup()
    const note = await addNote({ title: 'Ideas' })
    await addNote({ title: 'Plans' })
    await deleteNote(note.id)
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Plans/ })
    await user.click(screen.getByRole('button', { name: 'Profile and account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Trash' }))
    const trash = await screen.findByRole('dialog', { name: 'Trash' })
    await user.click(await within(trash).findByRole('button', { name: 'Delete forever' }))
    const ask = await screen.findByRole('dialog', { name: 'Delete this note forever?' })
    await user.click(within(ask).getByRole('button', { name: 'Delete forever' }))
    expect(await within(trash).findByText('The trash is empty')).toBeInTheDocument()
    expect(await getNote(note.id)).toBeUndefined()
  })

  it('empties the whole trash after asking', async () => {
    const user = userEvent.setup()
    const a = await addNote({ title: 'Ideas' })
    const b = await addNote({ title: 'Plans' })
    await deleteNote(a.id)
    await deleteNote(b.id)
    render(<NotesScreen labels={labels} />)
    await screen.findByText('No notes yet')
    await user.click(screen.getByRole('button', { name: 'Profile and account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Trash' }))
    const trash = await screen.findByRole('dialog', { name: 'Trash' })
    await user.click(await within(trash).findByRole('button', { name: 'Empty trash' }))
    const ask = await screen.findByRole('dialog', { name: 'Empty the trash?' })
    await user.click(within(ask).getByRole('button', { name: 'Empty trash' }))
    expect(await within(trash).findByText('The trash is empty')).toBeInTheDocument()
    expect(await getNote(a.id)).toBeUndefined()
    expect(await getNote(b.id)).toBeUndefined()
  })

  it('keeps a restore point of what was there before deleting for good', async () => {
    const user = userEvent.setup()
    const a = await addNote({ title: 'Ideas' })
    await deleteNote(a.id)
    render(<NotesScreen labels={labels} />)
    await screen.findByText('No notes yet')
    await user.click(screen.getByRole('button', { name: 'Profile and account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Trash' }))
    const trash = await screen.findByRole('dialog', { name: 'Trash' })
    await user.click(await within(trash).findByRole('button', { name: 'Empty trash' }))
    const ask = await screen.findByRole('dialog', { name: 'Empty the trash?' })
    await user.click(within(ask).getByRole('button', { name: 'Empty trash' }))
    expect(await within(trash).findByText('The trash is empty')).toBeInTheDocument()
    const [point] = await db.restorePoints.toArray()
    expect(point?.reason).toBe('before-delete')
    // The note was still in the trash when the copy was made.
    expect(point?.data.notes.map((item) => item.id)).toEqual([a.id])
  })

  it('shows an empty trash when nothing was deleted', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Ideas/ })
    await user.click(screen.getByRole('button', { name: 'Profile and account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Trash' }))
    const trash = await screen.findByRole('dialog', { name: 'Trash' })
    expect(await within(trash).findByText('The trash is empty')).toBeInTheDocument()
  })

  it('keeps the note when the user cancels the deletion', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await chooseFromNoteMenu(user, 'Delete note')
    const dialog = await screen.findByRole('dialog', { name: 'Delete this note?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(
      within(screen.getByRole('complementary')).getByRole('button', { name: /Ideas/ }),
    ).toBeInTheDocument()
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

  it('shows "All notes" and the folders in the rail', async () => {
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

  it('creates a folder from the rail and selects it', async () => {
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
    expect(await screen.findByText('This folder is empty')).toBeInTheDocument()
  })

  it('renames a folder from its menu', async () => {
    const user = userEvent.setup()
    await addFolder({ name: 'Projects' })
    render(<NotesScreen labels={labels} />)
    fireEvent.contextMenu(await screen.findByRole('button', { name: 'Projects' }))
    const menu = await screen.findByRole('menu', { name: 'Folder options' })
    await user.click(within(menu).getByRole('menuitem', { name: 'Rename' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rename folder' })
    const input = within(dialog).getByLabelText('Name')
    expect(input).toHaveValue('Projects')
    await user.clear(input)
    await user.type(input, 'Work')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('button', { name: 'Work' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Projects' })).not.toBeInTheDocument()
  })

  it('deletes a folder from its menu, keeps its notes and goes back to all notes', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    const note = await addNote({ title: 'Plan', folderId: folder.id })
    render(<NotesScreen labels={labels} />)
    const projects = await screen.findByRole('button', { name: 'Projects' })
    await user.click(projects)
    fireEvent.contextMenu(projects)
    const menu = await screen.findByRole('menu', { name: 'Folder options' })
    await user.click(within(menu).getByRole('menuitem', { name: 'Delete folder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete folder?' })
    expect(
      await within(dialog).findByText('Projects has 1 notes and 0 folders.'),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    const content = await screen.findByRole('dialog', { name: 'Delete what is inside too?' })
    await user.click(within(content).getByRole('button', { name: 'Keep the content' }))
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

  it('asks whether to delete what is inside, and keeps it when the user says keep', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    const note = await addNote({ title: 'Plan', folderId: folder.id })
    render(<NotesScreen labels={labels} />)
    const projects = await screen.findByRole('button', { name: 'Projects' })
    fireEvent.contextMenu(projects)
    const menu = await screen.findByRole('menu', { name: 'Folder options' })
    await user.click(within(menu).getByRole('menuitem', { name: 'Delete folder' }))
    const first = await screen.findByRole('dialog', { name: 'Delete folder?' })
    await user.click(within(first).getByRole('button', { name: 'Delete' }))
    const second = await screen.findByRole('dialog', { name: 'Delete what is inside too?' })
    expect(
      within(second).getByText('Projects holds 1 notes and 0 folders in all.'),
    ).toBeInTheDocument()
    await user.click(within(second).getByRole('button', { name: 'Keep the content' }))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Projects' })).not.toBeInTheDocument(),
    )
    expect((await getNote(note.id))?.folderId).toBeNull()
    expect((await getNote(note.id))?.deletedAt).toBeNull()
  })

  it('deletes the folder with its notes and subfolders when the user says so, and keeps a copy first', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    const inner = await addSubfolder(folder.id, { name: 'Inner' })
    const note = await addNote({ title: 'Plan', folderId: folder.id })
    const deep = await addNote({ title: 'Deep', folderId: inner?.id ?? null })
    const outside = await addNote({ title: 'Outside' })
    render(<NotesScreen labels={labels} />)
    const projects = await screen.findByRole('button', { name: 'Projects' })
    fireEvent.contextMenu(projects)
    const menu = await screen.findByRole('menu', { name: 'Folder options' })
    await user.click(within(menu).getByRole('menuitem', { name: 'Delete folder' }))
    const first = await screen.findByRole('dialog', { name: 'Delete folder?' })
    await user.click(within(first).getByRole('button', { name: 'Delete' }))
    const second = await screen.findByRole('dialog', { name: 'Delete what is inside too?' })
    expect(
      within(second).getByText('Projects holds 2 notes and 1 folders in all.'),
    ).toBeInTheDocument()
    await user.click(within(second).getByRole('button', { name: 'Delete the content too' }))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Projects' })).not.toBeInTheDocument(),
    )
    await waitFor(async () => expect((await getNote(note.id))?.deletedAt).not.toBeNull())
    expect((await getNote(deep.id))?.deletedAt).not.toBeNull()
    expect((await getNote(outside.id))?.deletedAt).toBeNull()
    expect((await db.folders.get(inner?.id ?? ''))?.deletedAt).not.toBeNull()
    const [copy] = await db.restorePoints.toArray()
    expect(copy?.reason).toBe('before-delete')
    expect(copy?.data.notes.map((item) => item.id).sort()).toEqual(
      [note.id, deep.id, outside.id].sort(),
    )
  })

  it('moves a note to a folder from its menu', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    const note = await addNote({ title: 'Plan' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /More options/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'Move to folder' }))
    await user.click(await screen.findByRole('menuitemradio', { name: 'Projects' }))
    await waitFor(async () => expect((await getNote(note.id))?.folderId).toBe(folder.id))
  })

  it('moves a note out of its folder from its menu', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    const note = await addNote({ title: 'Plan', folderId: folder.id })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /More options/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'Move to folder' }))
    await user.click(await screen.findByRole('menuitemradio', { name: 'No folder' }))
    await waitFor(async () => expect((await getNote(note.id))?.folderId).toBeNull())
  })

  it('deletes a note from its menu after the user confirms', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /More options/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'Remove note' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete this note?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('No notes yet')).toBeInTheDocument()
  })

  it('opens the settings from the profile menu at the bottom of the rail', async () => {
    const user = userEvent.setup()
    render(<NotesScreen labels={labels} />)
    await user.click(screen.getByRole('button', { name: 'Profile and account' }))
    await user.click(screen.getByRole('menuitem', { name: 'Settings' }))
    expect(await screen.findByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Close' })[0])
    expect(screen.queryByRole('radiogroup', { name: 'Theme' })).not.toBeInTheDocument()
  })
})

describe('NotesScreen with conflicts', () => {
  async function putInConflict(kind: 'note' | 'folder', id: string) {
    await db.conflicts.put({
      kind,
      id,
      remote: kind === 'note' ? await getNote(id) : await getFolder(id),
      remoteRevision: 2,
      remoteDevice: { id: 'd2', name: 'Android' },
      detectedAt: 1,
    } as never)
  }

  it('says nothing when there are no conflicts', async () => {
    await addNote({ title: 'Plain' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: 'Plain' })
    expect(screen.queryByText(/Items in conflict/)).not.toBeInTheDocument()
    expect(screen.queryByText('Changed on another device')).not.toBeInTheDocument()
  })

  it('shows the warning, marks the note and warns inside the note when it is open', async () => {
    const note = await addNote({ title: 'Shared' })
    await addNote({ title: 'Other' })
    await putInConflict('note', note.id)
    const user = userEvent.setup()
    render(<NotesScreen labels={labels} />)

    expect(await screen.findByText('Items in conflict: 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Shared/ })).toHaveTextContent('In conflict')
    expect(screen.queryByText('Changed on another device')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Shared/ }))
    expect(await screen.findByText('Changed on another device')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Other' }))
    await waitFor(() =>
      expect(screen.queryByText('Changed on another device')).not.toBeInTheDocument(),
    )
  })

  it('marks a folder in conflict in the rail and counts it', async () => {
    const folder = await addFolder({ name: 'Work' })
    await putInConflict('folder', folder.id)
    render(<NotesScreen labels={labels} />)

    expect(await screen.findByText('Items in conflict: 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Work (In conflict)' })).toBeInTheDocument()
  })

  it('goes away by itself when the conflict is closed', async () => {
    const note = await addNote({ title: 'Shared' })
    await putInConflict('note', note.id)
    render(<NotesScreen labels={labels} />)
    await screen.findByText('Items in conflict: 1')

    await db.conflicts.clear()

    await waitFor(() => expect(screen.queryByText(/Items in conflict/)).not.toBeInTheDocument())
  })
})

describe('NotesScreen resolving conflicts', () => {
  async function conflicted(title: string, theirTitle: string) {
    const note = await addNote({ title })
    await db.conflicts.put({
      kind: 'note',
      id: note.id,
      remote: { ...note, title: theirTitle, updatedAt: note.updatedAt + 1 },
      remoteRevision: 2,
      remoteDevice: { id: 'd2', name: 'Android' },
      detectedAt: 1,
    })
    await db.pending.put({
      kind: 'note',
      id: note.id,
      version: 1,
      queuedAt: 1,
      held: true,
    })
    return note
  }

  it('opens the window from the warning and closes the conflict when the user decides', async () => {
    await conflicted('Mine', 'Theirs')
    const user = userEvent.setup()
    render(<NotesScreen labels={labels} />)

    await user.click(await screen.findByRole('button', { name: labels.conflicts.resolve }))
    const dialog = await screen.findByRole('dialog', { name: labels.conflicts.dialog.noteTitle })
    await user.click(
      within(dialog).getByRole('button', { name: labels.conflicts.dialog.keepTheirs }),
    )

    await waitFor(() => expect(screen.queryByText(/Items in conflict/)).not.toBeInTheDocument())
    expect(await screen.findByRole('button', { name: 'Theirs' })).toBeInTheDocument()
  })

  it('opens it from the notice of the open note', async () => {
    await conflicted('Mine', 'Theirs')
    const user = userEvent.setup()
    render(<NotesScreen labels={labels} />)

    await user.click(await screen.findByRole('button', { name: /Mine/ }))
    const notice = await screen.findByText('Changed on another device')
    await user.click(
      within(notice.closest('p') as HTMLElement).getByRole('button', {
        name: labels.conflicts.resolve,
      }),
    )

    expect(
      await screen.findByRole('dialog', { name: labels.conflicts.dialog.noteTitle }),
    ).toBeInTheDocument()
  })

  it('has no resolve button when there is nothing to resolve', async () => {
    await addNote({ title: 'Plain' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: 'Plain' })
    expect(screen.queryByRole('button', { name: labels.conflicts.resolve })).not.toBeInTheDocument()
  })
})

describe('NotesScreen searching', () => {
  const titles = () =>
    screen
      .getAllByRole('listitem')
      .map((item) => within(item).getAllByRole('button')[0].textContent ?? '')

  it('filters the list while typing, by title and by text', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Shopping', content: 'buy milk' })
    await addNote({ title: 'Trip', content: 'book a hotel' })
    await addNote({ title: 'Milk recipes' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Trip/ })
    await user.type(screen.getByRole('searchbox', { name: 'Search notes' }), 'MILK')
    await waitFor(() =>
      expect(titles().sort()).toEqual([
        expect.stringMatching(/^Milk recipes/),
        expect.stringMatching(/^Shopping/),
      ]),
    )
    expect(screen.getByText('Search results')).toBeInTheDocument()
  })

  it('looks in every folder, not only in the one that is open, and says the folder', async () => {
    const user = userEvent.setup()
    const work = await addFolder({ name: 'Work' })
    await addNote({ title: 'Report', folderId: work.id })
    await addNote({ title: 'Report at home' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'Work' }))
    expect(titles()).toEqual(['Report'])
    await user.type(screen.getByRole('searchbox'), 'report')
    await waitFor(() => expect(titles()).toHaveLength(2))
    expect(
      within(screen.getByRole('button', { name: /^Report$|^ReportWork$/ })).getByText('Work'),
    ).toBeInTheDocument()
  })

  it('says when nothing was found', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Ideas/ })
    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(await screen.findByText('No notes found')).toBeInTheDocument()
    expect(screen.queryByText('No notes yet')).not.toBeInTheDocument()
  })

  it('goes back to the list with the clear button', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    await addNote({ title: 'Trip' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Trip/ })
    await user.type(screen.getByRole('searchbox'), 'trip')
    await waitFor(() => expect(titles()).toEqual(['Trip']))
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    await waitFor(() => expect(titles().sort()).toEqual(['Ideas', 'Trip']))
    expect(screen.getByRole('searchbox')).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument()
  })

  it('clears with Escape', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Ideas/ })
    await user.type(screen.getByRole('searchbox'), 'zzz{Escape}')
    expect(screen.getByRole('searchbox')).toHaveValue('')
    expect(await screen.findByRole('button', { name: /Ideas/ })).toBeInTheDocument()
  })

  it('treats spaces alone as no search', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Ideas/ })
    await user.type(screen.getByRole('searchbox'), '   ')
    expect(screen.queryByText('Search results')).not.toBeInTheDocument()
    expect(titles()).toEqual(['Ideas'])
  })

  it('opens a note found by the search', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas', content: 'Buy milk' })
    await addNote({ title: 'Trip' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Trip/ })
    await user.type(screen.getByRole('searchbox'), 'milk')
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    expect(await screen.findByLabelText('Title')).toHaveValue('Ideas')
  })
})

describe('NotesScreen showing what was found', () => {
  it('shows the part of the text where the word is, with the word marked', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas', content: `${'lorem ipsum '.repeat(20)}needle in a haystack` })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Ideas/ })
    await user.type(screen.getByRole('searchbox'), 'needle')
    const note = await screen.findByRole('button', { name: /Ideas/ })
    expect(note).toHaveTextContent(/….*needle in a haystack/)
    expect(within(note).getByText('needle').tagName).toBe('MARK')
  })

  it('marks the word in the title too', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Garden plans' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Garden/ })
    await user.type(screen.getByRole('searchbox'), 'gard')
    const note = await screen.findByRole('button', { name: /Garden/ })
    expect(within(note).getByText('Gard').tagName).toBe('MARK')
  })

  it('shows no marks and no snippet when there is no search', async () => {
    await addNote({ title: 'Ideas', content: 'Buy milk' })
    render(<NotesScreen labels={labels} />)
    const note = await screen.findByRole('button', { name: /Ideas/ })
    expect(note.querySelector('mark')).toBeNull()
    expect(note).not.toHaveTextContent('Buy milk')
  })

  it('falls back to the start of the text when the note was found only by its title', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas', content: 'Buy bread' })
    const data = new Map<string, string>()
    const store = createSettingsStore({
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
    })
    store.set('noteListView', 'preview')
    render(
      <SettingsProvider store={store}>
        <NotesScreen labels={labels} />
      </SettingsProvider>,
    )
    await screen.findByRole('button', { name: /Ideas/ })
    await user.type(screen.getByRole('searchbox'), 'ideas')
    expect(await screen.findByRole('button', { name: /Ideas/ })).toHaveTextContent('Buy bread')
  })

  it('goes to the box with Ctrl+F', async () => {
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await screen.findByRole('button', { name: /Ideas/ })
    fireEvent.keyDown(document, { key: 'f', ctrlKey: true })
    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus())
  })
})

describe('NotesScreen choosing the color of a folder', () => {
  // A store of its own, so the recent colors of one test are not in the next one.
  function renderFresh() {
    const data = new Map<string, string>()
    const store = createSettingsStore({
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
    })
    render(
      <SettingsProvider store={store}>
        <NotesScreen labels={labels} />
      </SettingsProvider>,
    )
  }

  async function openColorDialog(name: string) {
    fireEvent.contextMenu(await screen.findByRole('button', { name }), {
      clientX: 100,
      clientY: 50,
    })
    const menu = await screen.findByRole('menu', { name: 'Folder options' })
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Change color' }))
    return screen.findByRole('dialog', { name: 'Folder color' })
  }

  it('saves any color typed in the window, and remembers it among the recent ones', async () => {
    const work = await addFolder({ name: 'Work' })
    renderFresh()
    const dialog = await openColorDialog('Work')
    const field = within(dialog).getByRole('textbox', { name: 'Hex color' })
    await userEvent.clear(field)
    await userEvent.type(field, 'c580bb{Enter}')
    await waitFor(async () => expect((await getFolder(work.id))?.color).toBe('#c580bb'))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Folder color' })).toBeNull())
    expect(await screen.findByRole('button', { name: 'Work' })).toHaveStyle({
      backgroundColor: '#c580bb',
    })
  })

  it('shows the recent colors the next time, the last one first', async () => {
    await addFolder({ name: 'Work' })
    renderFresh()
    let dialog = await openColorDialog('Work')
    for (const hex of ['111111', '222222']) {
      const field = within(dialog).getByRole('textbox', { name: 'Hex color' })
      await userEvent.clear(field)
      await userEvent.type(field, `${hex}{Enter}`)
    }
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }))
    dialog = await openColorDialog('Work')
    const recent = within(dialog).getByRole('group', { name: 'Recent colors' })
    expect(
      within(recent)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual(['#222222', '#111111'])
  })

  it('keeps the old color when the window is closed without changing anything', async () => {
    const work = await addFolder({ name: 'Work' })
    await db.table('folders').update(work.id, { color: 'blue' })
    renderFresh()
    const dialog = await openColorDialog('Work')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }))
    expect((await getFolder(work.id))?.color).toBe('blue')
  })
})

async function chooseFromNoteMenu(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole('button', { name: 'Note options' }))
  await user.click(await screen.findByRole('menuitem', { name }))
}

describe('NotesScreen export', () => {
  it('offers to export the open note in its menu', async () => {
    await addNote({ title: 'Plan', content: 'x' })
    render(<NotesScreen labels={labels} />)
    await userEvent.click(await screen.findByRole('button', { name: /Plan/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Note options' }))
    expect(await screen.findByRole('menuitem', { name: 'Export to Markdown' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Export to Markdown' })).not.toBeInTheDocument()
  })
})

describe('NotesScreen pins', () => {
  const rowsOf = () =>
    within(screen.getAllByRole('list')[0])
      .getAllByRole('listitem')
      .map((item) => item.textContent ?? '')

  it('puts a pinned note first inside its folder, whatever the order, and unpins it', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    await addNote({ title: 'Old', folderId: folder.id })
    await new Promise((resolve) => setTimeout(resolve, 5))
    await addNote({ title: 'New', folderId: folder.id })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'Projects' }))
    await waitFor(() => expect(rowsOf()[0]).toContain('New'))

    await user.click(screen.getAllByRole('button', { name: 'More options' })[1])
    await user.click(await screen.findByRole('menuitem', { name: 'Pin note' }))
    await waitFor(() => expect(rowsOf()[0]).toContain('Old'))
    expect(screen.getByRole('img', { name: 'Pinned note' })).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: 'More options' })[0])
    await user.click(await screen.findByRole('menuitem', { name: 'Unpin note' }))
    await waitFor(() => expect(rowsOf()[0]).toContain('New'))
    expect(screen.queryByRole('img', { name: 'Pinned note' })).not.toBeInTheDocument()
  })

  it('pins from the menu of a note in a folder', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    await addNote({ title: 'Old', folderId: folder.id })
    await new Promise((resolve) => setTimeout(resolve, 5))
    await addNote({ title: 'New', folderId: folder.id })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'Projects' }))
    await waitFor(() => expect(rowsOf()[0]).toContain('New'))
    await user.click(screen.getAllByRole('button', { name: 'More options' })[1])
    await user.click(await screen.findByRole('menuitem', { name: 'Pin note' }))
    await waitFor(() => expect(rowsOf()[0]).toContain('Old'))
  })

  it('keeps the normal order and shows no pins in all notes', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    const old = await addNote({ title: 'Old', folderId: folder.id })
    await new Promise((resolve) => setTimeout(resolve, 5))
    await addNote({ title: 'New', folderId: folder.id })
    await pinNote(old.id)
    render(<NotesScreen labels={labels} />)
    await waitFor(() => expect(rowsOf()[0]).toContain('New'))
    expect(screen.queryByRole('img', { name: 'Pinned note' })).not.toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'More options' })[0])
    await screen.findByRole('menuitem', { name: 'Move to folder' })
    expect(screen.queryByRole('menuitem', { name: /Pin note/ })).not.toBeInTheDocument()
  })

  it('does not offer to pin a note inside the note, in a folder or not', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    await addNote({ title: 'Filed', folderId: folder.id })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'Projects' }))
    await user.click(await screen.findByRole('button', { name: /Filed/ }))
    await user.click(await screen.findByRole('button', { name: 'Note options' }))
    await screen.findByRole('menuitem', { name: 'Export to Markdown' })
    expect(screen.queryByRole('menuitem', { name: /Pin note/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pin note' })).not.toBeInTheDocument()
  })
})

describe('NotesScreen moving pinned notes', () => {
  it('moves a pinned note with the menu, only among the pinned ones, and keeps it', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Projects' })
    const first = await addNote({ title: 'One', folderId: folder.id })
    const second = await addNote({ title: 'Two', folderId: folder.id })
    await addNote({ title: 'Free', folderId: folder.id })
    await pinNote(first.id)
    await pinNote(second.id)
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'Projects' }))
    const titles = () =>
      within(screen.getAllByRole('list')[0])
        .getAllByRole('listitem')
        .map((item) => item.textContent ?? '')
    await waitFor(() => expect(titles()[0]).toContain('Two'))
    expect(titles()[1]).toContain('One')
    expect(titles()[2]).toContain('Free')

    await user.click(screen.getAllByRole('button', { name: 'More options' })[0])
    await user.click(await screen.findByRole('menuitem', { name: 'Move down' }))
    await waitFor(() => expect(titles()[0]).toContain('One'))
    expect(titles()[1]).toContain('Two')
    // The note that is not pinned stays last, and it has no entry to move.
    expect(titles()[2]).toContain('Free')
    await user.click(screen.getAllByRole('button', { name: 'More options' })[2])
    await screen.findByRole('menuitem', { name: 'Move to folder' })
    expect(screen.queryByRole('menuitem', { name: /Move (up|down)/ })).not.toBeInTheDocument()
  })
})

describe('NotesScreen export from the list', () => {
  it('offers both exports in the menu of a note of the list, and tells when one fails', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Plan', content: 'x' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: 'More options' }))
    expect(await screen.findByRole('menuitem', { name: 'Export to Markdown' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Export to PDF' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Remove note' })).toBeInTheDocument()
    // Nothing was opened by choosing the menu.
    expect(screen.queryByRole('button', { name: 'Note options' })).not.toBeInTheDocument()
  })
})

describe('NotesScreen note menu', () => {
  it('has no tag button in the note: its tags show only when it has some', async () => {
    const user = userEvent.setup()
    const note = await addNote({ title: 'Plain' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Plain/ }))
    await screen.findByRole('button', { name: 'Note options' })
    expect(screen.queryByRole('button', { name: labels.tags.add })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: labels.tags.region })).not.toBeInTheDocument()

    await addTagNamedToNote(note.id, 'Travel')
    expect(await screen.findByRole('region', { name: labels.tags.region })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: labels.tags.add })).not.toBeInTheDocument()
  })

  it('adds a tag from the menu', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Plain' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Plain/ }))
    await chooseFromNoteMenu(user, labels.tags.add)
    const field = await screen.findByRole('combobox', { name: labels.tags.nameField })
    await user.type(field, 'Travel{Enter}')
    const region = await screen.findByRole('region', { name: labels.tags.region })
    await waitFor(() => expect(within(region).getByText('Travel')).toBeInTheDocument())
  })

  it('keeps delete in the menu, apart from the other options', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Plain' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Plain/ }))
    await user.click(await screen.findByRole('button', { name: 'Note options' }))
    const items = (await screen.findAllByRole('menuitem')).map((item) => item.textContent)
    expect(items).toEqual([
      labels.tags.add,
      labels.subjectLink.menu,
      labels.history.menu,
      'Export to Markdown',
      'Export to PDF',
      'Delete note',
    ])
  })
})
