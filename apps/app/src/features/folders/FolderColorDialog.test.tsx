import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { colorPickerLabels } from '../../test/colorPickerLabels'
import { FolderColorDialog } from './FolderColorDialog'
import type { Folder } from './types'

const work: Folder = {
  id: 'work',
  name: 'Work',
  parentId: null,
  color: '#2563eb',
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
}

function setup(folder: Folder = work, recent: string[] = []) {
  const onChoose = vi.fn()
  const onClose = vi.fn()
  render(
    <FolderColorDialog
      folder={folder}
      title="Folder color"
      doneLabel="Done"
      pickerLabels={colorPickerLabels}
      recent={recent}
      onChoose={onChoose}
      onClose={onClose}
    />,
  )
  return { onChoose, onClose }
}

const hexField = () => screen.getByRole('textbox', { name: 'Hex color' })

describe('FolderColorDialog', () => {
  it('opens with the color of the folder', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'Folder color' })).toBeInTheDocument()
    expect(hexField()).toHaveValue('2563eb')
  })

  it('opens with the color a folder got by itself when none was chosen', () => {
    setup({ ...work, color: undefined })
    expect(hexField().getAttribute('value') ?? (hexField() as HTMLInputElement).value).toMatch(
      /^[0-9a-f]{6}$/,
    )
  })

  it('starts from the color of an old name', () => {
    setup({ ...work, color: 'red' })
    expect(hexField()).toHaveValue('dc2626')
  })

  it('shows the tile of the folder in the color, with the letter that reads well', async () => {
    const user = userEvent.setup()
    setup()
    const tile = screen.getByText('W')
    expect(tile).toHaveStyle({ backgroundColor: '#2563eb', color: '#ffffff' })
    await user.clear(hexField())
    await user.type(hexField(), 'fde047')
    expect(tile).toHaveStyle({ backgroundColor: '#fde047', color: '#000000' })
  })

  it('hands over the color when the choice is finished', async () => {
    const user = userEvent.setup()
    const { onChoose } = setup()
    await user.clear(hexField())
    await user.type(hexField(), 'c580bb{Enter}')
    expect(onChoose).toHaveBeenCalledWith('#c580bb')
  })

  it('does not hand over anything while the color is only being typed', async () => {
    const user = userEvent.setup()
    const { onChoose } = setup()
    await user.clear(hexField())
    await user.type(hexField(), 'c580bb')
    expect(onChoose).not.toHaveBeenCalled()
  })

  it('does not lose a change that was not finished when it is closed', async () => {
    const user = userEvent.setup()
    const { onChoose, onClose } = setup()
    await user.clear(hexField())
    await user.type(hexField(), 'c580bb')
    fireEvent(screen.getByRole('dialog'), new Event('close'))
    expect(onChoose).toHaveBeenCalledWith('#c580bb')
    expect(onClose).toHaveBeenCalled()
  })

  it('closes with Done, and hands over nothing when nothing changed', async () => {
    const user = userEvent.setup()
    const { onChoose, onClose } = setup()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onChoose).not.toHaveBeenCalled()
  })

  it('offers the recent colors', async () => {
    const user = userEvent.setup()
    const { onChoose } = setup(work, ['#112233'])
    await user.click(screen.getByRole('button', { name: '#112233' }))
    expect(onChoose).toHaveBeenCalledWith('#112233')
  })

  it('lets any color through, yellow included', async () => {
    const user = userEvent.setup()
    const { onChoose } = setup()
    await user.clear(hexField())
    await user.type(hexField(), 'facc15{Enter}')
    expect(onChoose).toHaveBeenCalledWith('#facc15')
  })
})
