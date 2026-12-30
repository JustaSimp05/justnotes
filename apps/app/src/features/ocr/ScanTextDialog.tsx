import { useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { defaultHandwritingReader } from './handwriting'
import type { ReadHandwriting } from './handwriting'
import { recognizeText } from './recognize'

export type ScanTextLabels = {
  // The button of the toolbar, and the title of the window.
  button: string
  choose: string
  reading: (percent: number) => string
  // The name of the box with the text that was read, which can be corrected.
  result: string
  insert: string
  cancel: string
  nothing: string
  failed: string
  // The box that says the photo is handwritten (only on Android).
  handwriting: string
  // Said while the phone downloads the reader of handwriting.
  downloading: string
}

type Step =
  | { name: 'choose' }
  | { name: 'reading'; percent: number | null }
  | { name: 'done'; text: string }
  | { name: 'problem'; message: string }

export function ScanTextDialog({
  labels,
  onInsert,
  onClose,
  recognize = recognizeText,
  handwriting = defaultHandwritingReader(),
}: {
  labels: ScanTextLabels
  onInsert: (text: string) => void
  onClose: () => void
  recognize?: typeof recognizeText
  handwriting?: ReadHandwriting
}) {
  const [byHand, setByHand] = useState(false)
  const [step, setStep] = useState<Step>({ name: 'choose' })
  const input = useRef<HTMLInputElement>(null)

  async function read(file: File) {
    const hand = byHand ? handwriting : undefined
    // The reader of handwriting does not say how far it got.
    setStep({ name: 'reading', percent: hand ? null : 0 })
    try {
      const text = hand
        ? await hand(file)
        : await recognize(file, (progress) =>
            setStep({ name: 'reading', percent: Math.round(progress * 100) }),
          )
      if (text === null) {
        setStep({ name: 'problem', message: labels.downloading })
        return
      }
      setStep(text === '' ? { name: 'problem', message: labels.nothing } : { name: 'done', text })
    } catch (error) {
      console.error('Could not read the text of the photo', error)
      setStep({ name: 'problem', message: labels.failed })
    }
  }

  return (
    <Modal
      open
      wide
      scroll
      onClose={onClose}
      title={labels.button}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {labels.cancel}
          </Button>
          {step.name === 'reading' ? null : (
            <Button
              variant={step.name === 'done' ? 'secondary' : undefined}
              onClick={() => input.current?.click()}
            >
              {labels.choose}
            </Button>
          )}
          {step.name === 'done' ? (
            <Button onClick={() => onInsert(step.text)}>{labels.insert}</Button>
          ) : null}
        </>
      }
    >
      {/* On a phone "image/*" offers the camera and the gallery. */}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void read(file)
        }}
      />
      {handwriting && step.name !== 'reading' ? (
        <label className="mb-2 flex min-h-10 items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={byHand}
            onChange={(event) => setByHand(event.target.checked)}
            className="size-4 accent-accent"
          />
          {labels.handwriting}
        </label>
      ) : null}
      {step.name === 'reading' ? <p role="status">{labels.reading(step.percent ?? 0)}</p> : null}
      {step.name === 'problem' ? (
        // An error is never yellow: that colour is for sync conflicts only.
        <p role="alert" className="text-accent">
          {step.message}
        </p>
      ) : null}
      {step.name === 'done' ? (
        <textarea
          aria-label={labels.result}
          dir="auto"
          value={step.text}
          onChange={(event) => setStep({ name: 'done', text: event.target.value })}
          className="h-64 w-full rounded-lg border border-line bg-surface p-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent"
        />
      ) : null}
    </Modal>
  )
}
