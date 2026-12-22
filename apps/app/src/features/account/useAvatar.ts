import { useContext, useSyncExternalStore } from 'react'
import { AvatarContext, getDefaultAvatarStore } from './avatarContext'

export function useAvatar() {
  const store = useContext(AvatarContext) ?? getDefaultAvatarStore()
  const picture = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return { picture, store }
}
