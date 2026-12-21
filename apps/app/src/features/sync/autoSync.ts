import { liveQuery } from 'dexie'
import type { AccountStore } from '../account/accountStore'
import { db } from '../notes/db'
import type { SyncEngine } from './engine'

export const SYNC_INTERVAL_MS = 5 * 60 * 1000
// While the changes of other devices are heard right away, the timer is only a safety net for a
// message that got lost, so it can wait longer and the phone and the network are left in peace.
export const SYNC_LIVE_INTERVAL_MS = 15 * 60 * 1000
// A little wait after a change, so a note is not sent at every key.
export const SYNC_DEBOUNCE_MS = 3000
// How long to wait before trying again when there was no connection (or the round failed): it
// starts short, so the sync resumes soon after the internet is back, and grows up to a minute, so
// a long time without internet does not keep the phone busy. The last value is kept.
export const RETRY_STEPS_MS = [5000, 10000, 20000, 40000, 60000]

export type AutoSyncOptions = {
  account: AccountStore
  intervalMs?: number
  // How long to wait between the rounds of the timer while `isLive` says the changes of other
  // devices are heard in real time.
  liveIntervalMs?: number
  isLive?: () => boolean
  now?: () => number
  debounceMs?: number
  // The waits between the tries after a round that could not go through.
  retryStepsMs?: readonly number[]
  win?: Window
  doc?: Document
}

// Starts the rounds of sync by themselves: when the app opens, when the user signs in, when the
// internet comes back, when the app is shown again, every few minutes, and a moment after a
// change on this device. When a round ends without a connection (or with an error) it is tried
// again by itself, soon at first and then less often, because the signal that the internet is
// back does not always arrive on a phone. Returns a function that stops all of it.
export function startAutoSync(
  engine: SyncEngine,
  {
    account,
    intervalMs = SYNC_INTERVAL_MS,
    liveIntervalMs = SYNC_LIVE_INTERVAL_MS,
    isLive = () => false,
    now = Date.now,
    debounceMs = SYNC_DEBOUNCE_MS,
    retryStepsMs = RETRY_STEPS_MS,
    win = window,
    doc = document,
  }: AutoSyncOptions,
): () => void {
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let attempts = 0
  let stopped = false

  // After a round: if it could not go through, try again later; if it did, start over.
  function afterRound() {
    if (stopped) return
    const { status } = engine.getSnapshot()
    if (status !== 'offline' && status !== 'error') {
      attempts = 0
      clearTimeout(retryTimer)
      retryTimer = undefined
      return
    }
    if (retryTimer !== undefined) return
    const wait = retryStepsMs[Math.min(attempts, retryStepsMs.length - 1)]
    attempts += 1
    retryTimer = setTimeout(() => {
      retryTimer = undefined
      // A hidden app does not try: it does when it is shown again.
      if (doc.visibilityState !== 'hidden') run()
    }, wait)
  }

  // When the last round was started, for the timer to tell whether it is time for another.
  let lastRun = now()
  const run = () => {
    lastRun = now()
    void engine.syncNow().then(afterRound)
  }

  const stopAccount = account.subscribe(() => {
    if (account.getSnapshot().status === 'signedIn') run()
  })

  const onOnline = () => run()
  win.addEventListener('online', onOnline)

  const onVisible = () => {
    if (doc.visibilityState === 'visible') run()
  }
  doc.addEventListener('visibilitychange', onVisible)

  const interval = setInterval(() => {
    if (doc.visibilityState === 'hidden') return
    // Heard in real time: the timer only has to be there for what could have been missed.
    if (isLive() && now() - lastRun < liveIntervalMs) return
    run()
  }, intervalMs)

  // A change on this device is on the list of pending changes. Only what can be sent counts, so
  // what is held back by a conflict does not start a round again and again.
  let timer: ReturnType<typeof setTimeout> | undefined
  const subscription = liveQuery(() => db.pending.toArray()).subscribe({
    next(pending) {
      if (!pending.some((change) => !change.held)) return
      clearTimeout(timer)
      timer = setTimeout(run, debounceMs)
    },
    error() {
      // Nothing to do: the rounds of the timer still run.
    },
  })

  run()

  return () => {
    stopped = true
    clearTimeout(retryTimer)
    stopAccount()
    win.removeEventListener('online', onOnline)
    doc.removeEventListener('visibilitychange', onVisible)
    clearInterval(interval)
    clearTimeout(timer)
    subscription.unsubscribe()
  }
}
