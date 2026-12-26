import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import type { AccountStore } from '../account/accountStore'
import type { SyncEngine } from './engine'
import { pullGroupOfTable } from './pull'
import type { PullGroup } from './pull'

// Something that says "something changed in the account" while the app is open.
export type ChangeFeed = {
  // Starts listening. `onChange` is called when a note, a folder or a picture of the account
  // changes, with the table that changed, and again without it when the connection comes back
  // (changes may have been missed in any table meanwhile). `onConnection` says whether the feed is
  // connected right now. Returns a function that stops listening.
  listen: (
    onChange: (table?: string) => void,
    onConnection?: (connected: boolean) => void,
  ) => () => void
}

const TABLES = [
  'notes',
  'folders',
  'images',
  'purged_notes',
  'pins',
  'note_subjects',
  'note_versions',
  'attachments',
  'tags',
  'schedules',
  'schedule_subjects',
] as const

// The feed of Supabase Realtime. It only knocks: what changed is asked for in the usual way, so
// the rules about revisions and conflicts stay in one place. The messages follow the security
// rules of each table, so only the rows of the signed-in user are heard.
export function createSupabaseChangeFeed(client: SupabaseClient): ChangeFeed {
  return {
    listen(onChange, onConnection) {
      let stopped = false
      let channel: RealtimeChannel | null = null

      void (async () => {
        try {
          // The messages follow the security rules, so the connection has to carry the token of
          // the user. When the app opens with a session that was saved, the client has not read
          // it yet and the connection would go with the public key, which hears nothing.
          const { data } = await client.auth.getSession()
          if (data.session) await client.realtime.setAuth(data.session.access_token)
        } catch {
          // Without it the timer still brings the changes, only later.
        }
        if (stopped) return

        let next = client.channel('justnotes-changes')
        for (const table of TABLES) {
          next = next.on('postgres_changes', { event: '*', schema: 'public', table }, () =>
            onChange(table),
          )
        }
        let connectedBefore = false
        next.subscribe((status) => {
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.warn(`Real time changes are not available right now (${status}).`)
          }
          // The timer of the sync only waits longer while the feed is really connected.
          onConnection?.(status === 'SUBSCRIBED')
          if (status !== 'SUBSCRIBED') return
          // The first time the round that starts the app already looks for changes.
          if (connectedBefore) onChange()
          connectedBefore = true
        })
        channel = next
      })()

      return () => {
        stopped = true
        if (channel) void client.removeChannel(channel)
        onConnection?.(false)
      }
    },
  }
}

export const REALTIME_DEBOUNCE_MS = 1000

export type RealtimeOptions = {
  account: AccountStore
  feed: ChangeFeed
  debounceMs?: number
  // Told whether the feed is connected, or not any more.
  onConnection?: (connected: boolean) => void
}

// Keeps a round of sync coming a moment after the account changes somewhere else, while somebody
// is signed in. The rounds of the timer and the rest of the automatic sync keep running, so if
// the connection of the feed fails nothing is lost: it is only slower. Returns a stop function.
export function startRealtime(
  engine: SyncEngine,
  { account, feed, debounceMs = REALTIME_DEBOUNCE_MS, onConnection }: RealtimeOptions,
): () => void {
  let stopListening: (() => void) | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  // What the next round has to ask for: everything ('all') or the parts that were heard.
  let heard: 'all' | Set<PullGroup> = new Set()

  // Several changes together (a note and its pictures) make one round, which asks only for the
  // parts that changed. A knock that does not say where (the connection came back), or from a table
  // that is not known, asks for everything.
  const knock = (table?: string) => {
    const group = table === undefined ? null : pullGroupOfTable(table)
    if (group === null) heard = 'all'
    else if (heard !== 'all') heard.add(group)
    clearTimeout(timer)
    timer = setTimeout(() => {
      const scope = heard
      heard = new Set()
      void (scope === 'all' ? engine.syncNow() : engine.syncNow(scope))
    }, debounceMs)
  }

  function follow() {
    const signedIn = account.getSnapshot().status === 'signedIn'
    if (signedIn && stopListening === null) {
      stopListening = feed.listen(knock, onConnection)
    } else if (!signedIn && stopListening !== null) {
      stopListening()
      stopListening = null
      clearTimeout(timer)
      heard = new Set()
      onConnection?.(false)
    }
  }

  const stopAccount = account.subscribe(follow)
  follow()

  return () => {
    stopAccount()
    stopListening?.()
    stopListening = null
    clearTimeout(timer)
    onConnection?.(false)
  }
}
