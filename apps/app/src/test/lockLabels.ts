import type { LockScreenLabels } from '../features/lock/LockScreen'

// The texts of the lock screen in English, for the tests.
export const lockLabels: LockScreenLabels = {
  title: 'JustNotes is locked',
  description: 'Type your PIN to open your notes.',
  pin: 'PIN',
  unlock: 'Unlock',
  wrong: 'Wrong PIN.',
  waiting: (seconds) => `Too many tries. Wait ${seconds} s.`,
  biometric: { use: 'Use fingerprint', reason: 'Unlock JustNotes', cancel: 'Use PIN' },
}
