import { db } from '../notes/db'
import { clearSent, holdChange, listReady } from './pending'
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

// Sends what changed on this device. It never overwrites the work of another device: if the server
// has a version this device did not know, that thing is held back (nothing is written, nothing is
// lost) and the rest goes on. A thing is only forgotten after the server says it has it.
export async function pushPending(remote: RemoteStore, device: DeviceInfo): Promise<PushSummary> {
  const summary: PushSummary = { saved: 0, conflicts: 0, stopped: null }
  for (const change of await listReady()) {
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
      await holdChange(change.kind, change.id)
      summary.conflicts += 1
      continue
    }
    // The new revision and the end of the wait are saved together.
    await db.transaction('rw', db.serverRevisions, db.pending, async () => {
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
