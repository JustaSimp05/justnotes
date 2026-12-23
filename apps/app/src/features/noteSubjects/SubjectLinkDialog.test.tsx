import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { subjectLinkLabels as labels } from '../../test/subjectLinkLabels'
import { db } from '../notes/db'
import { getDefaultStore } from '../settings/settingsContext'
import { listNoteSubjects } from './storage'
import { SubjectLinkDialog } from './SubjectLinkDialog'

const base = { createdAt: 1, updatedAt: 1, deletedAt: null }
const subject = {
  ...base,
  scheduleId: 's',
  days: [1 as const],
  kind: null,
  modality: null,
  startMinutes: null,
  endMinutes: null,
  room: '',
  teacher: '',
  color: '#2563eb',
}

beforeEach(async () => {
  getDefaultStore().set('currentScheduleId', '')
  await Promise.all(
    [db.notes, db.schedules, db.scheduleSubjects, db.noteSubjects].map((table) => table.clear()),
  )
  await db.notes.put({ ...base, id: 'n', title: '', content: '', folderId: null, tagIds: [] })
})

describe('SubjectLinkDialog', () => {
  it('shows each subject once, links the note and takes it off', async () => {
    await db.schedules.put({ ...base, id: 's', name: 'Semester' })
    await db.scheduleSubjects.bulkPut([
      { ...subject, id: 'class', name: 'Math' },
      { ...subject, id: 'lab', name: 'math ' },
    ])
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<SubjectLinkDialog noteIds={['n']} labels={labels} onClose={onClose} />)

    await user.click(await screen.findByRole('button', { name: 'Math' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(await listNoteSubjects()).toMatchObject([{ noteId: 'n', subjectId: 'class' }])

    await user.click(await screen.findByRole('button', { name: labels.remove }))
    await waitFor(async () => expect(await listNoteSubjects()).toEqual([]))
  })

  it('offers the current schedule, the rest on request, and searches by name', async () => {
    await db.schedules.bulkPut([
      { ...base, id: 'old', name: 'Last year' },
      { ...base, id: 's', name: 'Semester' },
    ])
    await db.scheduleSubjects.bulkPut([
      { ...subject, id: 'art', scheduleId: 'old', name: 'Art' },
      { ...subject, id: 'math', name: 'Matemáticas' },
      { ...subject, id: 'physics', name: 'Physics' },
    ])
    getDefaultStore().set('currentScheduleId', 's')
    const user = userEvent.setup()
    render(<SubjectLinkDialog noteIds={['n']} labels={labels} onClose={() => {}} />)
    const art = () => screen.queryByRole('button', { name: 'Art' })

    expect(await screen.findByRole('button', { name: 'Physics' })).toBeInTheDocument()
    expect(art()).not.toBeInTheDocument()

    const search = screen.getByRole('searchbox', { name: labels.search })
    await user.type(search, 'matema')
    expect(screen.getByRole('button', { name: 'Matemáticas' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Physics' })).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'art')
    expect(screen.getByText(labels.noMatch)).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: labels.showRest }))
    expect(art()).toBeInTheDocument()
  })

  it('says when there are no subjects', async () => {
    render(<SubjectLinkDialog noteIds={['n']} labels={labels} onClose={() => {}} />)
    expect(await screen.findByText(labels.none)).toBeInTheDocument()
  })
})
