import type { TagLabels } from '../features/tags/NoteTags'

// Labels for tests.
export const tagLabels: TagLabels = {
  region: 'Tags',
  add: 'Add tag',
  nameField: 'Tag name',
  confirm: 'Add',
  cancel: 'Cancel',
  suggestions: 'Existing tags',
  create: (name) => `Create "${name}"`,
  remove: (name) => `Remove the tag ${name}`,
  changeColor: (name) => `Change the color of ${name}`,
  tooMany: (max) => `A note can have up to ${max} tags`,
  colorTitle: 'Tag color',
  colorDone: 'Done',
}
