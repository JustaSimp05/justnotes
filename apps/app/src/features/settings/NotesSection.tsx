import { OptionList } from './OptionList'
import { useSetting } from './useSettings'
import type { NoteListView, NoteSort } from './settings'

export type NotesSettingsLabels = {
  sortTitle: string
  sortDescription: string
  sorts: Record<NoteSort, { name: string; description: string }>
  viewTitle: string
  viewDescription: string
  views: Record<NoteListView, { name: string; description: string }>
}

const SORT_ORDER: NoteSort[] = ['edited', 'created', 'title']
const VIEW_ORDER: NoteListView[] = ['title', 'preview']

export function NotesSection({ labels }: { labels: NotesSettingsLabels }) {
  const [sort, setSort] = useSetting('noteSort')
  const [view, setView] = useSetting('noteListView')

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.sortTitle}</h3>
          <p className="text-sm text-ink-muted">{labels.sortDescription}</p>
        </div>
        <OptionList
          title={labels.sortTitle}
          name="noteSort"
          options={SORT_ORDER.map((value) => ({ value, ...labels.sorts[value] }))}
          value={sort}
          onChange={setSort}
        />
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.viewTitle}</h3>
          <p className="text-sm text-ink-muted">{labels.viewDescription}</p>
        </div>
        <OptionList
          title={labels.viewTitle}
          name="noteListView"
          options={VIEW_ORDER.map((value) => ({ value, ...labels.views[value] }))}
          value={view}
          onChange={setView}
        />
      </section>
    </div>
  )
}
