import type { ConflictDialogLabels } from '../features/sync/ConflictDialog'

// Labels for tests.
export const conflictDialogLabels: ConflictDialogLabels = {
  noteTitle: 'Resolve the note',
  folderTitle: 'Resolve the folder',
  noteIntro: 'This note changed on two devices.',
  folderIntro: 'This folder changed on two devices.',
  mine: 'This version',
  theirs: (device) => `Other version (${device})`,
  unknownDevice: 'another device',
  edited: (when) => `Edited: ${when}`,
  untitled: 'Untitled',
  noText: 'No text',
  unnamedFolder: 'Unnamed folder',
  deleted: 'Deleted',
  keepMine: 'Keep this one',
  keepMineHint: 'The other version is discarded.',
  keepTheirs: 'Keep the other one',
  keepTheirsHint: 'This version is replaced by the other.',
  keepBoth: 'Keep both',
  keepBothHint: 'The other version becomes a new note.',
  copyTitle: (title) => `${title} (copy)`,
  editHint: 'To edit yours, close this window.',
  close: 'Close',
}

export const conflictLabels = {
  banner: (count: number) => `Items in conflict: ${count}`,
  editorNotice: 'Changed on another device',
  resolve: 'Resolve',
  dialog: conflictDialogLabels,
}
