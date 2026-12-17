import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { listConflicts } from './conflicts'

export type ConflictIds = {
  notes: ReadonlySet<string>
  folders: ReadonlySet<string>
}

// The notes and folders that changed on two devices and wait for the user to decide.
export function useConflictIds(): ConflictIds {
  const conflicts = useLiveQuery(() => listConflicts())
  return useMemo(() => {
    const notes = new Set<string>()
    const folders = new Set<string>()
    for (const conflict of conflicts ?? []) {
      if (conflict.kind === 'note') notes.add(conflict.id)
      else folders.add(conflict.id)
    }
    return { notes, folders }
  }, [conflicts])
}
