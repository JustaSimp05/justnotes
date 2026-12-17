// How long a deleted note stays in the trash before it is deleted for good.
export const TRASH_DAYS = 30

const DAY = 24 * 60 * 60 * 1000

// When a note that was put in the trash at `deletedAt` is deleted for good, in milliseconds.
export function expiresAt(deletedAt: number): number {
  return deletedAt + TRASH_DAYS * DAY
}

// Whole days left before it goes, never below 0 (0 means it goes today).
export function daysLeft(deletedAt: number, now: number): number {
  return Math.max(0, Math.ceil((expiresAt(deletedAt) - now) / DAY))
}
