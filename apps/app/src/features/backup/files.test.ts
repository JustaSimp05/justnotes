import { describe, expect, it, vi } from 'vitest'
import { MAX_UNPACKED_BYTES } from './format'
import { createAndroidBackupFiles, fromBase64, PIECE_BYTES, toBase64 } from './files'
import type { BackupFilesPlugin } from './files'
import { BackupError } from './types'

function bytesOf(length: number): Uint8Array {
  return Uint8Array.from({ length }, (_, index) => (index * 31 + 7) % 256)
}

// A phone with one file on it, the way the plugin of Android works with it.
function fakePhone(options: { file?: Uint8Array; size?: number } = {}) {
  const written: Uint8Array[] = []
  let at = 0
  const events: string[] = []
  const cancelled = Object.assign(new Error('Nothing was chosen'), { code: 'CANCELLED' })
  const plugin: BackupFilesPlugin = {
    startSave: vi.fn(async () => {
      events.push('startSave')
    }),
    write: vi.fn(async ({ data }) => {
      written.push(fromBase64(data))
    }),
    finishSave: vi.fn(async () => {
      events.push('finishSave')
    }),
    cancelSave: vi.fn(async () => {
      events.push('cancelSave')
    }),
    startOpen: vi.fn(async () => {
      if (options.file === undefined) throw cancelled
      return { size: options.size ?? options.file.length }
    }),
    read: vi.fn(async ({ length }) => {
      const file = options.file as Uint8Array
      const piece = file.subarray(at, at + length)
      at += piece.length
      return { data: toBase64(piece), done: piece.length < length }
    }),
    closeOpen: vi.fn(async () => {
      events.push('closeOpen')
    }),
  }
  return { plugin, written, events, cancelled }
}

describe('base64', () => {
  it('gives back the same bytes, whatever they are', () => {
    const all = Uint8Array.from({ length: 256 }, (_, index) => index)
    expect(fromBase64(toBase64(all))).toEqual(all)
    expect(fromBase64(toBase64(new Uint8Array()))).toEqual(new Uint8Array())
  })

  it('handles more bytes than one call of fromCharCode can take', () => {
    const big = bytesOf(PIECE_BYTES)
    expect(fromBase64(toBase64(big))).toEqual(big)
  })
})

describe('the phone saves a backup', () => {
  it('sends it in pieces that put together the same file', async () => {
    const { plugin, written, events } = fakePhone()
    const bytes = bytesOf(PIECE_BYTES * 2 + 5)
    const saved = await createAndroidBackupFiles(plugin).save('copy.zip', bytes)
    expect(saved).toBe(true)
    expect(plugin.startSave).toHaveBeenCalledWith({ fileName: 'copy.zip' })
    expect(written).toHaveLength(3)
    const joined = new Uint8Array(bytes.length)
    let at = 0
    for (const piece of written) {
      joined.set(piece, at)
      at += piece.length
    }
    expect(joined).toEqual(bytes)
    expect(events).toEqual(['startSave', 'finishSave'])
  })

  it('writes nothing and says so when the user closes the chooser', async () => {
    const { plugin, cancelled } = fakePhone()
    vi.mocked(plugin.startSave).mockRejectedValueOnce(cancelled)
    expect(await createAndroidBackupFiles(plugin).save('copy.zip', bytesOf(10))).toBe(false)
    expect(plugin.write).not.toHaveBeenCalled()
  })

  it('closes the file and reports the error when writing fails', async () => {
    const { plugin, events } = fakePhone()
    vi.mocked(plugin.write).mockRejectedValueOnce(new Error('disk full'))
    await expect(createAndroidBackupFiles(plugin).save('copy.zip', bytesOf(10))).rejects.toThrow(
      'disk full',
    )
    expect(events).toContain('cancelSave')
    expect(events).not.toContain('finishSave')
  })

  it('reports an error of the chooser that is not a cancel', async () => {
    const { plugin } = fakePhone()
    vi.mocked(plugin.startSave).mockRejectedValueOnce(new Error('no app'))
    await expect(createAndroidBackupFiles(plugin).save('copy.zip', bytesOf(1))).rejects.toThrow(
      'no app',
    )
  })
})

describe('the phone opens a backup', () => {
  it('reads a file of several pieces whole, and closes it', async () => {
    const file = bytesOf(PIECE_BYTES * 2 + 17)
    const { plugin, events } = fakePhone({ file })
    expect(await createAndroidBackupFiles(plugin).pick()).toEqual(file)
    expect(events).toEqual(['closeOpen'])
  })

  it('reads a file that is exactly a whole number of pieces', async () => {
    const file = bytesOf(PIECE_BYTES * 2)
    const { plugin } = fakePhone({ file })
    expect(await createAndroidBackupFiles(plugin).pick()).toEqual(file)
  })

  it('reads an empty file', async () => {
    const { plugin } = fakePhone({ file: new Uint8Array() })
    expect(await createAndroidBackupFiles(plugin).pick()).toEqual(new Uint8Array())
  })

  it('gives null when nothing was chosen', async () => {
    const { plugin } = fakePhone()
    expect(await createAndroidBackupFiles(plugin).pick()).toBeNull()
    expect(plugin.read).not.toHaveBeenCalled()
  })

  it('refuses a file that says it is too big, without reading it', async () => {
    const { plugin, events } = fakePhone({ file: bytesOf(10), size: MAX_UNPACKED_BYTES + 1 })
    await expect(createAndroidBackupFiles(plugin).pick()).rejects.toBeInstanceOf(BackupError)
    expect(plugin.read).not.toHaveBeenCalled()
    expect(events).toEqual(['closeOpen'])
  })

  it('closes the file when reading fails', async () => {
    const { plugin, events } = fakePhone({ file: bytesOf(10) })
    vi.mocked(plugin.read).mockRejectedValueOnce(new Error('gone'))
    await expect(createAndroidBackupFiles(plugin).pick()).rejects.toThrow('gone')
    expect(events).toEqual(['closeOpen'])
  })
})
