import type { TagManagerLabels } from '../features/tags/TagManagerDialog'

// Labels for tests.
export const tagManagerLabels: TagManagerLabels = {
  title: 'Tags',
  hint: 'Change a tag or delete it.',
  empty: 'There are no tags yet',
  notes: (count) => (count === 1 ? '1 note' : `${count} notes`),
  rename: 'Rename',
  renameField: (name) => `New name for ${name}`,
  save: 'Save',
  cancel: 'Cancel',
  delete: 'Delete',
  changeColor: (name) => `Change the color of ${name}`,
  emptyName: 'Write a name',
  duplicate: 'A tag with that name already exists',
  notFound: 'The tag does not exist any more',
  deleteTitle: 'Delete the tag?',
  deleteMessage: (name, count) => `"${name}" will be taken off ${count} notes.`,
  deleteConfirm: 'Delete tag',
  merge: 'Merge',
  mergeTitle: (name) => `Merge ${name}`,
  mergeChoose: 'Merge into this tag',
  mergeMessage: (name, count) => `${count} notes with ${name} will get the tag you choose.`,
  mergeConfirm: 'Merge tags',
  colorTitle: 'Tag color',
  colorDone: 'Done',
  close: 'Close',
}
