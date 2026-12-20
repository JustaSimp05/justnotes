import { useEffect, useRef } from 'react'
import { useFolderLocks } from '../lock/useFolderLocks'
import { useSetting } from '../settings/useSettings'
import { makeAutomaticPoint } from './triggers'

// A little wait, so making the point never slows down the start of the app.
export const START_DELAY_MS = 4000

// Makes the automatic restore point when the app opens, as the settings say. It works with no
// internet and shows nothing.
export function RestorePointMaker() {
  const [on] = useSetting('restorePointsOn')
  const [keep] = useSetting('restorePointsKeep')
  const [every] = useSetting('restorePointsEvery')
  const { snapshot } = useFolderLocks()
  // The newest values when the wait is over, without starting the wait again if they change.
  const latest = useRef({ on, keep, every, snapshot })
  useEffect(() => {
    latest.current = { on, keep, every, snapshot }
  })

  useEffect(() => {
    const timer = setTimeout(() => {
      const { snapshot: locks, ...settings } = latest.current
      void makeAutomaticPoint(settings, locks)
    }, START_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])

  return null
}
