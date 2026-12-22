// Reads the text of a photo, on the device. Nothing is sent anywhere.

// Bigger photos are not read better, only much slower.
const MAX_SIDE = 2400

async function shrink(file: Blob): Promise<Blob | HTMLCanvasElement> {
  if (typeof createImageBitmap !== 'function') return file
  const bitmap = await createImageBitmap(file)
  const scale = MAX_SIDE / Math.max(bitmap.width, bitmap.height)
  if (scale >= 1) return file
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas
}

// Gives the text found, or empty text when there is none. `onProgress` goes from 0 to 1.
export async function recognizeText(
  file: Blob,
  onProgress: (progress: number) => void,
): Promise<string> {
  // Loaded only when it is used, so the app does not open slower.
  const { createWorker, OEM } = await import('tesseract.js')
  const base = new URL('ocr/', document.baseURI).href
  const worker = await createWorker(['spa', 'eng'], OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    corePath: `${base}core.wasm.js`,
    langPath: base.slice(0, -1),
    workerBlobURL: false,
    gzip: false,
    // The files are already in the app: a second copy in the database would only take room.
    cacheMethod: 'none',
    logger: (message) => {
      if (message.status === 'recognizing text') onProgress(message.progress)
    },
  })
  try {
    const { data } = await worker.recognize(await shrink(file))
    return data.text.trim()
  } finally {
    await worker.terminate()
  }
}
