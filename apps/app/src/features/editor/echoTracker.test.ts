import { describe, expect, it } from 'vitest'
import { createEchoTracker } from './echoTracker'

describe('createEchoTracker', () => {
  it('does not take the starting value as a change', () => {
    const tracker = createEchoTracker('a')
    expect(tracker.isExternal('a')).toBe(false)
  })

  it('takes a value it never wrote as a change from outside', () => {
    const tracker = createEchoTracker('a')
    expect(tracker.isExternal('b')).toBe(true)
  })

  it('does not take the same outside value twice', () => {
    const tracker = createEchoTracker('a')
    expect(tracker.isExternal('b')).toBe(true)
    expect(tracker.isExternal('b')).toBe(false)
  })

  it('does not take the copy of what it wrote as a change', () => {
    const tracker = createEchoTracker('a')
    tracker.wrote('ab')
    expect(tracker.isExternal('ab')).toBe(false)
  })

  it('does not take a late copy as a change while the user keeps typing', () => {
    const tracker = createEchoTracker('')
    tracker.wrote('h')
    tracker.wrote('he')
    tracker.wrote('hey')
    // The note is a step behind the editor: "h" and "he" arrive after "hey" was written.
    expect(tracker.isExternal('h')).toBe(false)
    expect(tracker.isExternal('he')).toBe(false)
    expect(tracker.isExternal('hey')).toBe(false)
  })

  it('does not take as a change a copy that was skipped on the way', () => {
    const tracker = createEchoTracker('')
    tracker.wrote('h')
    tracker.wrote('he')
    // The note jumped over "h".
    expect(tracker.isExternal('he')).toBe(false)
    expect(tracker.isExternal('h')).toBe(true)
  })

  it('takes a change from outside that arrives while the user types', () => {
    const tracker = createEchoTracker('')
    tracker.wrote('h')
    expect(tracker.isExternal('other device')).toBe(true)
    // What it wrote before is not an echo any more.
    expect(tracker.isExternal('h')).toBe(true)
  })

  it('remembers a limited number of writes', () => {
    const tracker = createEchoTracker('')
    for (let i = 0; i < 500; i += 1) tracker.wrote(String(i))
    expect(tracker.isExternal('499')).toBe(false)
    expect(tracker.isExternal('0')).toBe(true)
  })
})
