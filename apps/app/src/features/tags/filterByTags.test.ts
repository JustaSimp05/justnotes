import { describe, expect, it } from 'vitest'
import { createNote } from '../notes/note'
import { existingTagIds, filterByTags, toggleTagId } from './filterByTags'
import { createTag } from './tag'

const withTags = (id: string, tagIds: string[]) => ({ ...createNote({}, 1, id), tagIds })
const a = withTags('a', ['t1'])
const b = withTags('b', ['t1', 't2'])
const c = withTags('c', [])

describe('filterByTags', () => {
  it('gives all the notes, as they came, when no tag is chosen', () => {
    expect(filterByTags([c, a, b], [])).toEqual([c, a, b])
  })

  it('gives the notes that have the tag', () => {
    expect(filterByTags([a, b, c], ['t1'])).toEqual([a, b])
  })

  it('needs every chosen tag: more tags, fewer notes', () => {
    expect(filterByTags([a, b, c], ['t1', 't2'])).toEqual([b])
    expect(filterByTags([a, b, c], ['t2', 't3'])).toEqual([])
  })

  it('does not change the list it was given', () => {
    const list = [a, b, c]
    filterByTags(list, [])
    filterByTags(list, ['t1'])
    expect(list).toEqual([a, b, c])
  })
})

describe('existingTagIds', () => {
  it('drops the tags that are no longer there', () => {
    const tags = [createTag({ name: 'x' }, 1, 't1')]
    expect(existingTagIds(['t1', 'gone'], tags)).toEqual(['t1'])
  })
})

describe('toggleTagId', () => {
  it('adds a tag at the end and takes it off when it was there, without changing the list', () => {
    const chosen = ['t1']
    expect(toggleTagId(chosen, 't2')).toEqual(['t1', 't2'])
    expect(toggleTagId(['t1', 't2'], 't1')).toEqual(['t2'])
    expect(chosen).toEqual(['t1'])
  })
})
