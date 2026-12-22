import type { AccountStore } from '../account/accountStore'
import { db } from '../notes/db'
import {
  declineAccount,
  getLinkGate,
  linkAccount,
  queueExistingPictures,
  queueExistingSchedules,
} from './link'
import { pullChanges } from './pull'
import type { PullGroup } from './pull'
import { pushPending } from './push'
import type { RemoteStore } from './remote'
import type { DeviceInfo } from './rows'

export type SyncStatus =
  // Nothing to do: no account, or the app has no service of accounts.
  | 'off'
  // Everything is in step as of the last time.
  | 'idle'
  | 'syncing'
  // No connection. It is tried again by itself.
  | 'offline'
  // The session is not valid any more: the user has to sign in again.
  | 'auth'
  | 'error'
  // The device has notes of another account: the user has to say whether to send them.
  | 'needs-choice'
  // The user said not to send the notes of this device to this account.
  | 'declined'

export type SyncSnapshot = {
  status: SyncStatus
  // When the last round ended well, in milliseconds, or null if none did since the app opened.
  lastSyncAt: number | null
  // How many notes and folders are held back because they changed on two devices.
  held: number
}

export type SyncEngine = {
  getSnapshot: () => SyncSnapshot
  subscribe: (listener: () => void) => () => void
  // Syncs now. If a round is already running, one more follows it, so nothing is missed. Without
  // `scope` everything is asked for; with it, only those parts of the account are (what was sent
  // from here always goes).
  syncNow: (scope?: ReadonlySet<PullGroup>) => Promise<void>
  // The user agrees to send the notes of this device to the account they signed in with.
  acceptLink: () => Promise<void>
  // The user does not want that.
  declineLink: () => Promise<void>
}

export type EngineOptions = {
  account: AccountStore
  // The server, or null when this build has none.
  getRemote: () => RemoteStore | null
  getDevice: () => Promise<DeviceInfo>
  isOnline?: () => boolean
  now?: () => number
}

async function countHeld(): Promise<number> {
  return (await db.pending.toArray()).filter((change) => change.held).length
}

export function createSyncEngine({
  account,
  getRemote,
  getDevice,
  isOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine),
  now = Date.now,
}: EngineOptions): SyncEngine {
  let snapshot: SyncSnapshot = { status: 'off', lastSyncAt: null, held: 0 }
  const listeners = new Set<() => void>()

  function update(next: Partial<SyncSnapshot>) {
    const merged = { ...snapshot, ...next }
    if (
      merged.status === snapshot.status &&
      merged.lastSyncAt === snapshot.lastSyncAt &&
      merged.held === snapshot.held
    ) {
      return
    }
    snapshot = merged
    listeners.forEach((listener) => listener())
  }

  async function cycle(scope?: ReadonlySet<PullGroup>): Promise<void> {
    const { status, email } = account.getSnapshot()
    const remote = getRemote()
    if (status !== 'signedIn' || email === null || remote === null) {
      update({ status: 'off', held: await countHeld() })
      return
    }

    const userId = account.getUserId()
    let gate = await getLinkGate(email, userId)
    // Nobody was linked to this device before, so its notes go to this account.
    if (gate === 'first-time') {
      await linkAccount(email, now(), userId)
      gate = 'ready'
    }
    if (gate === 'choose') return update({ status: 'needs-choice', held: await countHeld() })
    if (gate === 'declined') return update({ status: 'declined', held: await countHeld() })

    if (!isOnline()) return update({ status: 'offline', held: await countHeld() })

    update({ status: 'syncing' })
    // Pictures saved before they could sync are written down once, so they are sent too.
    await queueExistingPictures(now())
    // The same for the schedules made before they could sync.
    await queueExistingSchedules(now())
    const device = await getDevice()
    // Sending goes first, so a change made here is not held up by what comes in.
    const pushed = await pushPending(remote, device)
    const pulled = pushed.stopped === null ? await pullChanges(remote, scope) : null
    const stopped = pushed.stopped ?? pulled?.stopped ?? null
    const held = await countHeld()
    if (stopped === null) return update({ status: 'idle', lastSyncAt: now(), held })
    update({ status: stopped, held })
  }

  let running: Promise<void> | null = null
  // What the next round has to ask for: everything ('all'), some parts, or nothing is waiting.
  let queued: 'all' | Set<PullGroup> | null = null

  function queue(scope?: ReadonlySet<PullGroup>) {
    if (scope === undefined || queued === 'all') {
      queued = 'all'
    } else {
      queued = new Set([...(queued ?? []), ...scope])
    }
  }

  function syncNow(scope?: ReadonlySet<PullGroup>): Promise<void> {
    queue(scope)
    if (running) return running
    running = (async () => {
      try {
        while (queued !== null) {
          const wanted = queued === 'all' ? undefined : queued
          queued = null
          try {
            await cycle(wanted)
          } catch {
            // Whatever went wrong, nothing is lost: changes wait on the list for the next round.
            update({ status: 'error' })
          }
        }
      } finally {
        running = null
      }
    })()
    return running
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    syncNow,
    async acceptLink() {
      const { email } = account.getSnapshot()
      if (email === null) return
      await linkAccount(email, now(), account.getUserId())
      await syncNow()
    },
    async declineLink() {
      const { email } = account.getSnapshot()
      if (email === null) return
      await declineAccount(email, account.getUserId())
      await syncNow()
    },
  }
}
