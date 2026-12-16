import { useLiveQuery } from 'dexie-react-hooks'
import { getImage } from './storage'

export type ImageUrl =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; url: string; width: number; height: number }

// One address per file. It is released by itself when the file is no longer used, so showing
// the same picture twice, or moving it in the note, never uses more memory.
const addresses = new WeakMap<Blob, string>()
const release = new FinalizationRegistry<string>((address) => URL.revokeObjectURL(address))

export function addressOf(blob: Blob): string {
  let address = addresses.get(blob)
  if (address === undefined) {
    address = URL.createObjectURL(blob)
    addresses.set(blob, address)
    release.register(blob, address)
  }
  return address
}

// The address to show a stored picture. A picture in the trash is still shown, so undoing a
// deletion brings it back as it was.
export function useImageUrl(id: string): ImageUrl {
  // null is a picture that does not exist, undefined is "still loading".
  const image = useLiveQuery(async () => (await getImage(id)) ?? null, [id])
  if (image === undefined) return { status: 'loading' }
  if (image === null) return { status: 'missing' }
  return { status: 'ready', url: addressOf(image.blob), width: image.width, height: image.height }
}
