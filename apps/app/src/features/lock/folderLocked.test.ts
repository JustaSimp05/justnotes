import { describe, expect, it } from 'vitest'
import { folderLockState, hiddenFolderIds } from './folderLocked'
import type { FolderLockSnapshot } from './folderLockStore'
import { NO_ATTEMPTS } from './lockout'

const pin = { salt: 'a', hash: 'b', iterations: 1 }
const config = { pin, attempts: NO_ATTEMPTS }

function snapshot(locked: string[], open: string[] = []): FolderLockSnapshot {
  const locks: FolderLockSnapshot['locks'] = Object.fromEntries(
    [...locked, ...open].map((id) => [id, config]),
  )
  return { locks, unlocked: new Set(open) }
}

describe('folderLockState', () => {
  it('is none for a folder with no PIN', () => {
    expect(folderLockState(snapshot([]), 'work')).toBe('none')
  })

  it('is locked for a folder with a PIN that was not given', () => {
    expect(folderLockState(snapshot(['work']), 'work')).toBe('locked')
  })

  it('is unlocked once the PIN was given', () => {
    expect(folderLockState(snapshot([], ['work']), 'work')).toBe('unlocked')
  })

  it('does not count an open folder that has no PIN any more', () => {
    expect(folderLockState({ locks: {}, unlocked: new Set(['work']) }, 'work')).toBe('none')
  })
})

describe('hiddenFolderIds', () => {
  const folders = [
    { id: 'work', parentId: null },
    { id: 'ideas', parentId: null },
    { id: 'inside', parentId: 'work' },
    { id: 'deep', parentId: 'inside' },
  ]

  it('hides nothing when no folder is locked', () => {
    expect(hiddenFolderIds(folders, snapshot([]))).toEqual(new Set())
  })

  it('hides the locked folder and everything inside it, at any depth', () => {
    expect(hiddenFolderIds(folders, snapshot(['work']))).toEqual(
      new Set(['work', 'inside', 'deep']),
    )
  })

  it('does not hide the folders next to it, or the one above', () => {
    expect(hiddenFolderIds(folders, snapshot(['inside']))).toEqual(new Set(['inside', 'deep']))
  })

  it('shows an open folder and what is inside it', () => {
    expect(hiddenFolderIds(folders, snapshot([], ['work']))).toEqual(new Set())
  })

  it('does not loop forever when the folders point at each other', () => {
    const loop = [
      { id: 'a', parentId: 'b' },
      { id: 'b', parentId: 'a' },
    ]
    expect(hiddenFolderIds(loop, snapshot([]))).toEqual(new Set())
    expect(hiddenFolderIds(loop, snapshot(['a']))).toEqual(new Set(['a', 'b']))
  })
})
