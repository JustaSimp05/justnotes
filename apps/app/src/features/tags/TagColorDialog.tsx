import { useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { ColorPicker } from '../colors/ColorPicker'
import type { ColorPickerLabels } from '../colors/ColorPicker'
import { getTagColor } from './tagStyle'
import type { Tag } from './types'

export type TagColorDialogProps = {
  tag: Tag
  title: string
  doneLabel: string
  pickerLabels: ColorPickerLabels
  // The colors chosen lately, the last one first.
  recent: readonly string[]
  // A color was chosen. It is called when a choice is finished, not on every step of a drag.
  onChoose: (hex: string) => void
  onClose: () => void
}

// The window where the user chooses any color for a tag, with the tag shown in it.
export function TagColorDialog({
  tag,
  title,
  doneLabel,
  pickerLabels,
  recent,
  onChoose,
  onClose,
}: TagColorDialogProps) {
  const [color, setColor] = useState(() => getTagColor(tag))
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
        <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm">
          <span
            aria-hidden="true"
            style={{ backgroundColor: color }}
            className="size-3 shrink-0 rounded-full"
          />
          <span dir="auto" className="truncate">
            {tag.name}
          </span>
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
