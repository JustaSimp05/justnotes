import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import { addSchedule, addSubject } from '../schedules/operations'
import { listSchedules } from '../schedules/storage'
import { db } from './db'
import { NotesScreen } from './NotesScreen'
import { addNote } from './operations'

beforeEach(async () => {
  await db.notes.clear()
  await db.table('folders').clear()
  await db.schedules.clear()
  await db.scheduleSubjects.clear()
})

const text = en.schedules
const list = () => within(screen.getByRole('complementary'))
const tabTitles = () => screen.queryAllByRole('tab').map((tab) => tab.textContent)

async function openSection(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: text.section }))
}

async function createSchedule(user: ReturnType<typeof userEvent.setup>, name: string) {
  const dialog = await screen.findByRole('dialog', { name: text.dialogs.createTitle })
  await user.type(within(dialog).getByLabelText(text.dialogs.nameField), name)
  await user.click(within(dialog).getByRole('button', { name: text.dialogs.create }))
}

describe('the schedules section', () => {
  it('has its button in the rail, above the one of all the notes', () => {
    render(<NotesScreen labels={en} />)
    const buttons = within(screen.getByRole('navigation', { name: en.rail.label })).getAllByRole(
      'button',
    )
    expect(buttons[0]).toHaveAccessibleName(text.section)
    expect(buttons[1]).toHaveAccessibleName(en.rail.allNotes)
  })

  it('shows the guide of three steps while there are no schedules', async () => {
    const user = userEvent.setup()
    render(<NotesScreen labels={en} />)
    await openSection(user)
    expect(await screen.findByRole('heading', { name: text.guide.title })).toBeInTheDocument()
    const steps = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(steps).toHaveLength(3)
    expect(steps[0]).toContain(text.guide.stepOne.title)
    expect(steps[1]).toContain(text.guide.stepTwo.title)
    expect(steps[2]).toContain(text.guide.stepThree.title)
    expect(list().getByText(text.emptyList)).toBeInTheDocument()
  })

  it('creates the first schedule from the guide and opens it in a tab', async () => {
    const user = userEvent.setup()
    render(<NotesScreen labels={en} />)
    await openSection(user)
    await user.click(await screen.findByRole('button', { name: text.guide.create }))
    await createSchedule(user, '  Semester 1  ')

    expect(await screen.findByRole('heading', { name: 'Semester 1' })).toBeInTheDocument()
    expect(tabTitles()).toEqual(['Semester 1'])
    expect(screen.getByRole('tab', { name: 'Semester 1' })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByText(text.noSubjects)).toBeInTheDocument()
    expect(await list().findByRole('button', { name: /Semester 1/ })).toBeInTheDocument()
    expect((await listSchedules()).map((item) => item.name)).toEqual(['Semester 1'])
    // The guide is gone once there is a schedule.
    expect(screen.queryByRole('heading', { name: text.guide.title })).toBeNull()
  })

  it('asks for a name, and keeps the window open when it is empty', async () => {
    const user = userEvent.setup()
    render(<NotesScreen labels={en} />)
    await openSection(user)
    await user.click(await screen.findByRole('button', { name: text.newSchedule }))
    const dialog = await screen.findByRole('dialog', { name: text.dialogs.createTitle })
    await user.click(within(dialog).getByRole('button', { name: text.dialogs.create }))
    expect(await within(dialog).findByText(text.dialogs.emptyName)).toBeInTheDocument()
    expect(await db.schedules.count()).toBe(0)
  })

  it('lists several schedules and opens each one in its own tab', async () => {
    const user = userEvent.setup()
    await addSchedule('First', 100)
    await addSchedule('Second', 200)
    render(<NotesScreen labels={en} />)
    await openSection(user)
    await user.click(await list().findByRole('button', { name: /First/ }))
    await user.click(await list().findByRole('button', { name: /Second/ }))
    await user.click(await list().findByRole('button', { name: /First/ }))
    expect(tabTitles()).toEqual(['First', 'Second'])
    expect(screen.getByRole('heading', { name: 'First' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('aria-selected', 'true')
  })

  it('renames a schedule from its menu, and its tab follows', async () => {
    const user = userEvent.setup()
    await addSchedule('Old name')
    render(<NotesScreen labels={en} />)
    await openSection(user)
    await user.click(await list().findByRole('button', { name: /Old name/ }))
    await user.click(list().getByRole('button', { name: text.moreOptions }))
    await user.click(await screen.findByRole('menuitem', { name: text.rename }))
    const dialog = await screen.findByRole('dialog', { name: text.dialogs.renameTitle })
    const field = within(dialog).getByLabelText(text.dialogs.nameField)
    expect(field).toHaveValue('Old name')
    await user.clear(field)
    await user.type(field, 'New name')
    await user.click(within(dialog).getByRole('button', { name: text.dialogs.save }))
    await waitFor(() => expect(tabTitles()).toEqual(['New name']))
    expect(await screen.findByRole('heading', { name: 'New name' })).toBeInTheDocument()
  })

  it('deletes a schedule after asking, and closes its tab', async () => {
    const user = userEvent.setup()
    await addSchedule('Gone', 100)
    await addSchedule('Stays', 200)
    render(<NotesScreen labels={en} />)
    await openSection(user)
    await user.click(await list().findByRole('button', { name: /Gone/ }))
    await user.click(await list().findByRole('button', { name: /Stays/ }))
    await user.click(screen.getByRole('tab', { name: 'Gone' }))

    await user.click(list().getAllByRole('button', { name: text.moreOptions })[0]!)
    await user.click(await screen.findByRole('menuitem', { name: text.delete }))
    const dialog = await screen.findByRole('dialog', { name: text.dialogs.deleteTitle })
    expect(dialog).toHaveTextContent('Gone')
    await user.click(within(dialog).getByRole('button', { name: text.dialogs.deleteConfirm }))

    await waitFor(() => expect(tabTitles()).toEqual(['Stays']))
    expect((await listSchedules()).map((item) => item.name)).toEqual(['Stays'])
    expect(screen.getByRole('heading', { name: 'Stays' })).toBeInTheDocument()
  })

  it('keeps the schedule when the deletion is cancelled', async () => {
    const user = userEvent.setup()
    await addSchedule('Keep')
    render(<NotesScreen labels={en} />)
    await openSection(user)
    await user.click(await list().findByRole('button', { name: /Keep/ }))
    await user.click(list().getByRole('button', { name: text.moreOptions }))
    await user.click(await screen.findByRole('menuitem', { name: text.delete }))
    const dialog = await screen.findByRole('dialog', { name: text.dialogs.deleteTitle })
    await user.click(within(dialog).getByRole('button', { name: en.cancel }))
    expect((await listSchedules()).map((item) => item.name)).toEqual(['Keep'])
    expect(screen.getByRole('tab', { name: 'Keep' })).toBeInTheDocument()
  })

  it('goes back to the notes with the button of all the notes, and tabs of both kinds live together', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'A note' })
    await addSchedule('A schedule')
    render(<NotesScreen labels={en} />)
    await user.click(await list().findByRole('button', { name: /A note/ }))
    await openSection(user)
    await user.click(await list().findByRole('button', { name: /A schedule/ }))
    expect(tabTitles()).toEqual(['A note', 'A schedule'])
    expect(screen.getByRole('button', { name: text.section })).toHaveAttribute(
      'aria-current',
      'true',
    )

    await user.click(screen.getByRole('button', { name: en.rail.allNotes }))
    expect(await list().findByRole('button', { name: /A note/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: text.section })).not.toHaveAttribute('aria-current')
    // The schedule stays open in its tab, and the note shows when its tab is picked.
    await user.click(screen.getByRole('tab', { name: 'A note' }))
    expect(await screen.findByLabelText(en.title)).toHaveValue('A note')
    expect(screen.getByRole('button', { name: text.section })).not.toHaveAttribute('aria-current')

    // And picking the tab of the schedule takes the rail and the list back to the schedules.
    await user.click(screen.getByRole('tab', { name: 'A schedule' }))
    expect(screen.getByRole('button', { name: text.section })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(await list().findByRole('button', { name: text.newSchedule })).toBeInTheDocument()
  })

  it('opens again the schedule tab that was open', async () => {
    const user = userEvent.setup()
    await addSchedule('Remembered')
    const first = render(<NotesScreen labels={en} />)
    await openSection(user)
    await user.click(await list().findByRole('button', { name: /Remembered/ }))
    first.unmount()

    render(<NotesScreen labels={en} />)
    await waitFor(() => expect(tabTitles()).toEqual(['Remembered']))
    expect(await screen.findByRole('heading', { name: 'Remembered' })).toBeInTheDocument()
    // The rail and the list show the schedules, as the tab that was open belongs to them.
    expect(screen.getByRole('button', { name: text.section })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(await list().findByRole('button', { name: text.newSchedule })).toBeInTheDocument()
  })

  it('leaves out the tab of a schedule that does not exist any more', async () => {
    const user = userEvent.setup()
    const gone = await addSchedule('Gone')
    if (!gone.ok) throw new Error('setup')
    const first = render(<NotesScreen labels={en} />)
    await openSection(user)
    await user.click(await list().findByRole('button', { name: /Gone/ }))
    first.unmount()
    await db.schedules.delete(gone.schedule.id)

    render(<NotesScreen labels={en} />)
    await screen.findByRole('button', { name: text.section })
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull())
  })
})

describe('the calendar of a schedule', () => {
  it('shows the week with its seven days when a schedule is opened', async () => {
    const user = userEvent.setup()
    await addSchedule('Semester 1')
    render(<NotesScreen labels={en} />)
    await openSection(user)
    await user.click(await list().findByRole('button', { name: /Semester 1/ }))
    expect(
      await screen.findByRole('group', { name: 'Weekly calendar of Semester 1' }),
    ).toBeInTheDocument()
    // The days are written in the language of the app, which is Spanish until another is chosen.
    expect(screen.getByRole('group', { name: 'lunes' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'domingo' })).toBeInTheDocument()
    expect(await screen.findByText(text.noSubjects)).toBeInTheDocument()
  })

  it('shows the subjects that the schedule has, and not those of another one', async () => {
    const user = userEvent.setup()
    const mine = await addSchedule('Mine')
    const other = await addSchedule('Other')
    if (!mine.ok || !other.ok) throw new Error('setup')
    await addSubject(mine.schedule.id, {
      name: 'Psychology',
      days: [1],
      startMinutes: 480,
      endMinutes: 600,
      room: 'A-201',
    })
    await addSubject(other.schedule.id, { name: 'Chemistry', days: [2] })
    render(<NotesScreen labels={en} />)
    await openSection(user)
    await user.click(await list().findByRole('button', { name: /Mine/ }))
    const monday = await screen.findByRole('group', { name: 'lunes' })
    expect(await within(monday).findByLabelText(/Psychology/)).toHaveTextContent('A-201')
    expect(screen.queryByLabelText(/Chemistry/)).toBeNull()
    expect(screen.queryByText(text.noSubjects)).toBeNull()
  })
})
