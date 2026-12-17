import type { TagFilterLabels } from '../features/tags/TagFilter'

// Labels for tests.
export const tagFilterLabels: TagFilterLabels = {
  filter: 'Filter by tag',
  list: 'Tags to filter by',
  clear: 'Clear the filter',
  remove: (name) => `Stop filtering by ${name}`,
  noResults: 'No note has all of those tags',
}
