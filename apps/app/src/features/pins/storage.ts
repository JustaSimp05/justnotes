import { db } from '../notes/db'
import { livePins } from './pin'
import type { Pin } from './types'

export async function savePin(pin: Pin): Promise<void> {
  await db.pins.put(pin)
}

export async function getPin(noteId: string): Promise<Pin | undefined> {
  return db.pins.get(noteId)
}

// The pins that are on, the one nearest the top first.
export async function listPins(): Promise<Pin[]> {
  return livePins(await db.pins.toArray())
}

// Every pin, also the ones that were taken off.
export async function listAllPins(): Promise<Pin[]> {
  return db.pins.toArray()
}
