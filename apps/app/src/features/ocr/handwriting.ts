import { Capacitor, registerPlugin } from '@capacitor/core'

// Reading handwriting from a photo, with the reader of Android (see TextReaderPlugin.java). It
// happens on the phone. It is not made for handwriting, so what it finds has to be checked.

// Bigger photos are not read better, only much slower.
const MAX_SIDE = 2400

// Gives the text found, or null while the phone is still downloading the reader.
export type ReadHandwriting = (file: Blob) => Promise<string | null>

export type TextReaderPlugin = {
  read(options: { data: string }): Promise<{ text?: string; downloading?: boolean }>
}

// The photo drawn upright and not too big, as base64.
async function prepare(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.92).split(',')[1] ?? ''
}

export function createHandwritingReader(
  plugin: TextReaderPlugin,
  toData: (file: Blob) => Promise<string> = prepare,
): ReadHandwriting {
  return async (file) => {
    const answer = await plugin.read({ data: await toData(file) })
    return answer.downloading ? null : (answer.text ?? '').trim()
  }
}

// Only the Android app has this reader.
export function defaultHandwritingReader(): ReadHandwriting | undefined {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return undefined
  return createHandwritingReader(registerPlugin<TextReaderPlugin>('TextReader'))
}
