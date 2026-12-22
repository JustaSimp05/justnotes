import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import { addFolder } from '../folders/operations'
import { setNoteSubject } from '../noteSubjects/operations'
import { db } from './db'
import { NotesScreen } from './NotesScreen'
import { addNote } from './operations'

const base = { createdAt: 1, updatedAt: 1, deletedAt: null }

beforeEach(async () => {
  await Promise.all(
    [db.notes, db.folders, db.schedules, db.scheduleSubjects, db.noteSubjects].map((table) =>
      table.clear(),
    ),
  )
})

const shown = (title: string) => screen.queryByRole('button', { name: new RegExp(title) })

describe('NotesScreen subject filter', () => {
  it('shows the notes of a subject, whatever folder they are in', async () => {
    await db.schedules.put({ ...base, id: 's', name: 'Semester' })
    await db.scheduleSubjects.put({
      ...base,
      id: 'math',
      scheduleId: 's',
      name: 'Math',
      days: [1],
      kind: null,
      modality: null,
      startMinutes: null,
      endMinutes: null,
      room: '',
      teacher: '',
      color: '#2563eb',
    })
    const folder = await addFolder({ name: 'School' })
    const inside = await addNote({ title: 'Limits', folderId: folder.id })
    await addNote({ title: 'Shopping' })
    await setNoteSubject(inside.id, 'math')
    render(<NotesScreen labels={en} />)
    const user = userEvent.setup()
    const select = await screen.findByRole('combobox', { name: en.subjectLink.filter })

    await user.selectOptions(select, 'Math')
    await waitFor(() => expect(shown('Limits')).toBeInTheDocument())
    expect(shown('Shopping')).not.toBeInTheDocument()

    await user.selectOptions(select, en.subjectLink.all)
    await waitFor(() => expect(shown('Shopping')).toBeInTheDocument())
  })

  it('shows the notes of a subject from its block in the schedule', async () => {
    await db.schedules.put({ ...base, id: 's', name: 'Semester' })
    await db.scheduleSubjects.put({
      ...base,
      id: 'math',
      scheduleId: 's',
      name: 'Math',
      days: [1],
      kind: null,
      modality: null,
      startMinutes: null,
      endMinutes: null,
      room: '',
      teacher: '',
      color: '#2563eb',
    })
    const linked = await addNote({ title: 'Limits' })
    await addNote({ title: 'Shopping' })
    await setNoteSubject(linked.id, 'math')
    render(<NotesScreen labels={en} />)
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: en.schedules.section }))
    await user.click(await screen.findByRole('button', { name: /Semester/ }))
    await user.click(await screen.findByRole('button', { name: 'Math' }))
    await user.click(await screen.findByRole('button', { name: en.schedules.subject.viewNotes }))

    await waitFor(() => expect(shown('Limits')).toBeInTheDocument())
    expect(shown('Shopping')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: en.subjectLink.filter })).toHaveValue('math')
    expect(screen.getByRole('button', { name: en.menu })).toHaveAttribute('aria-expanded', 'true')
  })
})
