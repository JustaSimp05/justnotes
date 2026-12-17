import { db } from '../notes/db'
import { recordFolderConflict, recordNoteConflict } from './conflicts'
import { clearSent, listPending } from './pending'
import { RemoteError } from './remote'
import type { RemoteStore } from './remote'
import { toFolderRow, toNoteRow } from './rows'
import type { DeviceInfo } from './rows'
import type { PendingChange } from './types'

export type PushStop =
  // No connection: it will be tried again later.
  | 'offline'
  // Not signed in, or the session is not valid.
  | 'auth'
  | 'error'

export type PushSummary = {
  // How many things are now on the server.
  saved: number
  // How many were held back because the server has another version.
  conflicts: number
  // Why it stopped before the end, or null when it went through everything.
  stopped: PushStop | null
}

function stopFor(error: unknown): PushStop {
  if (error instanceof RemoteError) return error.kind === 'server' ? 'error' : error.kind
  return 'error'
}

async function sendOne(remote: RemoteStore, device: DeviceInfo, change: PendingChange) {
  const known = await db.serverRevisions.get([change.kind, change.id])
  const base = known?.revision ?? 0
  if (change.kind === 'note') {
    const note = await db.notes.get(change.id)
    return note ? await remote.pushNote(toNoteRow(note, device), base) : null
  }
  const folder = await db.folders.get(change.id)
  return folder ? await remote.pushFolder(toFolderRow(folder, device), base) : null
}

// What can be sent now: everything that is not held by a conflict, plus what is held but whose
// other version was never kept (it is asked again, which writes nothing, to get that version).
async function listToSend(): Promise<PendingChange[]> {
  const kept = new Set((await db.conflicts.toArray()).map((c) => `${c.kind}:${c.id}`))
  return (await listPending()).filter(
    // Pictures wait on the list until their own way of being sent exists.
    (change) =>
      change.kind !== 'image' && (!change.held || !kept.has(`${change.kind}:${change.id}`)),
  )
}

// Sends what changed on this device. It never overwrites the work of another device: if the server
// has a version this device did not know, that thing is held back (nothing is written, nothing is
// lost) and the rest goes on. A thing is only forgotten after the server says it has it.
export async function pushPending(remote: RemoteStore, device: DeviceInfo): Promise<PushSummary> {
  const summary: PushSummary = { saved: 0, conflicts: 0, stopped: null }
  for (const change of await listToSend()) {
    let result
    try {
      result = await sendOne(remote, device, change)
    } catch (error) {
      // Nothing is lost: the change is still on the list and goes next time.
      summary.stopped = stopFor(error)
      return summary
    }
    if (result === null) {
      // The note or folder is not on this device any more, so there is nothing to send.
      await clearSent([change])
      continue
    }
    if (result.status === 'conflict') {
      // Both versions are kept: this device's stays as it is, and the server's is saved.
      if ('note' in result.remote) await recordNoteConflict(result.remote)
      else await recordFolderConflict(result.remote)
      summary.conflicts += 1
      continue
    }
    // The new revision and the end of the wait are saved together.
    await db.transaction('rw', db.serverRevisions, db.pending, db.conflicts, async () => {
      await db.conflicts.delete([change.kind, change.id])
      await db.serverRevisions.put({
        kind: change.kind,
        id: change.id,
        revision: result.remote.meta.revision,
      })
      await clearSent([change])
    })
    summary.saved += 1
  }
  return summary
}
