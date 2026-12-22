// Makes a profile picture out of any picture: the square of its middle, small, as a JPEG. It is
// done with the browser itself, so it needs no internet.

export const AVATAR_SIDE = 256
const QUALITY = 0.85

// The square of the middle of a picture.
export function middleSquare(width: number, height: number) {
  const side = Math.min(width, height)
  return { x: Math.floor((width - side) / 2), y: Math.floor((height - side) / 2), side }
}

export type PrepareAvatar = (file: Blob) => Promise<Blob>

export const prepareAvatar: PrepareAvatar = async (file) => {
  if (!file.type.startsWith('image/')) throw new Error('Not a picture')
  const bitmap = await createImageBitmap(file)
  try {
    const { x, y, side } = middleSquare(bitmap.width, bitmap.height)
    const size = Math.min(side, AVATAR_SIDE)
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No canvas')
    // JPEG has no transparency: what was transparent would turn black.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, size, size)
    context.drawImage(bitmap, x, y, side, side, 0, 0, size, size)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not save the picture'))),
        'image/jpeg',
        QUALITY,
      )
    })
  } finally {
    bitmap.close()
  }
}
