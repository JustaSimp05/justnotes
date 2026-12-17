import { db } from '../notes/db'

const ID_KEY = 'deviceId'
const NAME_KEY = 'deviceName'
export const MAX_DEVICE_NAME_LENGTH = 40

// A name to start with, from the system. The user can change it.
export function defaultDeviceName(userAgent: string): string {
  // Android also says Linux, so it goes first.
  if (/Android/i.test(userAgent)) return 'Android'
  if (/iPhone/i.test(userAgent)) return 'iPhone'
  if (/iPad/i.test(userAgent)) return 'iPad'
  if (/Windows/i.test(userAgent)) return 'Windows'
  if (/Macintosh|Mac OS X/i.test(userAgent)) return 'Mac'
  if (/Linux|X11/i.test(userAgent)) return 'Linux'
  return 'Device'
}

// One line, no extra spaces, not too long. Empty means "go back to the name of the system".
export function cleanDeviceName(name: string): string {
  const oneLine = name.replace(/\s+/g, ' ').trim()
  return Array.from(oneLine).slice(0, MAX_DEVICE_NAME_LENGTH).join('')
}

function systemName(): string {
  return defaultDeviceName(typeof navigator === 'undefined' ? '' : navigator.userAgent)
}

// The id of this installation. It is made the first time it is asked for and never changes, so
// the server and the other devices can tell where a change came from.
export async function getDeviceId(): Promise<string> {
  return db.transaction('rw', db.syncState, async () => {
    const saved = await db.syncState.get(ID_KEY)
    if (saved) return saved.value
    const id = crypto.randomUUID()
    await db.syncState.put({ key: ID_KEY, value: id })
    return id
  })
}

export async function getDeviceName(): Promise<string> {
  const saved = await db.syncState.get(NAME_KEY)
  return saved ? saved.value : systemName()
}

// Gives this device a name. An empty one goes back to the name of the system. Returns the name
// that ended up saved.
export async function setDeviceName(name: string): Promise<string> {
  const clean = cleanDeviceName(name)
  if (clean === '') {
    await db.syncState.delete(NAME_KEY)
    return systemName()
  }
  await db.syncState.put({ key: NAME_KEY, value: clean })
  return clean
}
