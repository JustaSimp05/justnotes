import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { colorPickerLabels } from '../../test/colorPickerLabels'
import { tagManagerLabels } from '../../test/tagManagerLabels'
import type { MergeTagsResult, TagResult } from './operations'
import { createTag } from './tag'
import { TagManagerDialog } from './TagManagerDialog'
import type { Tag } from './types'

const travel = createTag({ name: 'Travel', color: '#22c55e' }, 1, 't1')
const work = createTag({ name: 'Work' }, 1, 't2')

function setup(
  options: {
    tags?: Tag[] | undefined
    onRename?: (id: string, name: string) => Promise<TagResult>
    onMerge?: (fromId: string, intoId: string) => Promise<MergeTagsResult>
  } = {},
) {
  const tags = 'tags' in options ? options.tags : [travel, work]
  const onRename = vi.fn(
    options.onRename ??
      (async (id: string, name: string): Promise<TagResult> => ({
        ok: true,
        tag: { ...travel, id, name },
      })),
  )
  const onChooseColor = vi.fn()
  const onDelete = vi.fn()
  const onClose = vi.fn()
  const onMerge = vi.fn(
    options.onMerge ??
      (async (_from: string, into: string): Promise<MergeTagsResult> => ({
        ok: true,
        target: { ...work, id: into },
        notes: 3,
      })),
  )
  render(
    <TagManagerDialog
      open
      onClose={onClose}
      tags={tags}
      counts={new Map([['t1', 3]])}
      labels={tagManagerLabels}
      pickerLabels={colorPickerLabels}
      recentColors={[]}
      onRename={onRename}
      onChooseColor={onChooseColor}
      onDelete={onDelete}
      onMerge={onMerge}
    />,
  )
  return { onRename, onChooseColor, onDelete, onClose, onMerge, user: userEvent.setup() }
}

describe('TagManagerDialog', () => {
  it('lists the tags with how many notes have each', () => {
    setup()
    const items = within(screen.getAllByRole('list')[0]).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('Travel')
    expect(items[0]).toHaveTextContent('3 notes')
    expect(items[1]).toHaveTextContent('Work')
    expect(items[1]).toHaveTextContent('0 notes')
  })

  it('says 1 note for a tag that one note has', () => {
    render(
      <TagManagerDialog
        open
        onClose={vi.fn()}
        tags={[travel]}
        counts={new Map([['t1', 1]])}
        labels={tagManagerLabels}
        pickerLabels={colorPickerLabels}
        recentColors={[]}
        onRename={vi.fn()}
        onChooseColor={vi.fn()}
        onDelete={vi.fn()}
        onMerge={vi.fn()}
      />,
    )
    expect(screen.getByText('1 note')).toBeInTheDocument()
  })

  it('says so when there are no tags, and shows nothing while they load', () => {
    const { user: _ } = setup({ tags: [] })
    void _
    expect(screen.getByRole('status')).toHaveTextContent('There are no tags yet')
  })

  it('shows no list while the tags load', () => {
    setup({ tags: undefined })
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByRole('listitem')).toBeNull()
  })

  it('renames a tag with the Save button', async () => {
    const { user, onRename } = setup()
    await user.click(screen.getByRole('button', { name: 'Rename: Travel' }))
    const field = screen.getByRole('textbox', { name: 'New name for Travel' })
    expect(field).toHaveFocus()
    expect(field).toHaveValue('Travel')
    await user.clear(field)
    await user.type(field, 'Trips')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onRename).toHaveBeenCalledWith('t1', 'Trips')
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull())
  })

  it('renames with Enter and cancels with Escape without closing the window', async () => {
    const { user, onRename, onClose } = setup()
    await user.click(screen.getByRole('button', { name: 'Rename: Travel' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(onRename).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Rename: Travel' }))
    await user.type(screen.getByRole('textbox'), 'x{Enter}')
    expect(onRename).toHaveBeenCalledWith('t1', 'Travelx')
  })

  it('cancels a rename with its button', async () => {
    const { user, onRename } = setup()
    await user.click(screen.getByRole('button', { name: 'Rename: Travel' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(onRename).not.toHaveBeenCalled()
  })

  it.each([
    ['empty-name', 'Write a name'],
    ['duplicate', 'A tag with that name already exists'],
    ['not-found', 'The tag does not exist any more'],
  ] as const)('says why a rename was refused (%s) and stays open', async (reason, message) => {
    const { user } = setup({ onRename: async () => ({ ok: false, reason }) })
    await user.click(screen.getByRole('button', { name: 'Rename: Travel' }))
    await user.type(screen.getByRole('textbox'), '{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true')
    await user.type(screen.getByRole('textbox'), 'a')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('changes the color from the dot of the tag', async () => {
    const { user, onChooseColor } = setup()
    await user.click(screen.getByRole('button', { name: 'Change the color of Travel' }))
    const hex = await screen.findByRole('textbox', { name: colorPickerLabels.hex })
    await user.clear(hex)
    await user.type(hex, 'facc15{Enter}')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onChooseColor).toHaveBeenCalledWith('t1', '#facc15')
  })

  it('asks before deleting, saying how many notes lose the tag', async () => {
    const { user, onDelete } = setup()
    await user.click(screen.getByRole('button', { name: 'Delete: Travel' }))
    expect(await screen.findByText('"Travel" will be taken off 3 notes.')).toBeInTheDocument()
    expect(onDelete).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Delete tag' }))
    expect(onDelete).toHaveBeenCalledWith('t1')
  })

  it('keeps the tag when the deletion is cancelled', async () => {
    const { user, onDelete } = setup()
    await user.click(screen.getByRole('button', { name: 'Delete: Work' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete the tag?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('closes with its button', async () => {
    const { user, onClose } = setup()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  describe('merging', () => {
    it('does not offer to merge when there is only one tag', () => {
      render(
        <TagManagerDialog
          open
          onClose={vi.fn()}
          tags={[travel]}
          counts={new Map()}
          labels={tagManagerLabels}
          pickerLabels={colorPickerLabels}
          recentColors={[]}
          onRename={vi.fn()}
          onChooseColor={vi.fn()}
          onDelete={vi.fn()}
          onMerge={vi.fn()}
        />,
      )
      expect(screen.queryByRole('button', { name: /^Merge/ })).not.toBeInTheDocument()
    })

    it('asks which tag to join it with, explaining what happens, and joins it', async () => {
      const { user, onMerge } = setup()
      await user.click(screen.getByRole('button', { name: 'Merge: Travel' }))
      const dialog = await screen.findByRole('dialog', { name: 'Merge Travel' })
      expect(
        within(dialog).getByText('3 notes with Travel will get the tag you choose.'),
      ).toBeInTheDocument()
      // The tag itself is not an option.
      expect(within(dialog).queryByRole('radio', { name: /Travel/ })).not.toBeInTheDocument()
      const confirm = within(dialog).getByRole('button', { name: 'Merge tags' })
      expect(confirm).toBeDisabled()
      await user.click(within(dialog).getByRole('radio', { name: /Work/ }))
      expect(confirm).toBeEnabled()
      await user.click(confirm)
      expect(onMerge).toHaveBeenCalledWith('t1', 't2')
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Merge Travel' })).not.toBeInTheDocument(),
      )
    })

    it('changes nothing when it is cancelled', async () => {
      const { user, onMerge } = setup()
      await user.click(screen.getByRole('button', { name: 'Merge: Work' }))
      const dialog = await screen.findByRole('dialog', { name: 'Merge Work' })
      await user.click(within(dialog).getByRole('radio', { name: /Travel/ }))
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
      expect(onMerge).not.toHaveBeenCalled()
      // Opening it again starts without a choice.
      await user.click(screen.getByRole('button', { name: 'Merge: Work' }))
      const again = await screen.findByRole('dialog', { name: 'Merge Work' })
      expect(within(again).getByRole('button', { name: 'Merge tags' })).toBeDisabled()
    })

    it('says so and stays open when a tag is not there any more', async () => {
      const { user } = setup({ onMerge: async () => ({ ok: false, reason: 'not-found' }) })
      await user.click(screen.getByRole('button', { name: 'Merge: Travel' }))
      const dialog = await screen.findByRole('dialog', { name: 'Merge Travel' })
      await user.click(within(dialog).getByRole('radio', { name: /Work/ }))
      await user.click(within(dialog).getByRole('button', { name: 'Merge tags' }))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'The tag does not exist any more',
      )
    })
  })
})
