// A note that is pinned: it goes to the top of its list. The pin is kept apart from the note on
// purpose, so pinning never changes the note (its text, its time of edit, its sync) and two
// devices can never fight about it.
export type Pin = {
  // The pinned note. A note has at most one pin.
  noteId: string
  // Where it goes among the pinned notes: the higher, the nearer the top. It can have decimals,
  // so a note can be put between two others without touching them.
  rank: number
  updatedAt: number
  // A pin that was taken off stays as a deleted one, so the other devices learn about it.
  deletedAt: number | null
}
