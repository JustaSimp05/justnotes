// Tells a change that came from outside from the echo of what this editor wrote itself.
//
// What the editor writes reaches the note a moment later, and while the user types the note is
// always a step or two behind the editor. Those late copies are not changes from outside, and
// showing them would erase what was typed since. Only a value that this editor never wrote is
// taken as a change that came from another place.
export type EchoTracker = {
  // The editor (or the field) wrote this value.
  wrote: (value: string) => void
  // The note now has this value. True when it is new for the editor and has to be shown.
  isExternal: (incoming: string) => boolean
}

const REMEMBERED = 100

export function createEchoTracker(initial: string): EchoTracker {
  // The latest value the editor and the note agree on, and what was written after it, in order.
  let agreed = initial
  let written: string[] = []
  return {
    wrote(value) {
      agreed = value
      written.push(value)
      if (written.length > REMEMBERED) written.shift()
    },
    isExternal(incoming) {
      if (incoming === agreed) {
        written = []
        return false
      }
      const index = written.indexOf(incoming)
      if (index >= 0) {
        // An echo of something the editor wrote. Everything up to it has reached the note.
        written.splice(0, index + 1)
        return false
      }
      agreed = incoming
      written = []
      return true
    },
  }
}
