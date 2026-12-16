import { describe, expect, it, vi } from 'vitest'
import {
  ImageError,
  MAX_KEPT_BYTES,
  MAX_SIDE,
  fitWithin,
  isImageFile,
  prepareImage,
} from './prepare'
import type { DecodedImage } from './prepare'

function file(type: string, size = 1000) {
  return new Blob([new Uint8Array(size)], { type })
}

function decoder(width: number, height: number, scaledSize = 500) {
  const close = vi.fn()
  const scale = vi.fn(async (_w: number, _h: number, type: string) => file(type, scaledSize))
  const decoded: DecodedImage = { width, height, scale, close }
  return { decode: vi.fn(async () => decoded), scale, close }
}

describe('fitWithin', () => {
  it('keeps a size that already fits', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
    expect(fitWithin(MAX_SIDE, 10)).toEqual({ width: MAX_SIDE, height: 10 })
  })

  it('scales the longest side down to the limit and keeps the proportions', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 2000, height: 1500 })
    expect(fitWithin(3000, 6000)).toEqual({ width: 1000, height: 2000 })
  })

  it('never makes a side smaller than one pixel', () => {
    expect(fitWithin(100000, 1)).toEqual({ width: 2000, height: 1 })
  })
})

describe('isImageFile', () => {
  it('accepts pictures and refuses anything else', () => {
    expect(isImageFile(file('image/png'))).toBe(true)
    expect(isImageFile(file('image/webp'))).toBe(true)
    expect(isImageFile(file('application/pdf'))).toBe(false)
    expect(isImageFile(file(''))).toBe(false)
  })
})

describe('prepareImage', () => {
  it('refuses a file that is not a picture without reading it', async () => {
    const fake = decoder(10, 10)
    await expect(prepareImage(file('text/plain'), fake.decode)).rejects.toMatchObject({
      code: 'not-image',
    })
    expect(fake.decode).not.toHaveBeenCalled()
  })

  it('says it cannot be read when the browser cannot open it', async () => {
    const decode = vi.fn().mockRejectedValue(new Error('broken'))
    const error = await prepareImage(file('image/png'), decode).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ImageError)
    expect(error).toMatchObject({ code: 'unreadable' })
  })

  it('keeps a small picture exactly as it is', async () => {
    const original = file('image/jpeg', 50_000)
    const fake = decoder(800, 600)
    const result = await prepareImage(original, fake.decode)
    expect(result).toEqual({ blob: original, width: 800, height: 600 })
    expect(fake.scale).not.toHaveBeenCalled()
    expect(fake.close).toHaveBeenCalledTimes(1)
  })

  it('scales down a photo that is too big and saves it as JPEG', async () => {
    const fake = decoder(4000, 3000)
    const result = await prepareImage(file('image/jpeg', 6_000_000), fake.decode)
    expect(fake.scale).toHaveBeenCalledWith(2000, 1500, 'image/jpeg', 0.85)
    expect(result).toMatchObject({ width: 2000, height: 1500 })
    expect(result.blob.type).toBe('image/jpeg')
    expect(fake.close).toHaveBeenCalledTimes(1)
  })

  it('keeps a big PNG as a PNG', async () => {
    const fake = decoder(5000, 2500)
    const result = await prepareImage(file('image/png', 9_000_000), fake.decode)
    expect(fake.scale).toHaveBeenCalledWith(2000, 1000, 'image/png', 0.85)
    expect(result.blob.type).toBe('image/png')
  })

  it('turns a big WebP into JPEG', async () => {
    const fake = decoder(3000, 3000)
    await prepareImage(file('image/webp', 4_000_000), fake.decode)
    expect(fake.scale).toHaveBeenCalledWith(2000, 2000, 'image/jpeg', 0.85)
  })

  it('compresses a heavy picture that already fits in size', async () => {
    const fake = decoder(1800, 1200, 300_000)
    const result = await prepareImage(file('image/jpeg', MAX_KEPT_BYTES + 1), fake.decode)
    expect(fake.scale).toHaveBeenCalledWith(1800, 1200, 'image/jpeg', 0.85)
    expect(result).toMatchObject({ width: 1800, height: 1200 })
    expect(result.blob.size).toBe(300_000)
  })

  it('keeps the original when compressing would make it bigger', async () => {
    const original = file('image/jpeg', MAX_KEPT_BYTES + 1)
    const fake = decoder(1800, 1200, MAX_KEPT_BYTES + 5000)
    expect((await prepareImage(original, fake.decode)).blob).toBe(original)
  })

  it('never redraws a GIF, so it keeps its movement', async () => {
    const original = file('image/gif', 8_000_000)
    const fake = decoder(4000, 4000)
    const result = await prepareImage(original, fake.decode)
    expect(result).toEqual({ blob: original, width: 4000, height: 4000 })
    expect(fake.scale).not.toHaveBeenCalled()
  })

  it('says it cannot be read when saving the smaller picture fails, and still closes it', async () => {
    const fake = decoder(4000, 3000)
    fake.scale.mockRejectedValue(new Error('no memory'))
    await expect(prepareImage(file('image/jpeg', 6_000_000), fake.decode)).rejects.toMatchObject({
      code: 'unreadable',
    })
    expect(fake.close).toHaveBeenCalledTimes(1)
  })
})
