import type { NotesScreenLabels } from '../features/notes/NotesScreen'

// English.
function countLabel(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

// Tells the user what happens to the content of a folder that is about to be deleted.
const folderDeleteMessage: NotesScreenLabels['folderDialogs']['deleteMessage'] = (
  folder,
  contents,
) => {
  if (contents.notes === 0 && contents.subfolders === 0) {
    return `The folder “${folder.name}” is empty and will be deleted.`
  }
  const parts: string[] = []
  if (contents.notes > 0) parts.push(countLabel(contents.notes, 'note', 'notes'))
  if (contents.subfolders > 0) {
    parts.push(countLabel(contents.subfolders, 'subfolder', 'subfolders'))
  }
  const destination = folder.parentId === null ? 'moves to the top level' : 'moves up one folder'
  return `The folder “${folder.name}” will be deleted. Its content (${parts.join(' and ')}) is not lost: it ${destination}.`
}

const editorToolbar: NotesScreenLabels['editorToolbar'] = {
  label: 'Text formatting',
  actions: {
    undo: 'Undo',
    redo: 'Redo',
    heading1: 'Heading 1',
    heading2: 'Heading 2',
    heading3: 'Heading 3',
    bold: 'Bold',
    italic: 'Italic',
    underline: 'Underline',
    strike: 'Strikethrough',
    code: 'Code',
    bulletList: 'Bulleted list',
    orderedList: 'Numbered list',
    taskList: 'Task list',
    outdent: 'Decrease indent',
    indent: 'Increase indent',
    blockquote: 'Quote',
    codeBlock: 'Code block',
    horizontalRule: 'Divider line',
  },
  link: {
    button: 'Link',
    insertTitle: 'Insert link',
    editTitle: 'Edit link',
    url: 'Link address',
    urlHint: 'For example: https://example.com',
    urlError: 'Enter a valid address, for example https://example.com',
    text: 'Link text',
    textHint: 'If you leave it empty, the address is shown',
    save: 'Save',
    remove: 'Remove link',
    cancel: 'Cancel',
  },
}

export const en: NotesScreenLabels = {
  menu: 'Open menu',
  newNote: 'New note',
  emptyList: 'No notes yet',
  emptyFolder: 'This folder is empty',
  noNoteSelected: 'Pick a note or create a new one.',
  title: 'Title',
  content: 'Content',
  editorMath: {
    title: 'Edit formula',
    insertTitle: 'Insert formula',
    field: 'Formula (LaTeX)',
    hint: 'For example: x^2 + y^2 = z^2',
    preview: 'Preview',
    previewEmpty: 'Write the formula to see it here',
    previewError: 'The formula is not valid yet',
    save: 'Save',
    delete: 'Delete formula',
    cancel: 'Cancel',
    menu: {
      button: 'Math',
      menu: 'Math options',
      inline: 'Inline formula',
      block: 'Block formula',
      groups: { templates: 'Templates', greek: 'Greek letters', operators: 'Operators' },
      items: {
        fraction: 'Fraction',
        squareRoot: 'Square root',
        power: 'Power',
        subscript: 'Subscript',
        sum: 'Summation',
        integral: 'Integral',
        limit: 'Limit',
        pi: 'Pi',
        alpha: 'Alpha',
        beta: 'Beta',
        gamma: 'Gamma',
        delta: 'Delta',
        theta: 'Theta',
        lambda: 'Lambda',
        mu: 'Mu',
        sigma: 'Sigma',
        omega: 'Omega',
        lessOrEqual: 'Less than or equal',
        greaterOrEqual: 'Greater than or equal',
        notEqual: 'Not equal',
        approximately: 'Approximately',
        plusMinus: 'Plus or minus',
        times: 'Times',
        divide: 'Divide',
        infinity: 'Infinity',
        arrow: 'Arrow',
      },
    },
  },
  editorToolbar,
  deleteNote: 'Delete note',
  deleteTitle: 'Delete this note?',
  deleteMessage: 'The note will disappear from your list.',
  confirmDelete: 'Delete',
  cancel: 'Cancel',
  newFolderName: 'New folder',
  rail: {
    label: 'Folders',
    allNotes: 'All notes',
    newFolder: 'New folder',
    folderOptions: 'Folder options',
    rename: 'Rename',
    delete: 'Delete folder',
    colors: {
      red: 'Red',
      orange: 'Orange',
      green: 'Green',
      teal: 'Teal',
      blue: 'Blue',
      violet: 'Violet',
      pink: 'Pink',
      gray: 'Gray',
    },
  },
  settings: {
    open: 'Settings',
    title: 'Settings',
    close: 'Close',
    back: 'Back to settings',
    sections: {
      appearance: 'Appearance',
      notes: 'Notes',
      accessibility: 'Accessibility',
      language: 'Language',
      shortcuts: 'Keyboard shortcuts',
      about: 'About',
    },
    appearance: {
      themeTitle: 'Theme',
      themeDescription: 'Choose the colors of the app.',
      themes: {
        system: {
          name: 'Like the device',
          description: 'Switches between light and dark by itself.',
        },
        light: { name: 'Light', description: 'Always a light background.' },
        dark: { name: 'Dark', description: 'Always a dark background.' },
      },
      textSizeTitle: 'Text size',
      textSizeDescription: 'Size of the letters when you write your notes.',
      textSizes: { small: 'Small', normal: 'Normal', large: 'Large' },
      accentTitle: 'Accent color',
      accentDescription: 'The color of the buttons and of what is selected.',
      accents: {
        red: 'Red',
        orange: 'Orange',
        green: 'Green',
        teal: 'Teal',
        blue: 'Blue',
        violet: 'Violet',
        pink: 'Pink',
      },
      editorFontTitle: 'Editor font',
      editorFontDescription: 'The typeface of your notes.',
      editorFonts: { sans: 'Sans-serif', serif: 'Serif', mono: 'Monospace' },
      editorWidthTitle: 'Text width',
      editorWidthDescription: 'How wide the column where you write is.',
      editorWidths: { narrow: 'Narrow', medium: 'Medium', wide: 'Wide' },
    },
    notes: {
      sortTitle: 'Note order',
      sortDescription: 'How the list is sorted.',
      sorts: {
        edited: {
          name: 'Last edited',
          description: 'The ones you edited most recently come first.',
        },
        created: { name: 'Date created', description: 'The newest come first.' },
        title: {
          name: 'Title (A–Z)',
          description: 'In alphabetical order; notes without a title go last.',
        },
      },
      viewTitle: 'List layout',
      viewDescription: 'What each note in the list shows.',
      views: {
        title: { name: 'Title only', description: 'One line per note.' },
        preview: {
          name: 'Title, date and preview',
          description: 'Shows when it was written and the start of its text.',
        },
      },
    },
    accessibility: {
      sizeTitle: 'Interface size',
      sizeDescription: 'Makes the buttons, menus and text of the whole app bigger or smaller.',
      sizes: {
        compact: { name: 'Compact', description: 'More on the screen.' },
        normal: { name: 'Standard', description: 'The usual size.' },
        large: { name: 'Large', description: 'Everything a little bigger.' },
        xlarge: { name: 'Extra large', description: 'The biggest, for easy reading.' },
      },
      motionTitle: 'Animations',
      motionDescription: 'The movement and transitions of the app.',
      motions: {
        system: {
          name: 'Like the device',
          description: 'Follows the reduce motion setting of the system.',
        },
        reduced: { name: 'Reduced', description: 'No transitions or movement.' },
        full: { name: 'Full', description: 'Always with animations.' },
      },
    },
    language: {
      title: 'Language',
      description: 'The language of the whole app.',
      system: 'Like the device',
    },
    about: {
      name: 'JustNotes',
      version: 'Version',
      description: 'Simple notes that work offline, on your computer and on your phone.',
      offlineTitle: 'Offline',
      offline: 'You can open, write, search and organize your notes without internet.',
      syncTitle: 'Sync',
      sync: 'There are no accounts yet: your notes are saved only on this device.',
    },
    shortcuts: {
      title: 'Keyboard shortcuts',
      description:
        'Key combinations to format your notes. You can change each one to whatever you prefer.',
      names: { ...editorToolbar.actions, link: editorToolbar.link.button },
      change: 'Change',
      recording: 'Press the new keys…',
      restore: 'Restore',
      restoreAll: 'Restore all',
      errors: {
        needsModifier: 'Use Ctrl or Alt with another key, so nothing is typed in the note.',
        reserved: 'That combination is for copy, paste or undo and cannot be used.',
        conflict: (otherName) => `That combination is already used by “${otherName}”.`,
      },
    },
  },
  noteList: {
    untitled: 'Untitled',
    options: 'Note options',
    moreOptions: 'More note options',
    moveToFolder: 'Move to folder',
    noFolder: 'No folder',
    unnamedFolder: 'Unnamed folder',
    deleteNote: 'Delete note',
  },
  folderDialogs: {
    nameField: 'Name',
    emptyName: 'Write a name for the folder.',
    notFound: 'That folder no longer exists.',
    createTitle: 'Create folder',
    create: 'Create',
    renameTitle: 'Rename folder',
    save: 'Save',
    deleteTitle: 'Delete this folder?',
    deleteConfirm: 'Delete',
    deleteMessage: folderDeleteMessage,
  },
}
