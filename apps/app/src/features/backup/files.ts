import { Capacitor, registerPlugin } from '@capacitor/core'
import { MAX_UNPACKED_BYTES } from './format'
import { BackupError } from './types'

// Saving and choosing the file of a backup. The web (which also serves the desktop app) downloads
// and uses a file input. The phone cannot download from its WebView, so it has its own way (see
// BackupFilesPlugin.java): the file chooser of Android, with the file going through in pieces.

// Saves the bytes as a file with that name. It gives false when the user chose not to save.
// The kind of file is a zip unless another one is said (a note exported as markdown).
export type SaveBackupFile = (
  fileName: string,
  bytes: Uint8Array,
  mimeType?: string,
) => Promise<boolean>

// Lets the user choose a backup and gives back its bytes, or null when they chose nothing.
export type PickBackupFile = () => Promise<Uint8Array | null>

export const saveBackupFileOnWeb: SaveBackupFile = async (fileName, bytes, mimeType) => {
  const url = URL.createObjectURL(
    new Blob([bytes as BlobPart], { type: mimeType ?? 'application/zip' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // The browser needs a moment to start the download before the address goes away.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

export const pickBackupFileOnWeb: PickBackupFile = () =>
  new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.zip,application/zip'
    input.addEventListener('change', () => {
      const file = input.files?.[0]
      if (file === undefined) {
        resolve(null)
        return
      }
      const reader = new FileReader()
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
      reader.onerror = () => reject(reader.error)
      reader.readAsArrayBuffer(file)
    })
    // Closing the chooser without a file is not reported everywhere; newer browsers say it.
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })

// What the code of the phone offers (BackupFilesPlugin.java). Choosing a file that is then not
// chosen is rejected with the code CANCELLED.
export type BackupFilesPlugin = {
  startSave(options: { fileName: string; mimeType?: string }): Promise<void>
  write(options: { data: string }): Promise<void>
  finishSave(): Promise<void>
  cancelSave(): Promise<void>
  startOpen(): Promise<{ size: number }>
  read(options: { length: number }): Promise<{ data: string; done: boolean }>
  closeOpen(): Promise<void>
}

// The size of each piece. A multiple of 3, so every piece is whole base64 without padding.
export const PIECE_BYTES = 768 * 1024

export function toBase64(bytes: Uint8Array): string {
  let text = ''
  // String.fromCharCode cannot take a whole piece at once.
  for (let start = 0; start < bytes.length; start += 8192) {
    text += String.fromCharCode(...bytes.subarray(start, start + 8192))
  }
  return btoa(text)
}

export function fromBase64(text: string): Uint8Array {
  const raw = atob(text)
  const bytes = new Uint8Array(raw.length)
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
  return bytes
}

function wasCancelled(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'CANCELLED'
}

export function createAndroidBackupFiles(plugin: BackupFilesPlugin): {
  save: SaveBackupFile
  pick: PickBackupFile
} {
  const save: SaveBackupFile = async (fileName, bytes, mimeType) => {
    try {
      await plugin.startSave(mimeType === undefined ? { fileName } : { fileName, mimeType })
    } catch (error) {
      if (wasCancelled(error)) return false
      throw error
    }
    try {
      for (let start = 0; start < bytes.length; start += PIECE_BYTES) {
        await plugin.write({ data: toBase64(bytes.subarray(start, start + PIECE_BYTES)) })
      }
      await plugin.finishSave()
      return true
    } catch (error) {
      await plugin.cancelSave().catch(() => {})
      throw error
    }
  }

  const pick: PickBackupFile = async () => {
    let size: number
    try {
      size = (await plugin.startOpen()).size
    } catch (error) {
      if (wasCancelled(error)) return null
      throw error
    }
    try {
      // A backup that says it is too big is refused before it is read at all.
      if (size > MAX_UNPACKED_BYTES) {
        throw new BackupError('corrupt', 'The backup is too big to be read')
      }
      const pieces: Uint8Array[] = []
      let total = 0
      for (;;) {
        const piece = await plugin.read({ length: PIECE_BYTES })
        const bytes = fromBase64(piece.data)
        pieces.push(bytes)
        total += bytes.length
        // The size is not always known, so what was really read is counted too.
        if (total > MAX_UNPACKED_BYTES) {
          throw new BackupError('corrupt', 'The backup is too big to be read')
        }
        if (piece.done) break
      }
      const all = new Uint8Array(total)
      let at = 0
      for (const bytes of pieces) {
        all.set(bytes, at)
        at += bytes.length
      }
      return all
    } finally {
      await plugin.closeOpen().catch(() => {})
    }
  }

  return { save, pick }
}

export function isAndroidApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

// The way of this device: the file chooser of Android on the phone, the browser's way elsewhere.
export function defaultBackupFiles(): { save: SaveBackupFile; pick: PickBackupFile } {
  if (isAndroidApp())
    return createAndroidBackupFiles(registerPlugin<BackupFilesPlugin>('BackupFiles'))
  return { save: saveBackupFileOnWeb, pick: pickBackupFileOnWeb }
}
