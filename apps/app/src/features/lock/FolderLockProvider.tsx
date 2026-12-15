import type { ReactNode } from 'react'
import { FolderLockContext } from './lockContext'
import type { FolderLockStore } from './folderLockStore'

// Gives the components other folder PINs, for example a folder with a PIN already set in tests.
export function FolderLockProvider({
  store,
  children,
}: {
  store: FolderLockStore
  children: ReactNode
}) {
  return <FolderLockContext.Provider value={store}>{children}</FolderLockContext.Provider>
}
