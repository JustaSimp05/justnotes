import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Button } from '../../components/ui/Button'
import type { ColorPickerLabels } from '../colors/ColorPicker'
import { fold } from '../search/search'
import type { NoteTagResult } from './operations'
import { MAX_TAGS_PER_NOTE, cleanTagName, sameTagName } from './tag'
import { TagColorDialog } from './TagColorDialog'
import { getTagColor } from './tagStyle'
import type { Tag } from './types'

export type TagLabels = {
  // The name of the group of tags of a note.
  region: string
  add: string
  // The field to type the name of a tag in.
  nameField: string
  confirm: string
  cancel: string
  // The list of tags that exist and fit what is typed.
  suggestions: string
  create: (name: string) => string
  remove: (name: string) => string
  changeColor: (name: string) => string
  tooMany: (max: number) => string
  colorTitle: string
  colorDone: string
}

export type NoteTagsProps = {
  // The tags of the note, as ids.
  tagIds: readonly string[]
  // Every tag that exists: the ones of the note are looked up here, the rest are suggested.
  tags: readonly Tag[]
  labels: TagLabels
  pickerLabels: ColorPickerLabels
  // The colors chosen lately, the last one first.
  recentColors: readonly string[]
  // Puts the tag with that name on the note (making it if needed).
  onAdd: (name: string) => Promise<NoteTagResult>
  onRemove: (tagId: string) => void
  onChooseColor: (tagId: string, hex: string) => void
  // When the field to add a tag is opened from outside (for example from a menu), the parent says
  // if it is open, and the button to add is not shown here. Without them, this has its own button.
  adding?: boolean
  onAddingChange?: (adding: boolean) => void
}

type Option = { kind: 'tag'; tag: Tag } | { kind: 'create'; name: string }

const MAX_SUGGESTIONS = 8

// The tags of the open note as chips, with a button to add more. A chip has a dot with the color of
// the tag (it opens the window to change it) and a button to take the tag off the note.
export function NoteTags({
  tagIds,
  tags,
  labels,
  pickerLabels,
  recentColors,
  onAdd,
  onRemove,
  onChooseColor,
  adding: addingFromOutside,
  onAddingChange,
}: NoteTagsProps) {
  const [ownAdding, setOwnAdding] = useState(false)
  const controlled = onAddingChange !== undefined
  const adding = controlled ? addingFromOutside === true : ownAdding
  function setAdding(value: boolean) {
    if (onAddingChange) onAddingChange(value)
    else setOwnAdding(value)
  }
  const [text, setText] = useState('')
  const [active, setActive] = useState(-1)
  const [error, setError] = useState<string | null>(null)
  const [coloring, setColoring] = useState<Tag | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  const optionId = (index: number) => `${listId}-${index}`

  useEffect(() => {
    if (adding) input.current?.focus()
  }, [adding])

  const noteTags = tagIds
    .map((id) => tags.find((tag) => tag.id === id))
    .filter((tag): tag is Tag => tag !== undefined)

  const typed = cleanTagName(text)
  const folded = fold(typed)
  const options: Option[] = tags
    .filter((tag) => !tagIds.includes(tag.id) && (folded === '' || fold(tag.name).includes(folded)))
    .slice(0, MAX_SUGGESTIONS)
    .map((tag) => ({ kind: 'tag', tag }))
  if (typed !== '' && !tags.some((tag) => sameTagName(tag.name, typed))) {
    options.push({ kind: 'create', name: typed })
  }
  const activeOption = active >= 0 ? options[active] : undefined

  // Adds a tag. The text is cleared at once, so what is typed while it is saved is not lost; it
  // comes back if the tag could not be added. After a comma the text is not touched.
  async function add(name: string, keepText = false) {
    if (!keepText) {
      setText('')
      setActive(-1)
    }
    const result = await onAdd(name)
    if (result.ok) {
      setError(null)
    } else {
      if (!keepText) setText((current) => (current === '' ? name : current))
      if (result.reason === 'too-many') setError(labels.tooMany(MAX_TAGS_PER_NOTE))
    }
  }

  function close() {
    setAdding(false)
    setText('')
    setActive(-1)
    setError(null)
  }

  function handleChange(value: string) {
    setError(null)
    setActive(-1)
    if (!value.includes(',')) {
      setText(value)
      return
    }
    // A comma ends a tag: the ones before it are added, and what follows is the next one.
    const parts = value.split(',')
    setText(parts[parts.length - 1] ?? '')
    void (async () => {
      for (const part of parts.slice(0, -1)) {
        if (cleanTagName(part) !== '') await add(part, true)
      }
    })()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (options.length === 0) return
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      // The choices go around, with "none" (-1) as one more stop.
      const stops = options.length + 1
      setActive((current) => ((current + 1 + step + stops) % stops) - 1)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      submit()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      if (text !== '') {
        setText('')
        setActive(-1)
      } else {
        close()
      }
    }
  }

  function submit() {
    if (activeOption?.kind === 'tag') void add(activeOption.tag.name)
    else if (activeOption?.kind === 'create') void add(activeOption.name)
    else if (typed !== '') void add(typed)
  }

  // Opened from outside, a note without tags has nothing to show until a tag is being added.
  if (controlled && noteTags.length === 0 && !adding && coloring === null) return null

  return (
    <section aria-label={labels.region} className="flex flex-col gap-2">
      <ul className="flex flex-wrap items-center gap-2">
        {noteTags.map((tag) => (
          <li
            key={tag.id}
            className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-surface-raised ps-1 pe-1 text-sm"
          >
            <button
              type="button"
              aria-label={labels.changeColor(tag.name)}
              title={labels.changeColor(tag.name)}
              onClick={() => setColoring(tag)}
              className="flex size-6 shrink-0 items-center justify-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span
                aria-hidden="true"
                style={{ backgroundColor: getTagColor(tag) }}
                className="size-3.5 rounded-full"
              />
            </button>
            <span dir="auto" className="truncate">
              {tag.name}
            </span>
            <button
              type="button"
              aria-label={labels.remove(tag.name)}
              title={labels.remove(tag.name)}
              onClick={() => onRemove(tag.id)}
              className="flex size-6 shrink-0 items-center justify-center rounded-full text-ink-muted outline-none hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span aria-hidden="true">✕</span>
            </button>
          </li>
        ))}
        {!adding && !controlled ? (
          <li>
            <Button variant="secondary" onClick={() => setAdding(true)}>
              {labels.add}
            </Button>
          </li>
        ) : null}
      </ul>

      {adding ? (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <input
                ref={input}
                type="text"
                role="combobox"
                aria-label={labels.nameField}
                aria-expanded={options.length > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={active >= 0 ? optionId(active) : undefined}
                aria-invalid={error ? true : undefined}
                value={text}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                dir="auto"
                onChange={(event) => handleChange(event.target.value)}
                onKeyDown={handleKeyDown}
                className="h-10 w-full rounded-lg border border-line bg-surface-raised px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              />
              {options.length > 0 ? (
                <ul
                  id={listId}
                  role="listbox"
                  aria-label={labels.suggestions}
                  className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-lg border border-line bg-surface-raised p-1 shadow-lg"
                >
                  {options.map((option, index) => (
                    <li
                      key={option.kind === 'tag' ? option.tag.id : 'create'}
                      id={optionId(index)}
                      role="option"
                      aria-selected={index === active}
                      // The input keeps the focus, so the mouse must not take it away.
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() =>
                        void add(option.kind === 'tag' ? option.tag.name : option.name)
                      }
                      className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm ${
                        index === active ? 'bg-accent-soft' : 'hover:bg-accent-soft/60'
                      }`}
                    >
                      {option.kind === 'tag' ? (
                        <>
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: getTagColor(option.tag) }}
                            className="size-3 shrink-0 rounded-full"
                          />
                          <span dir="auto" className="truncate">
                            {option.tag.name}
                          </span>
                        </>
                      ) : (
                        <span dir="auto" className="truncate">
                          {labels.create(option.name)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <Button onClick={submit} disabled={typed === '' && activeOption === undefined}>
              {labels.confirm}
            </Button>
            <Button variant="ghost" onClick={close}>
              {labels.cancel}
            </Button>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-accent">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}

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
    </section>
  )
}
