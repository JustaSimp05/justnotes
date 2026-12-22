import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect } from 'react'
import { runBack } from './backStack'

// Listens to the "back" button (or gesture) of Android. With nothing left to close, the app goes to
// the background, as other apps do, and nothing that was being written is lost.
export function AndroidBackButton() {
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return
    const listener = App.addListener('backButton', () => {
      if (!runBack()) void App.minimizeApp()
    })
    return () => void listener.then((handle) => handle.remove())
  }, [])
  return null
}
