import type { TrashLabels } from '../features/trash/TrashDialog'

// Labels for tests.
export const trashLabels: TrashLabels = {
  title: 'Trash',
  hint: 'Deleted notes stay here for 30 days. You can restore them with their pictures.',
  empty: 'The trash is empty',
  untitled: 'Untitled',
  lockedNote: 'Note in a locked folder',
  deletedOn: (date) => `Deleted ${date}`,
  expires: (when) => `Deleted for good ${when}`,
  restore: 'Restore',
  close: 'Close',
  deleteForever: 'Delete forever',
  deleteForeverTitle: 'Delete this note forever?',
  deleteForeverMessage:
    'The note and its pictures will be deleted for good. This cannot be undone.',
  emptyTrash: 'Empty trash',
  emptyTrashTitle: 'Empty the trash?',
  emptyTrashMessage:
    'All the notes in the trash will be deleted for good, with their pictures. This cannot be undone.',
  cancel: 'Cancel',
}
