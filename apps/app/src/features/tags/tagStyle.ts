import { getFolderColor } from '../folders/folderStyle'
import type { Tag } from './types'

// The color of a tag as "#rrggbb": the one the user chose, or one picked from its id, in the same
// way as for folders, so a tag always has a color that stays the same.
export function getTagColor(tag: Pick<Tag, 'id' | 'color'>): string {
  return getFolderColor(tag).hex
}
