import { useEffect, useRef } from 'react'
import { addBackHandler } from './backStack'

// While `active`, the "back" button of the phone runs `action`. An action that gives false says
// there was nothing to do.
export function useBackAction(
  active: boolean,
  action: () => boolean | void,
  { base = false }: { base?: boolean } = {},
) {
  const latest = useRef<() => boolean>(() => true)
  // Kept apart from the place in the stack, which must not change when the screen is drawn again.
  useEffect(() => {
    latest.current = () => action() !== false
  })
  useEffect(() => (active ? addBackHandler(latest, base) : undefined), [active, base])
}
