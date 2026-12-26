import { Capacitor, registerPlugin } from '@capacitor/core'
import type { PluginListenerHandle } from '@capacitor/core'
import { useEffect, useRef, useState } from 'react'
import { createSharedNote } from './receive'
import type { SharedContent } from './receive'

type SharedContentPlugin = {
  take: () => Promise<{ empty: true } | ({ empty: false } & SharedContent)>
  addListener: (event: 'received', listener: () => void) => Promise<PluginListenerHandle>
}

const plugin = registerPlugin<SharedContentPlugin>('SharedContent')

// Takes one thing at a time until none is waiting. Each is taken only once, so two calls at the
// same time cannot make two notes of the same thing.
async function takeAll(onResult: (noteId: string | null, failed: number) => void) {
  for (;;) {
    const shared = await plugin.take()
    if (shared.empty) return
    const { noteId, failed } = await createSharedNote(shared)
    onResult(noteId, failed)
  }
}

// Turns what other apps share into notes, while the app is open and unlocked. Only Android has it.
// Returns how many files could not be read, and how to put that notice away.
export function useReceiveShared(onNote: (noteId: string) => void): [number, () => void] {
  const [failed, setFailed] = useState(0)
  const latest = useRef(onNote)
  useEffect(() => {
    latest.current = onNote
  })

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return
    const receive = () =>
      void takeAll((noteId, lost) => {
        if (lost > 0) setFailed(lost)
        if (noteId !== null) latest.current(noteId)
      }).catch(() => {})
    const listener = plugin.addListener('received', receive)
    receive()
    return () => void listener.then((handle) => handle.remove())
  }, [])

  return [failed, () => setFailed(0)]
}
