import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { subjectLinkLabels as labels } from '../../test/subjectLinkLabels'
import { db } from '../notes/db'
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

  it('says when there are no subjects', async () => {
    render(<SubjectLinkDialog noteIds={['n']} labels={labels} onClose={() => {}} />)
    expect(await screen.findByText(labels.none)).toBeInTheDocument()
  })
})
