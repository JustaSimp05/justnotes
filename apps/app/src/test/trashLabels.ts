import type { TrashLabels } from '../features/trash/TrashDialog'

// Labels for tests.
export const trashLabels: TrashLabels = {
  title: 'Trash',
  hint: 'Deleted notes can be restored with their pictures.',
  empty: 'The trash is empty',
  untitled: 'Untitled',
  lockedNote: 'Note in a locked folder',
  deletedOn: (date) => `Deleted ${date}`,
  restore: 'Restore',
  close: 'Close',
}
