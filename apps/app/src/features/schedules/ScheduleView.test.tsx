import 'fake-indexeddb/auto'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import { db } from '../notes/db'
import { weekdayName } from './calendarLayout'
import { addSubject } from './operations'
import { listSubjects } from './storage'
import { ScheduleView } from './ScheduleView'
import { SUBJECT_COLORS } from './subject'
import type { Schedule } from './types'

const text = en.schedules.subject
// The app is in Spanish in the tests, so the days are written in Spanish.
const day = (number: 1 | 2 | 3 | 4 | 5 | 6 | 7) => weekdayName(number, 'es', 'long')

const schedule: Schedule = {
  id: 'sch',
  name: 'Semester 1',
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
}

beforeEach(async () => {
  await db.schedules.clear()
  await db.scheduleSubjects.clear()
  await db.schedules.put(schedule)
})

function show() {
  render(<ScheduleView schedule={schedule} labels={en.schedules} />)
}

async function openForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: text.add }))
  return screen.findByRole('dialog', { name: text.addTitle })
}

function times(dialog: HTMLElement, start: string, end: string) {
  fireEvent.change(within(dialog).getByLabelText(text.start), { target: { value: start } })
  fireEvent.change(within(dialog).getByLabelText(text.end), { target: { value: end } })
}

async function save(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  await user.click(within(dialog).getByRole('button', { name: text.save }))
}

const block = (name: RegExp | string) => screen.findByRole('button', { name })

describe('adding a subject', () => {
  it('needs only the name and a day, and shows it in the calendar', async () => {
    const user = userEvent.setup()
    show()
    const dialog = await openForm(user)
    await user.type(within(dialog).getByLabelText(text.name), '  Calculus  ')
    await user.click(within(dialog).getByRole('button', { name: day(2) }))
    await user.click(within(dialog).getByRole('button', { name: day(4) }))
    await save(user, dialog)

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const saved = await listSubjects('sch')
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      name: 'Calculus',
      days: [2, 4],
      kind: null,
      modality: null,
      startMinutes: null,
      endMinutes: null,
      room: '',
      teacher: '',
    })
    // With no hours it goes in the row of the subjects with no time, on each of its days.
    for (const number of [2, 4] as const) {
      const row = await screen.findByRole('group', {
        name: `${day(number)}, ${en.schedules.calendar.noTime}`,
      })
      expect(within(row).getByRole('button', { name: 'Calculus' })).toBeInTheDocument()
    }
  })

  it('saves all the optional data too', async () => {
    const user = userEvent.setup()
    show()
    const dialog = await openForm(user)
    await user.type(within(dialog).getByLabelText(text.name), 'Chemistry')
    await user.click(within(dialog).getByRole('button', { name: day(1) }))
    times(dialog, '08:30', '10:00')
    await user.click(within(dialog).getByRole('button', { name: text.kinds.lab }))
    await user.click(within(dialog).getByRole('button', { name: en.schedules.modalities.virtual }))
    await user.type(within(dialog).getByLabelText(text.room), 'Lab 3')
    await user.type(within(dialog).getByLabelText(text.teacher), 'Dr. Ruiz')
    await user.click(within(dialog).getByRole('button', { name: text.colorOption(3) }))
    await save(user, dialog)

    await waitFor(async () => expect(await listSubjects('sch')).toHaveLength(1))
    expect((await listSubjects('sch'))[0]).toMatchObject({
      name: 'Chemistry',
      days: [1],
      kind: 'lab',
      modality: 'virtual',
      startMinutes: 510,
      endMinutes: 600,
      room: 'Lab 3',
      teacher: 'Dr. Ruiz',
      color: SUBJECT_COLORS[2],
    })
    const placed = await block(/Chemistry/)
    expect(placed.style.backgroundColor).toBe('rgb(234, 88, 12)')
  })

  it('takes back a choice that was made, because the kind and the modality are optional', async () => {
    const user = userEvent.setup()
    show()
    const dialog = await openForm(user)
    const lab = within(dialog).getByRole('button', { name: text.kinds.lab })
    await user.click(lab)
    expect(lab).toHaveAttribute('aria-pressed', 'true')
    await user.click(lab)
    expect(lab).toHaveAttribute('aria-pressed', 'false')
  })

  it('saves with Enter in a field', async () => {
    const user = userEvent.setup()
    show()
    const dialog = await openForm(user)
    await user.click(within(dialog).getByRole('button', { name: day(5) }))
    await user.type(within(dialog).getByLabelText(text.name), 'Art{Enter}')
    await waitFor(async () => expect(await listSubjects('sch')).toHaveLength(1))
  })

  it('suggests a color that the other subjects do not use', async () => {
    const user = userEvent.setup()
    await addSubject('sch', { name: 'First', days: [1] })
    show()
    await block('First')
    const dialog = await openForm(user)
    const first = SUBJECT_COLORS[0]!
    const second = SUBJECT_COLORS[1]!
    const pressed = within(dialog)
      .getAllByRole('button', { name: /^Color \d$/ })
      .filter((button) => button.getAttribute('aria-pressed') === 'true')
    expect(pressed).toHaveLength(1)
    expect(pressed[0]).toHaveStyle({ backgroundColor: second })
    expect(pressed[0]).not.toHaveStyle({ backgroundColor: first })
  })

  it.each([
    ['no name', '', [1], '', '', text.errors.emptyName],
    ['no day', 'Math', [], '', '', text.errors.noDays],
    ['only the start time', 'Math', [1], '08:00', '', text.errors.incompleteTime],
    ['an end before the start', 'Math', [1], '10:00', '09:00', text.errors.badTime],
  ] as const)(
    'does not save with %s, and says why',
    async (_case, name, days, start, end, message) => {
      const user = userEvent.setup()
      show()
      const dialog = await openForm(user)
      if (name) await user.type(within(dialog).getByLabelText(text.name), name)
      for (const number of days) {
        await user.click(within(dialog).getByRole('button', { name: day(number) }))
      }
      if (start || end) times(dialog, start, end)
      await save(user, dialog)
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(message)
      expect(await listSubjects('sch')).toHaveLength(0)
    },
  )

  it('cancels without saving anything', async () => {
    const user = userEvent.setup()
    show()
    const dialog = await openForm(user)
    await user.type(within(dialog).getByLabelText(text.name), 'Nope')
    await user.click(within(dialog).getByRole('button', { name: text.cancel }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await listSubjects('sch')).toHaveLength(0)
  })
})

describe('a subject that clashes with another one', () => {
  beforeEach(async () => {
    await addSubject('sch', {
      name: 'Math',
      days: [1, 3],
      startMinutes: 480,
      endMinutes: 600,
    })
  })

  async function fill(
    user: ReturnType<typeof userEvent.setup>,
    dialog: HTMLElement,
    start: string,
    end: string,
  ) {
    await user.type(within(dialog).getByLabelText(text.name), 'Physics')
    await user.click(within(dialog).getByRole('button', { name: day(1) }))
    await user.click(within(dialog).getByRole('button', { name: day(3) }))
    times(dialog, start, end)
    await save(user, dialog)
  }

  it('is not saved, and the message says which subject, which days and which hours', async () => {
    const user = userEvent.setup()
    show()
    const dialog = await openForm(user)
    await fill(user, dialog, '09:00', '11:00')

    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent(text.errors.clash)
    expect(alert).toHaveTextContent(
      /“Math”: lunes y miércoles, 8:00\s?AM – 10:00\s?AM|“Math”: lunes y miércoles, 8:00 – 10:00/,
    )
    expect(await listSubjects('sch')).toHaveLength(1)
    expect(screen.getByRole('dialog', { name: text.addTitle })).toBeInTheDocument()
  })

  it('names only the days where they really meet', async () => {
    const user = userEvent.setup()
    show()
    const dialog = await openForm(user)
    await user.type(within(dialog).getByLabelText(text.name), 'Physics')
    await user.click(within(dialog).getByRole('button', { name: day(3) }))
    await user.click(within(dialog).getByRole('button', { name: day(5) }))
    times(dialog, '09:00', '11:00')
    await save(user, dialog)
    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent('miércoles')
    expect(alert).not.toHaveTextContent('lunes')
    expect(alert).not.toHaveTextContent('viernes')
  })

  it('is saved once the hours are changed so they do not meet', async () => {
    const user = userEvent.setup()
    show()
    const dialog = await openForm(user)
    await fill(user, dialog, '09:00', '11:00')
    await within(dialog).findByRole('alert')
    // Starting when the other ends is not a clash.
    times(dialog, '10:00', '11:00')
    await save(user, dialog)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await listSubjects('sch')).toHaveLength(2)
  })

  it('does not clash on another day or with no hours', async () => {
    const user = userEvent.setup()
    show()
    const dialog = await openForm(user)
    await user.type(within(dialog).getByLabelText(text.name), 'Tuesday class')
    await user.click(within(dialog).getByRole('button', { name: day(2) }))
    times(dialog, '09:00', '11:00')
    await save(user, dialog)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await listSubjects('sch')).toHaveLength(2)
  })
})

describe('the data of a subject', () => {
  it('opens when its block is pressed, with everything that it has', async () => {
    const user = userEvent.setup()
    await addSubject('sch', {
      name: 'Psychology',
      days: [1, 3],
      kind: 'class',
      modality: 'in-person',
      startMinutes: 480,
      endMinutes: 600,
      room: 'A-201',
      teacher: 'Dr. Lopez',
    })
    show()
    // It is in two days, so there are two blocks.
    await user.click((await screen.findAllByRole('button', { name: /Psychology/ }))[0]!)
    const dialog = await screen.findByRole('dialog', { name: 'Psychology' })
    expect(dialog).toHaveTextContent('lunes y miércoles')
    expect(dialog).toHaveTextContent(/8:00.* – 10:00/)
    expect(dialog).toHaveTextContent(text.kinds.class)
    expect(dialog).toHaveTextContent(en.schedules.modalities.inPerson)
    expect(dialog).toHaveTextContent('A-201')
    expect(within(dialog).getByText(text.detail.teacher)).toBeInTheDocument()
    expect(dialog).toHaveTextContent('Dr. Lopez')
    await user.click(within(dialog).getByRole('button', { name: text.close }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('leaves out what the subject does not have', async () => {
    const user = userEvent.setup()
    await addSubject('sch', { name: 'Bare', days: [6] })
    show()
    await user.click(await block('Bare'))
    const dialog = await screen.findByRole('dialog', { name: 'Bare' })
    expect(within(dialog).getByText(text.detail.days)).toBeInTheDocument()
    for (const title of [
      text.detail.time,
      text.detail.kind,
      text.detail.modality,
      text.detail.room,
      text.detail.teacher,
    ]) {
      expect(within(dialog).queryByText(title)).toBeNull()
    }
  })
})

describe('changing a subject', () => {
  it('starts with its data, and saves the changes', async () => {
    const user = userEvent.setup()
    await addSubject('sch', {
      name: 'Phsyics',
      days: [1],
      startMinutes: 480,
      endMinutes: 600,
      teacher: 'Ruiz',
    })
    show()
    await user.click(await block(/Phsyics/))
    await user.click(await screen.findByRole('button', { name: text.edit }))
    const dialog = await screen.findByRole('dialog', { name: text.editTitle })
    const name = within(dialog).getByLabelText(text.name)
    expect(name).toHaveValue('Phsyics')
    expect(within(dialog).getByLabelText(text.start)).toHaveValue('08:00')
    expect(within(dialog).getByLabelText(text.end)).toHaveValue('10:00')
    expect(within(dialog).getByLabelText(text.teacher)).toHaveValue('Ruiz')
    expect(within(dialog).getByRole('button', { name: day(1) })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.clear(name)
    await user.type(name, 'Physics')
    await user.click(within(dialog).getByRole('button', { name: day(2) }))
    await save(user, dialog)

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const [changed] = await listSubjects('sch')
    expect(changed).toMatchObject({
      name: 'Physics',
      days: [1, 2],
      teacher: 'Ruiz',
      startMinutes: 480,
    })
    expect(await screen.findAllByRole('button', { name: /Physics/ })).toHaveLength(2)
  })

  it('does not clash with itself, but does with another one', async () => {
    const user = userEvent.setup()
    await addSubject('sch', { name: 'One', days: [1], startMinutes: 480, endMinutes: 600 })
    await addSubject('sch', { name: 'Two', days: [1], startMinutes: 600, endMinutes: 720 })
    show()
    await user.click(await block(/^One/))
    await user.click(await screen.findByRole('button', { name: text.edit }))
    const dialog = await screen.findByRole('dialog', { name: text.editTitle })

    // The same hours are fine: it is the same subject.
    times(dialog, '08:30', '09:30')
    await save(user, dialog)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await user.click(await block(/^One/))
    await user.click(await screen.findByRole('button', { name: text.edit }))
    const again = await screen.findByRole('dialog', { name: text.editTitle })
    times(again, '09:00', '11:00')
    await save(user, again)
    expect(await within(again).findByRole('alert')).toHaveTextContent('“Two”')
    expect((await listSubjects('sch')).find((item) => item.name === 'One')?.startMinutes).toBe(510)
  })
})

describe('deleting a subject', () => {
  it('asks first, and then it is gone from the calendar', async () => {
    const user = userEvent.setup()
    await addSubject('sch', { name: 'Gone', days: [1], startMinutes: 480, endMinutes: 540 })
    await addSubject('sch', { name: 'Stays', days: [2], startMinutes: 480, endMinutes: 540 })
    show()
    await user.click(await block(/Gone/))
    await user.click(await screen.findByRole('button', { name: text.delete }))
    const dialog = await screen.findByRole('dialog', { name: text.deleteTitle })
    expect(dialog).toHaveTextContent('Gone')
    await user.click(within(dialog).getByRole('button', { name: text.deleteConfirm }))

    await waitFor(async () =>
      expect((await listSubjects('sch')).map((item) => item.name)).toEqual(['Stays']),
    )
    await waitFor(() => expect(screen.queryByRole('button', { name: /Gone/ })).toBeNull())
    expect(screen.getByRole('button', { name: /Stays/ })).toBeInTheDocument()
  })

  it('keeps it when the question is cancelled', async () => {
    const user = userEvent.setup()
    await addSubject('sch', { name: 'Keep', days: [1] })
    show()
    await user.click(await block('Keep'))
    await user.click(await screen.findByRole('button', { name: text.delete }))
    const dialog = await screen.findByRole('dialog', { name: text.deleteTitle })
    await user.click(within(dialog).getByRole('button', { name: text.cancel }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await listSubjects('sch')).toHaveLength(1)
  })
})
