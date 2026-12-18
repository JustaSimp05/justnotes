import { useLiveQuery } from 'dexie-react-hooks'
import { listVersionHistory } from './operations'
import type { VersionEntry } from './versionHistory'

// The versions that ran on this device, the newest first. Undefined while they are being read.
export function useVersionHistory(): VersionEntry[] | undefined {
  return useLiveQuery(() => listVersionHistory())
}
