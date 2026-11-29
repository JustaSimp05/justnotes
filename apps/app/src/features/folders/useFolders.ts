import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { buildFolderTree } from './folderTree'
import type { FolderNode } from './folderTree'
import { listFolders } from './storage'
import type { Folder } from './types'

export function useFolders(): Folder[] | undefined {
  return useLiveQuery(() => listFolders())
}

export function useFolderTree(): FolderNode[] {
  const folders = useFolders()
  return useMemo(() => buildFolderTree(folders ?? []), [folders])
}
