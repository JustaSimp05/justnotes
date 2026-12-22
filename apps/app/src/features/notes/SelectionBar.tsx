import { useState } from 'react'
import { useBackAction } from '../../components/back/useBackAction'
import { Button } from '../../components/ui/Button'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'

export type SelectionBarLabels = {
  selectedCount: (count: number) => string
  selectAll: string
  cancelSelection: string
  moveToFolder: string
  linkSubject: string
  deleteNote: string
}

// What can be done with the notes that are selected, above the list.
export function SelectionBar({
  count,
  labels,
  folders,
  onSelectAll,
  onCancel,
  onMove,
  onLinkSubject,
  onDelete,
}: {
  count: number
  labels: SelectionBarLabels
  // Where the notes can be moved: the folders, and no folder.
  folders: { id: string | null; name: string }[]
  onSelectAll: () => void
  onCancel: () => void
  onMove: (folderId: string | null) => void
  // Without it there is no button for the subject.
  onLinkSubject?: () => void
  onDelete: () => void
}) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  useBackAction(true, onCancel)
  const none = count === 0
  const items: MenuItem[] = folders.map((folder) => ({
    id: folder.id ?? 'no-folder',
    label: folder.name,
    onSelect: () => onMove(folder.id),
  }))

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line p-2">
      <p role="status" className="text-sm font-medium">
        {labels.selectedCount(count)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onSelectAll}>
          {labels.selectAll}
        </Button>
        <Button
          variant="secondary"
          disabled={none}
          aria-haspopup="menu"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            setMenu({ x: rect.left, y: rect.bottom + 4 })
          }}
        >
          {labels.moveToFolder}
        </Button>
        {onLinkSubject ? (
          <Button variant="secondary" disabled={none} onClick={onLinkSubject}>
            {labels.linkSubject}
          </Button>
        ) : null}
        <Button variant="secondary" disabled={none} onClick={onDelete}>
          {labels.deleteNote}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {labels.cancelSelection}
        </Button>
      </div>
      <ContextMenu
        open={menu !== null}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        items={items}
        label={labels.moveToFolder}
        onClose={() => setMenu(null)}
      />
    </div>
  )
}
