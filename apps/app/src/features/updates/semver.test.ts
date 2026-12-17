import { describe, expect, it } from 'vitest'
import { compareVersions, isVersion } from './semver'

describe('compareVersions', () => {
  it('orders by number, not by text', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBeGreaterThan(0)
    expect(compareVersions('1.2.3', '1.2.4')).toBeLessThan(0)
    expect(compareVersions('2.0.0', '2.0.0')).toBe(0)
  })

  it('puts a pre-release before its final version', () => {
    expect(compareVersions('0.9.0-alpha.1', '0.9.0')).toBeLessThan(0)
    expect(compareVersions('0.9.0', '0.9.0-beta.4')).toBeGreaterThan(0)
  })

  it('orders pre-releases by their parts', () => {
    expect(compareVersions('0.9.0-alpha.2', '0.9.0-alpha.10')).toBeLessThan(0)
    expect(compareVersions('0.9.0-alpha.9', '0.9.0-beta.1')).toBeLessThan(0)
    expect(compareVersions('0.9.0-alpha', '0.9.0-alpha.1')).toBeLessThan(0)
  })

  it('ignores a leading v and build data', () => {
    expect(compareVersions('v0.9.0', '0.9.0+build5')).toBe(0)
  })

  it('counts what is not a version as older', () => {
    expect(compareVersions('nightly', '0.1.0')).toBeLessThan(0)
    expect(compareVersions('0.1.0', 'nightly')).toBeGreaterThan(0)
    expect(isVersion('latest')).toBe(false)
  })
})
