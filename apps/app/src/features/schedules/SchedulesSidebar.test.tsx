import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import { getDefaultStore } from '../settings/settingsContext'
import { SchedulesSidebar } from './SchedulesSidebar'

const labels = en.schedules
const schedule = (id: string, name: string) => ({
  id,
  name,
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
})

beforeEach(() => getDefaultStore().set('currentScheduleId', ''))

describe('the current schedule', () => {
  it('is marked from the menu of a schedule, one at a time, and can be unmarked', async () => {
    render(
      <SchedulesSidebar
        schedules={[schedule('a', 'First'), schedule('b', 'Second')]}
        selectedId={null}
        labels={labels}
        onSelect={() => {}}
        onCreate={() => {}}
        onRename={() => {}}
        onDelete={() => {}}
      />,
    )
    const user = userEvent.setup()
    const choose = async (row: number, item: string) => {
      await user.click(screen.getAllByRole('button', { name: labels.moreOptions })[row])
      await user.click(screen.getByRole('menuitem', { name: item }))
    }
    const marked = () => screen.queryByText(labels.current)?.closest('button')

    expect(marked()).toBeUndefined()
    await choose(0, labels.markCurrent)
    expect(marked()).toHaveTextContent('First')
    await choose(1, labels.markCurrent)
    expect(marked()).toHaveTextContent('Second')
    await choose(1, labels.unmarkCurrent)
    expect(marked()).toBeUndefined()
  })
})
