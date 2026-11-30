import { describe, expect, it } from 'vitest'
import { flattenFolderTree } from './folderOptions'
import { buildFolderTree } from './folderTree'
import type { Folder } from './types'

function folder(id: string, name: string, parentId: string | null = null): Folder {
  return { id, name, parentId, createdAt: 1000, updatedAt: 1000, deletedAt: null }
}

describe('flattenFolderTree', () => {
  it('returns an empty list for an empty tree', () => {
    expect(flattenFolderTree([])).toEqual([])
  })

  it('lists folders depth first with their depth and path', () => {
    const tree = buildFolderTree([
      folder('w', 'Work'),
      folder('p', 'Projects', 'w'),
      folder('i', 'Ideas', 'p'),
      folder('h', 'Home'),
    ])
    const options = flattenFolderTree(tree)
    expect(options.map(({ depth, path }) => ({ depth, path }))).toEqual([
      { depth: 0, path: 'Home' },
      { depth: 0, path: 'Work' },
      { depth: 1, path: 'Work / Projects' },
      { depth: 2, path: 'Work / Projects / Ideas' },
    ])
  })

  it('keeps the sibling order of the tree', () => {
    const tree = buildFolderTree([
      folder('w', 'Work'),
      folder('z', 'Zeta', 'w'),
      folder('a', 'Alpha', 'w'),
    ])
    expect(flattenFolderTree(tree).map((option) => option.path)).toEqual([
      'Work',
      'Work / Alpha',
      'Work / Zeta',
    ])
  })

  it('gives access to the folder of each option', () => {
    const work = folder('w', 'Work')
    const [option] = flattenFolderTree(buildFolderTree([work]))
    expect(option?.folder).toEqual(work)
  })
})
