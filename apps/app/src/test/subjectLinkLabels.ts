import type { SubjectFilterLabels } from '../features/noteSubjects/SubjectFilter'
import type { SubjectLinkLabels } from '../features/noteSubjects/SubjectLinkDialog'

export const subjectLinkLabels: SubjectLinkLabels & SubjectFilterLabels = {
  menu: 'Link to a subject',
  none: 'No subjects yet',
  remove: 'Remove from the subject',
  close: 'Close',
  search: 'Search subjects',
  noMatch: 'No subject matches',
  showRest: 'Show the rest',
  filter: 'Filter by subject',
  all: 'All subjects',
  noResults: 'No notes in this subject',
}
