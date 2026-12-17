import { useLiveQuery } from 'dexie-react-hooks'
import { listTags } from './storage'
import type { Tag } from './types'

// The tags that exist, in alphabetical order. Undefined while they are being read.
export function useTags(): Tag[] | undefined {
  return useLiveQuery(() => listTags())
}
