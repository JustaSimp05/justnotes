import type { FolderNode } from './folderTree'
import type { Folder } from './types'

export type FolderOption = {
  folder: Folder
  depth: number
  // Names of the folder and its ancestors, for example "Work / Projects".
  path: string
}

export function flattenFolderTree(nodes: FolderNode[]): FolderOption[] {
  const options: FolderOption[] = []

  function walk(list: FolderNode[], depth: number, parentPath: string): void {
    for (const node of list) {
      const path = parentPath === '' ? node.folder.name : `${parentPath} / ${node.folder.name}`
      options.push({ folder: node.folder, depth, path })
      walk(node.children, depth + 1, path)
    }
  }

  walk(nodes, 0, '')
  return options
}
