import { useMemo } from 'react'
import { flattenFolderTree } from './folderOptions'
import type { FolderOption } from './folderOptions'
import { useFolderTree } from './useFolders'

export function useFolderOptions(): FolderOption[] {
  const tree = useFolderTree()
  return useMemo(() => flattenFolderTree(tree), [tree])
}
