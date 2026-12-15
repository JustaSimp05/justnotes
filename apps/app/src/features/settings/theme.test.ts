import { describe, expect, it } from 'vitest'
import {
  applyAccent,
  applyEditorFont,
  applyEditorWidth,
  applyInterfaceSize,
  applyLanguage,
  applyMotion,
  applyTextSize,
  applyTheme,
} from './theme'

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

describe('applyTextSize', () => {
  it('sets the attribute for small and large', () => {
    const root = document.createElement('div')
    applyTextSize('large', root)
    expect(root).toHaveAttribute('data-text-size', 'large')
    applyTextSize('small', root)
    expect(root).toHaveAttribute('data-text-size', 'small')
  })

  it('removes the attribute for the normal size', () => {
    const root = document.createElement('div')
    applyTextSize('large', root)
    applyTextSize('normal', root)
    expect(root).not.toHaveAttribute('data-text-size')
  })
})

describe('applyEditorFont', () => {
  it('sets the attribute for serif and mono, and removes it for sans', () => {
    const root = document.createElement('div')
    applyEditorFont('serif', root)
    expect(root).toHaveAttribute('data-editor-font', 'serif')
    applyEditorFont('mono', root)
    expect(root).toHaveAttribute('data-editor-font', 'mono')
    applyEditorFont('sans', root)
    expect(root).not.toHaveAttribute('data-editor-font')
  })
})

describe('applyEditorWidth', () => {
  it('sets the attribute for narrow and medium, and removes it for wide', () => {
    const root = document.createElement('div')
    applyEditorWidth('narrow', root)
    expect(root).toHaveAttribute('data-editor-width', 'narrow')
    applyEditorWidth('medium', root)
    expect(root).toHaveAttribute('data-editor-width', 'medium')
    applyEditorWidth('wide', root)
    expect(root).not.toHaveAttribute('data-editor-width')
  })
})

describe('applyInterfaceSize', () => {
  it('sets the attribute for every size but normal', () => {
    const root = document.createElement('div')
    applyInterfaceSize('compact', root)
    expect(root).toHaveAttribute('data-ui-size', 'compact')
    applyInterfaceSize('xlarge', root)
    expect(root).toHaveAttribute('data-ui-size', 'xlarge')
    applyInterfaceSize('normal', root)
    expect(root).not.toHaveAttribute('data-ui-size')
  })
})

describe('applyMotion', () => {
  it('sets the attribute for reduced and full, and removes it for the device', () => {
    const root = document.createElement('div')
    applyMotion('reduced', root)
    expect(root).toHaveAttribute('data-motion', 'reduced')
    applyMotion('full', root)
    expect(root).toHaveAttribute('data-motion', 'full')
    applyMotion('system', root)
    expect(root).not.toHaveAttribute('data-motion')
  })
})

describe('applyAccent', () => {
  it('sets the attribute for every accent but red', () => {
    const root = document.createElement('div')
    applyAccent('blue', root)
    expect(root).toHaveAttribute('data-accent', 'blue')
  })

  it('removes the attribute for red, the default', () => {
    const root = document.createElement('div')
    applyAccent('blue', root)
    applyAccent('red', root)
    expect(root).not.toHaveAttribute('data-accent')
  })
})

describe('applyLanguage', () => {
  it('sets the language and the direction of the page', () => {
    const root = document.createElement('div')
    applyLanguage('en', root)
    expect(root.lang).toBe('en')
    expect(root.dir).toBe('ltr')
  })

  it('uses the tag that picks the right fonts for Chinese', () => {
    const root = document.createElement('div')
    applyLanguage('zh', root)
    expect(root.lang).toBe('zh-Hans')
  })
})
