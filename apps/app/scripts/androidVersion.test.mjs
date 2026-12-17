import { describe, expect, it } from 'vitest'
import { androidVersion } from './androidVersion.mjs'

describe('androidVersion', () => {
  it('turns a version into a number that goes up with every release', () => {
    const versions = [
      '0.8.0-alpha.1',
      '0.8.0-alpha.2',
      '0.8.0-beta.1',
      '0.8.0-rc.1',
      '0.8.0',
      '0.8.1-alpha.1',
      '0.9.0-alpha.1',
      '0.10.0-alpha.1',
    ]
    const codes = versions.map((version) => androidVersion(version).code)
    expect(codes).toEqual([...codes].sort((a, b) => a - b))
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('gives the numbers the docs promise', () => {
    expect(androidVersion('0.9.0-alpha.1')).toEqual({ name: '0.9.0-alpha.1', code: 90001 })
    expect(androidVersion('0.9.0')).toEqual({ name: '0.9.0', code: 90099 })
  })

  it('refuses what it does not understand', () => {
    expect(() => androidVersion('latest')).toThrow()
    expect(() => androidVersion('1.0.0-nightly.1')).toThrow()
  })
})
