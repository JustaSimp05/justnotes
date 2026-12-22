import type { Folder } from './types'

export type FolderNode = {
  folder: Folder
  children: FolderNode[]
}

function byName(a: Folder, b: Folder): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
}

export function buildFolderTree(folders: Folder[]): FolderNode[] {
  const ids = new Set(folders.map((folder) => folder.id))
  const childrenOf = new Map<string | null, Folder[]>()
  for (const folder of folders) {
    // A folder whose parent is not in the list is shown at the top level.
    const key = folder.parentId !== null && ids.has(folder.parentId) ? folder.parentId : null
    const siblings = childrenOf.get(key) ?? []
    siblings.push(folder)
    childrenOf.set(key, siblings)
  }

  const seen = new Set<string>()
  function build(list: Folder[]): FolderNode[] {
    const nodes: FolderNode[] = []
    for (const folder of [...list].sort(byName)) {
      if (seen.has(folder.id)) continue
      seen.add(folder.id)
      nodes.push({ folder, children: build(childrenOf.get(folder.id) ?? []) })
    }
    return nodes
  }

  const tree = build(childrenOf.get(null) ?? [])
  // Folders caught in a loop (damaged data) cannot be reached from the top level. Show them anyway.
  const lost = folders.filter((folder) => !seen.has(folder.id))
  return [...tree, ...build(lost)]
}

// The ids of every folder inside `rootId`, at any depth (the folder itself is not included).
// A loop in damaged data does not make it run for ever.
export function descendantIds(folders: readonly Folder[], rootId: string): string[] {
  const childrenOf = new Map<string, string[]>()
  for (const folder of folders) {
    if (folder.parentId === null) continue
    const siblings = childrenOf.get(folder.parentId) ?? []
    siblings.push(folder.id)
    childrenOf.set(folder.parentId, siblings)
  }
  const found: string[] = []
  const seen = new Set<string>([rootId])
  const pending = [...(childrenOf.get(rootId) ?? [])]
  while (pending.length > 0) {
    const id = pending.shift() as string
    if (seen.has(id)) continue
    seen.add(id)
    found.push(id)
    pending.push(...(childrenOf.get(id) ?? []))
  }
  return found
}
