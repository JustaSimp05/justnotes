import { describe, expect, it } from 'vitest'
import { buildFolderTree, descendantIds } from './folderTree'
import type { FolderNode } from './folderTree'
import type { Folder } from './types'

type Shape = { name: string; children: Shape[] }

function folder(id: string, name: string, parentId: string | null = null): Folder {
  return { id, name, parentId, createdAt: 1000, updatedAt: 1000, deletedAt: null }
}

function shape(nodes: FolderNode[]): Shape[] {
  return nodes.map((node) => ({ name: node.folder.name, children: shape(node.children) }))
}

describe('buildFolderTree', () => {
  it('returns an empty tree when there are no folders', () => {
    expect(buildFolderTree([])).toEqual([])
  })

  it('puts folders without a parent at the top level, sorted by name', () => {
    const tree = buildFolderTree([
      folder('c', 'Charlie'),
      folder('b', 'Beta'),
      folder('a', 'alpha'),
    ])
    expect(shape(tree).map((node) => node.name)).toEqual(['alpha', 'Beta', 'Charlie'])
  })

  it('nests subfolders under their parent, sorted by name', () => {
    const tree = buildFolderTree([
      folder('w', 'Work'),
      folder('z', 'Zeta', 'w'),
      folder('a', 'Alpha', 'w'),
      folder('h', 'Home'),
    ])
    expect(shape(tree)).toEqual([
      { name: 'Home', children: [] },
      {
        name: 'Work',
        children: [
          { name: 'Alpha', children: [] },
          { name: 'Zeta', children: [] },
        ],
      },
    ])
  })

  it('supports several levels', () => {
    const tree = buildFolderTree([folder('c', 'C', 'b'), folder('a', 'A'), folder('b', 'B', 'a')])
    expect(shape(tree)).toEqual([
      { name: 'A', children: [{ name: 'B', children: [{ name: 'C', children: [] }] }] },
    ])
  })

  it('shows a folder at the top level when its parent is not in the list', () => {
    const tree = buildFolderTree([folder('x', 'Lost', 'missing'), folder('a', 'Alpha')])
    expect(shape(tree).map((node) => node.name)).toEqual(['Alpha', 'Lost'])
  })

  it('does not lose folders that are caught in a loop', () => {
    const tree = buildFolderTree([folder('a', 'A', 'b'), folder('b', 'B', 'a')])
    expect(shape(tree)).toEqual([{ name: 'A', children: [{ name: 'B', children: [] }] }])
  })

  it('does not modify the list it receives', () => {
    const folders = [folder('b', 'Beta'), folder('a', 'Alpha')]
    buildFolderTree(folders)
    expect(folders.map((item) => item.id)).toEqual(['b', 'a'])
  })
})

describe('descendantIds', () => {
  const at = (id: string, parentId: string | null): Folder => ({
    id,
    name: id,
    parentId,
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
  })

  it('finds every folder inside, at any depth, and not the folder itself', () => {
    const folders = [at('a', null), at('b', 'a'), at('c', 'b'), at('d', 'a'), at('x', null)]
    expect(descendantIds(folders, 'a').sort()).toEqual(['b', 'c', 'd'])
    expect(descendantIds(folders, 'c')).toEqual([])
  })

  it('does not loop when damaged data points a folder to itself or in a circle', () => {
    expect(descendantIds([at('a', 'b'), at('b', 'a')], 'a')).toEqual(['b'])
    expect(descendantIds([at('a', 'a')], 'a')).toEqual([])
  })
})
