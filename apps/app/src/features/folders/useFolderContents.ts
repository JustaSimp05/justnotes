import { useLiveQuery } from 'dexie-react-hooks'
import { countFolderContents } from './folderActions'
import type { FolderContents } from './folderActions'

export function useFolderContents(folderId: string | null): FolderContents | undefined {
  return useLiveQuery(async () => {
    if (folderId === null) return undefined
    return countFolderContents(folderId)
  }, [folderId])
}
