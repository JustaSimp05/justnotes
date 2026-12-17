import { useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { ColorPicker } from '../colors/ColorPicker'
import type { ColorPickerLabels } from '../colors/ColorPicker'
import { readableTextColor } from '../colors/colors'
import { getFolderColor, getFolderInitial } from './folderStyle'
import type { Folder } from './types'

export type FolderColorDialogProps = {
  folder: Folder
  title: string
  doneLabel: string
  pickerLabels: ColorPickerLabels
  // The colors chosen lately, the last one first.
  recent: readonly string[]
  // A color was chosen. It is called when a choice is finished, not on every step of a drag.
  onChoose: (hex: string) => void
  onClose: () => void
}

// The window where the user chooses any color for a folder. It shows the tile the way it will look.
export function FolderColorDialog({
  folder,
  title,
  doneLabel,
  pickerLabels,
  recent,
  onChoose,
  onClose,
}: FolderColorDialogProps) {
  const [color, setColor] = useState(() => getFolderColor(folder).hex)
  // The last color that was handed over, so closing does not lose a change that was not finished.
  const chosen = useRef(color)

  function choose(hex: string) {
    chosen.current = hex
    onChoose(hex)
  }

  function close() {
    if (chosen.current !== color) choose(color)
    onClose()
  }

  return (
    <Modal open onClose={close} title={title} footer={<Button onClick={close}>{doneLabel}</Button>}>
      <div className="flex flex-col items-center gap-4">
        <span
          aria-hidden="true"
          style={{ backgroundColor: color, color: readableTextColor(color) }}
          className="flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-semibold"
        >
          {getFolderInitial(folder.name)}
        </span>
        <ColorPicker
          value={color}
          labels={pickerLabels}
          recent={recent}
          onChange={setColor}
          onCommit={choose}
        />
      </div>
    </Modal>
  )
}
