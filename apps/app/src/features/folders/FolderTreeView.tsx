import type { FolderNode } from './folderTree'

export type FolderTreeViewProps = {
  nodes: FolderNode[]
  // null means "all notes".
  selectedId: string | null
  onSelect: (folderId: string | null) => void
  label: string
  allNotesLabel: string
}

const itemStyles =
  'flex w-full items-center rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

type FolderItemsProps = {
  nodes: FolderNode[]
  selectedId: string | null
  onSelect: (folderId: string | null) => void
}

function FolderItems({ nodes, selectedId, onSelect }: FolderItemsProps) {
  return (
    <ul className="flex flex-col gap-0.5">
      {nodes.map(({ folder, children }) => {
        const selected = folder.id === selectedId
        return (
          <li key={folder.id}>
            <button
              type="button"
              aria-current={selected ? 'true' : undefined}
              onClick={() => onSelect(folder.id)}
              className={`${itemStyles} ${selected ? 'bg-accent-soft font-medium' : ''}`}
            >
              <span className="truncate">{folder.name}</span>
            </button>
            {children.length > 0 ? (
              <div className="ml-3 border-l border-line pl-1">
                <FolderItems nodes={children} selectedId={selectedId} onSelect={onSelect} />
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

export function FolderTreeView({
  nodes,
  selectedId,
  onSelect,
  label,
  allNotesLabel,
}: FolderTreeViewProps) {
  const allSelected = selectedId === null

  return (
    <nav aria-label={label} className="flex flex-col gap-0.5">
      <button
        type="button"
        aria-current={allSelected ? 'true' : undefined}
        onClick={() => onSelect(null)}
        className={`${itemStyles} ${allSelected ? 'bg-accent-soft font-medium' : ''}`}
      >
        {allNotesLabel}
      </button>
      <FolderItems nodes={nodes} selectedId={selectedId} onSelect={onSelect} />
    </nav>
  )
}
