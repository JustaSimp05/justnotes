import { useId, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import type { ColorPickerLabels } from '../colors/ColorPicker'
import type { MergeTagsResult, TagResult } from './operations'
import { TagColorDialog } from './TagColorDialog'
import { getTagColor } from './tagStyle'
import type { Tag } from './types'

export type TagManagerLabels = {
  title: string
  hint: string
  empty: string
  // How many notes have the tag, as a phrase in the language of the app.
  notes: (count: number) => string
  rename: string
  renameField: (name: string) => string
  save: string
  cancel: string
  delete: string
  changeColor: (name: string) => string
  emptyName: string
  duplicate: string
  notFound: string
  deleteTitle: string
  deleteMessage: (name: string, count: number) => string
  deleteConfirm: string
  merge: string
  mergeTitle: (name: string) => string
  mergeChoose: string
  // What the merge does, with how many notes have the tag that goes away.
  mergeMessage: (name: string, count: number) => string
  mergeConfirm: string
  colorTitle: string
  colorDone: string
  close: string
}

export type TagManagerDialogProps = {
  open: boolean
  onClose: () => void
  // The tags that exist, in order. undefined while they load.
  tags: readonly Tag[] | undefined
  // How many notes (that can be seen) have each tag.
  counts: ReadonlyMap<string, number>
  labels: TagManagerLabels
  pickerLabels: ColorPickerLabels
  recentColors: readonly string[]
  onRename: (tagId: string, name: string) => Promise<TagResult>
  onChooseColor: (tagId: string, hex: string) => void
  onDelete: (tagId: string) => void
  // Joins the first tag into the second one (the second keeps its name and color).
  onMerge: (fromId: string, intoId: string) => Promise<MergeTagsResult>
}

function TagRow({
  tag,
  count,
  labels,
  editing,
  onStartRename,
  onRename,
  onCancelRename,
  onColor,
  onAskMerge,
  onAskDelete,
}: {
  tag: Tag
  count: number
  labels: TagManagerLabels
  editing: boolean
  onStartRename: () => void
  onRename: (name: string) => Promise<string | null>
  onCancelRename: () => void
  onColor: () => void
  // Only given when there is another tag to join it with.
  onAskMerge?: () => void
  onAskDelete: () => void
}) {
  const [text, setText] = useState(tag.name)
  const [error, setError] = useState<string | null>(null)
  const errorId = useId()

  async function save() {
    const problem = await onRename(text)
    setError(problem)
  }

  return (
    <li className="flex flex-col gap-2 rounded-xl border border-line bg-surface-raised p-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-label={labels.changeColor(tag.name)}
          title={labels.changeColor(tag.name)}
          onClick={onColor}
          className="flex size-9 shrink-0 items-center justify-center rounded-full outline-none hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span
            aria-hidden="true"
            style={{ backgroundColor: getTagColor(tag) }}
            className="size-5 rounded-full"
          />
        </button>
        {editing ? (
          <input
            type="text"
            aria-label={labels.renameField(tag.name)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            value={text}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            dir="auto"
            onChange={(event) => {
              setText(event.target.value)
              setError(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void save()
              } else if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                onCancelRename()
              }
            }}
            className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          />
        ) : (
          <div className="flex min-w-0 flex-1 flex-col">
            <span dir="auto" className="truncate text-sm font-medium">
              {tag.name}
            </span>
            <span className="text-xs text-ink-muted">{labels.notes(count)}</span>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {editing ? (
            <>
              <Button onClick={() => void save()}>{labels.save}</Button>
              <Button variant="ghost" onClick={onCancelRename}>
                {labels.cancel}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                aria-label={`${labels.rename}: ${tag.name}`}
                onClick={onStartRename}
              >
                {labels.rename}
              </Button>
              {onAskMerge ? (
                <Button
                  variant="secondary"
                  aria-label={`${labels.merge}: ${tag.name}`}
                  onClick={onAskMerge}
                >
                  {labels.merge}
                </Button>
              ) : null}
              <Button
                variant="secondary"
                className="text-accent"
                aria-label={`${labels.delete}: ${tag.name}`}
                onClick={onAskDelete}
              >
                {labels.delete}
              </Button>
            </>
          )}
        </div>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-accent">
          {error}
        </p>
      ) : null}
    </li>
  )
}

// The window to look after the tags: see all of them with how many notes have each, rename them,
// change their color, and delete them (after asking, saying how many notes lose it).
export function TagManagerDialog({
  open,
  onClose,
  tags,
  counts,
  labels,
  pickerLabels,
  recentColors,
  onRename,
  onChooseColor,
  onDelete,
  onMerge,
}: TagManagerDialogProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [coloring, setColoring] = useState<Tag | null>(null)
  const [deleting, setDeleting] = useState<Tag | null>(null)
  const [merging, setMerging] = useState<Tag | null>(null)
  const [mergeInto, setMergeInto] = useState<string | null>(null)
  const [mergeError, setMergeError] = useState<string | null>(null)
  const mergeGroupId = useId()

  async function rename(tagId: string, name: string): Promise<string | null> {
    const result = await onRename(tagId, name)
    if (result.ok) {
      setRenamingId(null)
      return null
    }
    if (result.reason === 'empty-name') return labels.emptyName
    if (result.reason === 'duplicate') return labels.duplicate
    return labels.notFound
  }

  function closeMerge() {
    setMerging(null)
    setMergeInto(null)
    setMergeError(null)
  }

  async function confirmMerge() {
    if (!merging || mergeInto === null) return
    const result = await onMerge(merging.id, mergeInto)
    if (result.ok) closeMerge()
    else setMergeError(labels.notFound)
  }

  return (
    <>
      <Modal
        wide
        open={open}
        onClose={onClose}
        title={labels.title}
        footer={
          <Button variant="secondary" onClick={onClose}>
            {labels.close}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink-muted">{labels.hint}</p>
          {tags === undefined ? null : tags.length === 0 ? (
            <p role="status" className="py-6 text-center text-ink-muted">
              {labels.empty}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {tags.map((tag) => (
                <TagRow
                  // The edit box starts again from the name each time it is opened.
                  key={`${tag.id}:${renamingId === tag.id ? 'edit' : 'view'}`}
                  tag={tag}
                  count={counts.get(tag.id) ?? 0}
                  labels={labels}
                  editing={renamingId === tag.id}
                  onStartRename={() => setRenamingId(tag.id)}
                  onRename={(name) => rename(tag.id, name)}
                  onCancelRename={() => setRenamingId(null)}
                  onColor={() => setColoring(tag)}
                  onAskMerge={tags.length > 1 ? () => setMerging(tag) : undefined}
                  onAskDelete={() => setDeleting(tag)}
                />
              ))}
            </ul>
          )}
        </div>
      </Modal>
      {coloring ? (
        <TagColorDialog
          key={coloring.id}
          tag={coloring}
          title={labels.colorTitle}
          doneLabel={labels.colorDone}
          pickerLabels={pickerLabels}
          recent={recentColors}
          onChoose={(hex) => onChooseColor(coloring.id, hex)}
          onClose={() => setColoring(null)}
        />
      ) : null}
      <Modal
        open={merging !== null}
        onClose={closeMerge}
        title={merging ? labels.mergeTitle(merging.name) : ''}
        footer={
          <>
            <Button variant="ghost" onClick={closeMerge}>
              {labels.cancel}
            </Button>
            <Button disabled={mergeInto === null} onClick={() => void confirmMerge()}>
              {labels.mergeConfirm}
            </Button>
          </>
        }
      >
        {merging ? (
          <div className="flex flex-col gap-3">
            <p className="text-ink-muted">
              {labels.mergeMessage(merging.name, counts.get(merging.id) ?? 0)}
            </p>
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-sm font-medium">{labels.mergeChoose}</legend>
              {(tags ?? [])
                .filter((tag) => tag.id !== merging.id)
                .map((tag) => (
                  <label
                    key={tag.id}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-accent-soft"
                  >
                    <input
                      type="radio"
                      name={mergeGroupId}
                      checked={mergeInto === tag.id}
                      onChange={() => {
                        setMergeInto(tag.id)
                        setMergeError(null)
                      }}
                      className="size-4 accent-accent"
                    />
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: getTagColor(tag) }}
                      className="size-4 shrink-0 rounded-full"
                    />
                    <span dir="auto" className="min-w-0 flex-1 truncate">
                      {tag.name}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {labels.notes(counts.get(tag.id) ?? 0)}
                    </span>
                  </label>
                ))}
            </fieldset>
            {mergeError ? (
              <p role="alert" className="text-sm text-accent">
                {mergeError}
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>
      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={labels.deleteTitle}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              {labels.cancel}
            </Button>
            <Button
              onClick={() => {
                if (deleting) onDelete(deleting.id)
                setDeleting(null)
              }}
            >
              {labels.deleteConfirm}
            </Button>
          </>
        }
      >
        <p className="text-ink-muted">
          {deleting ? labels.deleteMessage(deleting.name, counts.get(deleting.id) ?? 0) : ''}
        </p>
      </Modal>
    </>
  )
}
