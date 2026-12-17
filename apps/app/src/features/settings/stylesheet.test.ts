import { describe, expect, it } from 'vitest'
import css from '../../index.css?raw'

// jsdom does not apply the style sheet, so these tests read it as text: they guard the rules that the
// settings depend on, and that no screen can check without a real browser.

describe('index.css', () => {
  it('scales the whole interface with the root text size of each choice', () => {
    expect(css).toMatch(/\[data-ui-size='compact'\]\s*\{\s*font-size: 90%/)
    expect(css).toMatch(/\[data-ui-size='large'\]\s*\{\s*font-size: 115%/)
    expect(css).toMatch(/\[data-ui-size='xlarge'\]\s*\{\s*font-size: 130%/)
  })

  it('takes the motion away when the device asks for it, unless the user chose full', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*:root:not\(\[data-motion='full'\]\)/,
    )
  })

  it('takes the motion away on any device when the user chose reduced', () => {
    expect(css).toContain(":root[data-motion='reduced']")
  })

  it('never leaves a transition at zero, so the events that wait for its end still fire', () => {
    expect(css).not.toMatch(/transition-duration:\s*0(s|ms)?\s*[!;]/)
    expect(css).toMatch(/transition-duration: 0\.01ms/)
  })
})

describe('index.css and the color of conflicts', () => {
  it('paints conflicts with the hue the app sets, with a shade for each theme', () => {
    expect(css).toMatch(
      /:root\[data-conflict-hue\]\s*\{[^}]*--conflict: hsl\(var\(--conflict-hue\)/,
    )
    expect(css).toMatch(
      /:root\[data-conflict-hue\]\[data-theme='dark'\]\s*\{[^}]*--conflict-soft: hsl\(var\(--conflict-hue\)/,
    )
    expect(css).toMatch(
      /prefers-color-scheme: dark\)\s*\{\s*:root\[data-conflict-hue\]:not\(\[data-theme\]\)/,
    )
  })

  it('keeps the yellow when no hue is set', () => {
    expect(css).toMatch(/--conflict: #eab308/)
    expect(css).toMatch(/--conflict: #facc15/)
  })
})
