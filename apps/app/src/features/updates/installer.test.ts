import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppRelease } from './release'

const plugin = vi.hoisted(() => ({
  downloadAndInstall: vi.fn(),
  addListener: vi.fn(),
}))

vi.mock('@capacitor/core', async (original) => ({
  ...(await original<typeof import('@capacitor/core')>()),
  registerPlugin: () => plugin,
}))

const { installOnAndroid, NeedsInstallPermission } = await import('./installer')

const release = (assets: AppRelease['assets']): AppRelease => ({
  version: '0.9.0',
  publishedAt: null,
  pageUrl: 'https://example.test',
  notes: { version: '0.9.0', date: null, groups: [] },
  assets,
})

const apk = { name: 'JustNotes-0.9.0.apk', url: 'https://example.test/a.apk', size: 1 }
const remove = vi.fn(async () => {})

beforeEach(() => {
  plugin.downloadAndInstall.mockReset()
  plugin.addListener.mockReset()
  remove.mockClear()
  plugin.addListener.mockResolvedValue({ remove })
  plugin.downloadAndInstall.mockResolvedValue(undefined)
})

describe('installOnAndroid', () => {
  it('downloads the APK of the release and reports how far it is', async () => {
    plugin.addListener.mockImplementation(async (_event, listener) => {
      listener({ percent: 30 })
      return { remove }
    })
    const report = vi.fn()
    await installOnAndroid(release([{ name: 'notes.txt', url: 'x', size: 1 }, apk]), report)
    expect(plugin.downloadAndInstall).toHaveBeenCalledWith({ url: apk.url })
    expect(report).toHaveBeenCalledWith(30)
    expect(remove).toHaveBeenCalled()
  })

  it('fails when the release has no APK yet', async () => {
    await expect(installOnAndroid(release([]), vi.fn())).rejects.toThrow('not published')
    expect(plugin.downloadAndInstall).not.toHaveBeenCalled()
  })

  it('says when the phone has to be allowed to install apps first', async () => {
    plugin.downloadAndInstall.mockRejectedValue({ code: 'NEEDS_PERMISSION' })
    await expect(installOnAndroid(release([apk]), vi.fn())).rejects.toBeInstanceOf(
      NeedsInstallPermission,
    )
    expect(remove).toHaveBeenCalled()
  })

  it('lets any other failure through', async () => {
    const failure = { code: 'DOWNLOAD_FAILED' }
    plugin.downloadAndInstall.mockRejectedValue(failure)
    await expect(installOnAndroid(release([apk]), vi.fn())).rejects.toBe(failure)
  })
})
