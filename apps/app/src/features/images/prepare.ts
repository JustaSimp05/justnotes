// Gets a picture ready to be stored. A phone photo is often 3 to 8 MB: it is scaled down and
// compressed, so notes and, later, the sync stay light. A small picture is kept exactly as it is.

// The longest side a stored picture may have, in pixels.
export const MAX_SIDE = 2000
// A picture that already fits is only re-encoded when it weighs more than this.
export const MAX_KEPT_BYTES = 2 * 1024 * 1024
const JPEG_QUALITY = 0.85

export type ImageErrorCode = 'not-image' | 'unreadable'

export class ImageError extends Error {
  readonly code: ImageErrorCode
  constructor(code: ImageErrorCode) {
    super(code)
    this.name = 'ImageError'
    this.code = code
  }
}

// What the browser does with a picture. It is a parameter, so tests can use a fake one.
export type DecodedImage = {
  width: number
  height: number
  // The picture redrawn at another size and saved as a new file.
  scale: (width: number, height: number, type: string, quality: number) => Promise<Blob>
  close: () => void
}
export type ImageDecoder = (file: Blob) => Promise<DecodedImage>

export type PreparedImage = { blob: Blob; width: number; height: number }

export function isImageFile(file: Blob): boolean {
  return file.type.startsWith('image/')
}

// The size that fits in MAX_SIDE keeping the proportions. A smaller picture is not enlarged.
export function fitWithin(
  width: number,
  height: number,
  max: number = MAX_SIDE,
): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= max) return { width, height }
  const factor = max / longest
  return {
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
  }
}

export async function prepareImage(file: Blob, decode: ImageDecoder): Promise<PreparedImage> {
  if (!isImageFile(file)) throw new ImageError('not-image')

  let decoded: DecodedImage
  try {
    decoded = await decode(file)
  } catch {
    throw new ImageError('unreadable')
  }

  try {
    const target = fitWithin(decoded.width, decoded.height)
    const resized = target.width !== decoded.width || target.height !== decoded.height
    // An animated picture would lose its movement if it was redrawn.
    const keep = file.type === 'image/gif' || (!resized && file.size <= MAX_KEPT_BYTES)
    if (keep) return { blob: file, width: decoded.width, height: decoded.height }

    // A PNG stays a PNG (screenshots, transparency). Photos become JPEG.
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    const blob = await decoded.scale(target.width, target.height, type, JPEG_QUALITY)
    // Never end with a bigger file than the one that was given, if it did not need to shrink.
    if (!resized && blob.size >= file.size) {
      return { blob: file, width: decoded.width, height: decoded.height }
    }
    return { blob, width: target.width, height: target.height }
  } catch {
    throw new ImageError('unreadable')
  } finally {
    decoded.close()
  }
}
