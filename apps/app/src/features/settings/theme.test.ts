import { describe, expect, it } from 'vitest'
import { applyTheme } from './theme'

describe('applyTheme', () => {
  it('sets the attribute for light and dark', () => {
    const root = document.createElement('div')
    applyTheme('dark', root)
    expect(root).toHaveAttribute('data-theme', 'dark')
    applyTheme('light', root)
    expect(root).toHaveAttribute('data-theme', 'light')
  })

  it('removes the attribute for the system theme', () => {
    const root = document.createElement('div')
    applyTheme('dark', root)
    applyTheme('system', root)
    expect(root).not.toHaveAttribute('data-theme')
  })
})
