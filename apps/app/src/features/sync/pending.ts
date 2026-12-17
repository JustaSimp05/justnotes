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
  await db.pending.put({
    kind,
    id,
    version: (before?.version ?? 0) + 1,
    queuedAt: now,
    // A thing that is held because of a conflict stays held when it changes again.
    ...(before?.held ? { held: true } : {}),
  })
}

function byAge(a: PendingChange, b: PendingChange): number {
  return a.queuedAt - b.queuedAt || a.version - b.version
}

export async function listPending(): Promise<PendingChange[]> {
  return (await db.pending.toArray()).sort(byAge)
}

// What can be sent now: everything that is not held by a conflict.
export async function listReady(): Promise<PendingChange[]> {
  return (await listPending()).filter((change) => !change.held)
}

// Keeps a change from being sent because the server has another version. It stays on the list.
export async function holdChange(kind: ChangeKind, id: string): Promise<void> {
  await db.pending.update([kind, id], { held: true })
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
