// What the "back" button of Android does: the last thing that was opened is the first that closes.

type Handler = () => boolean

const stack: { current: Handler }[] = []

// Adds what "back" does while something is open. The one with `base` is for the screen itself: it
// goes under everything that is opened over it. Returns a function that takes it away.
export function addBackHandler(handler: { current: Handler }, base = false): () => void {
  if (base) stack.unshift(handler)
  else stack.push(handler)
  return () => {
    const at = stack.indexOf(handler)
    if (at !== -1) stack.splice(at, 1)
  }
}

// Runs the one on top. False when there is nothing left to close: then the app can be left.
export function runBack(): boolean {
  return stack.at(-1)?.current() ?? false
}
