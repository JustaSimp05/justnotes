import type { ImageDecoder } from './prepare'

// Reads and redraws pictures with the browser itself, so it works offline on every platform.
// The photo orientation saved by the camera is applied when it is read.
export const browserDecoder: ImageDecoder = async (file) => {
  const bitmap = await createImageBitmap(file)
  return {
    width: bitmap.width,
    height: bitmap.height,
    scale: (width, height, type, quality) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) return Promise.reject(new Error('No canvas'))
      if (type === 'image/jpeg') {
        // JPEG has no transparency: what was transparent would turn black.
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, width, height)
      }
      context.drawImage(bitmap, 0, 0, width, height)
      return new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('Could not save the picture'))),
          type,
          quality,
        )
      })
    },
    close: () => bitmap.close(),
  }
}
