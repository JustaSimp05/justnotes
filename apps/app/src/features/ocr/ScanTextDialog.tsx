import { useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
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
}

type Step =
  | { name: 'choose' }
  | { name: 'reading'; percent: number }
  | { name: 'done'; text: string }
  | { name: 'problem'; message: string }

export function ScanTextDialog({
  labels,
  onInsert,
  onClose,
  recognize = recognizeText,
}: {
  labels: ScanTextLabels
  onInsert: (text: string) => void
  onClose: () => void
  recognize?: typeof recognizeText
}) {
  const [step, setStep] = useState<Step>({ name: 'choose' })
  const input = useRef<HTMLInputElement>(null)

  async function read(file: File) {
    setStep({ name: 'reading', percent: 0 })
    try {
      const text = await recognize(file, (progress) =>
        setStep({ name: 'reading', percent: Math.round(progress * 100) }),
      )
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
      {step.name === 'reading' ? <p role="status">{labels.reading(step.percent)}</p> : null}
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
