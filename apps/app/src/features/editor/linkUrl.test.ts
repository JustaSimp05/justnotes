import { describe, expect, it } from 'vitest'
import { normalizeLinkUrl } from './linkUrl'

describe('normalizeLinkUrl', () => {
  it.each([
    ['https://example.com', 'https://example.com'],
    ['http://example.com/a?b=1#c', 'http://example.com/a?b=1#c'],
    ['  https://example.com  ', 'https://example.com'],
    ['HTTPS://example.com', 'HTTPS://example.com'],
    ['example.com', 'https://example.com'],
    ['www.example.com/path', 'https://www.example.com/path'],
    ['localhost', 'https://localhost'],
    ['http://localhost:3000', 'http://localhost:3000'],
    ['mailto:me@example.com', 'mailto:me@example.com'],
    ['me@example.com', 'mailto:me@example.com'],
    ['tel:+5551234', 'tel:+5551234'],
  ])('accepts %j', (input, expected) => {
    expect(normalizeLinkUrl(input)).toBe(expected)
  })

  it.each([
    '',
    '   ',
    'hello',
    'two words.com',
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,hi',
    'file:///etc/passwd',
    'https://',
    'https:example',
    'http://nodot',
    'mailto:',
    'ftp://example.com',
  ])('rejects %j', (input) => {
    expect(normalizeLinkUrl(input)).toBeNull()
  })
})
