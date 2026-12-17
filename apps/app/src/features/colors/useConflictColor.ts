import { useEffect } from 'react'
import { applyConflictHue, conflictHueFor } from './conflictColor'

// Keeps the color of conflicts away from the colors the user chose (see conflictHueFor). Call it
// once, with every color the user has for folders and the like and the hue of the accent.
export function useConflictColor(colors: readonly string[], accentHue: number) {
  // The colors come as a new list on every render, so what is compared is the hue they give.
  const hue = conflictHueFor(colors, [accentHue])
  useEffect(() => {
    applyConflictHue(hue)
    return () => applyConflictHue(null)
  }, [hue])
}
