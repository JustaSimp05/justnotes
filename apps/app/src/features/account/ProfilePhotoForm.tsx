import { useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import type { AccountLabels } from './AccountSection'
import type { AvatarChange } from './avatarStore'
import { useAvatar } from './useAvatar'

export type ProfilePhotoLabels = {
  choose: string
  change: string
  remove: string
  unreadable: string
}

export function ProfilePhotoForm({ labels }: { labels: AccountLabels }) {
  const { picture, store } = useAvatar()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const texts = labels.photo

  async function run(action: () => Promise<AvatarChange>) {
    setBusy(true)
    setError(null)
    const result = await action()
    setBusy(false)
    if (!result.ok) {
      setError(result.reason === 'unreadable' ? texts.unreadable : labels.errors[result.reason])
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {picture ? (
        <img
          src={picture}
          alt=""
          className="size-20 rounded-full border border-line object-cover"
        />
      ) : null}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          // The same file can be chosen again.
          event.target.value = ''
          if (file) void run(() => store.change(file))
        }}
      />
      <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
        {picture ? texts.change : texts.choose}
      </Button>
      {picture ? (
        <Button variant="secondary" disabled={busy} onClick={() => void run(store.remove)}>
          {texts.remove}
        </Button>
      ) : null}
      {error === null ? null : (
        <p role="alert" className="w-full text-sm text-accent">
          {error}
        </p>
      )}
    </div>
  )
}
