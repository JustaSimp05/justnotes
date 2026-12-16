import { db } from '../notes/db'
import type { ChangeKind, PendingChange } from './types'

// Writes down that a note or a folder changed. It has to run inside the transaction of the change
// itself (the tables of the change plus `db.pending`), so one is never saved without the other.
export async function recordChange(
  kind: ChangeKind,
  id: string,
  now: number = Date.now(),
): Promise<void> {
  const before = await db.pending.get([kind, id])
  await db.pending.put({ kind, id, version: (before?.version ?? 0) + 1, queuedAt: now })
}

export async function listPending(): Promise<PendingChange[]> {
  const all = await db.pending.toArray()
  return all.sort((a, b) => a.queuedAt - b.queuedAt || a.version - b.version)
}

// Forgets the changes that were sent. A thing that changed again after it was read keeps its
// place, because its version is not the one that was sent.
export async function clearSent(sent: PendingChange[]): Promise<void> {
  await db.transaction('rw', db.pending, async () => {
    for (const change of sent) {
      const current = await db.pending.get([change.kind, change.id])
      if (current && current.version === change.version) {
        await db.pending.delete([change.kind, change.id])
      }
    }
  })
}
