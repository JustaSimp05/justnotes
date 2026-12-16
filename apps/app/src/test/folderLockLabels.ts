import type { FolderLockLabels } from '../features/lock/FolderLockDialogs'

// The texts of the PIN of a folder in English, for the tests.
export const folderLockLabels: FolderLockLabels = {
  unlockTitle: (name) => `${name} is locked`,
  unlockDescription: 'Type the PIN of this folder to continue.',
  pin: 'PIN',
  unlock: 'Unlock',
  cancel: 'Cancel',
  wrong: 'Wrong PIN.',
  waiting: (seconds) => `Too many tries. Wait ${seconds} s.`,
  biometric: { use: 'Use fingerprint', reason: 'Open this folder', cancel: 'Use PIN' },
  setTitle: (name) => `Set a PIN for ${name}`,
  changeTitle: (name) => `Change the PIN of ${name}`,
  removeTitle: (name) => `Remove the PIN of ${name}`,
  current: 'Current PIN',
  new: 'New PIN',
  confirm: 'Repeat the PIN',
  hint: 'From 4 to 8 digits.',
  save: 'Save',
  confirmRemove: 'Remove',
  errors: {
    invalid: 'The PIN must have 4 to 8 digits.',
    mismatch: 'The PINs do not match.',
    wrong: 'That is not the current PIN.',
    waiting: (seconds) => `Too many tries. Wait ${seconds} s.`,
  },
  notice: 'The PIN hides the notes of this folder. It does not encrypt them.',
}
