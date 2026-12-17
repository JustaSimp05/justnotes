import { isHexColor } from '../colors/colors'
import type { Folder } from './types'

export type FolderColor = {
  key: string
  hex: string
}

const GRAY: FolderColor = { key: 'gray', hex: '#6b7280' }

// The colors a folder gets by itself when none was chosen, and the names that the folders had
// before the user could choose any color (those are still read, and shown as the same color).
// Yellow is left out on purpose: it is reserved for sync conflicts.
export const FOLDER_COLORS: FolderColor[] = [
  { key: 'red', hex: '#dc2626' },
  { key: 'orange', hex: '#ea580c' },
  { key: 'green', hex: '#16a34a' },
  { key: 'teal', hex: '#0d9488' },
  { key: 'blue', hex: '#2563eb' },
  { key: 'violet', hex: '#7c3aed' },
  { key: 'pink', hex: '#db2777' },
  GRAY,
]

function hashText(text: string): number {
  let hash = 0
  for (let index = 0; index < text.length; index++) {
    hash = (hash * 31 + text.charCodeAt(index)) >>> 0
  }
  return hash
}

// The chosen color (any hex, or one of the old names), or a stable one picked from the folder id
// when none was chosen. For a hex the key is the hex itself.
export function getFolderColor(folder: Pick<Folder, 'id' | 'color'>): FolderColor {
  if (isHexColor(folder.color)) return { key: folder.color, hex: folder.color }
  const chosen = FOLDER_COLORS.find((option) => option.key === folder.color)
  if (chosen) return chosen
  return FOLDER_COLORS[hashText(folder.id) % FOLDER_COLORS.length] ?? GRAY
}

// The letter shown on the folder: its first character, or a dot when it has no name yet.
export function getFolderInitial(name: string): string {
  const first = Array.from(name.trim())[0]
  return first ? first.toLocaleUpperCase() : '•'
}
