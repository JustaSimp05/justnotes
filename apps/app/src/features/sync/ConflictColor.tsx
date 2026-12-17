import { ACCENT_HUES } from '../colors/conflictColor'
import { useConflictColor } from '../colors/useConflictColor'
import { getFolderColor } from '../folders/folderStyle'
import { useFolders } from '../folders/useFolders'
import { useSetting } from '../settings/useSettings'

// Keeps the color of the conflicts from being mistaken for a color of the user. It shows nothing.
export function ConflictColor() {
  const folders = useFolders()
  const [accent] = useSetting('accent')
  useConflictColor(
    (folders ?? []).map((folder) => getFolderColor(folder).hex),
    ACCENT_HUES[accent],
  )
  return null
}
