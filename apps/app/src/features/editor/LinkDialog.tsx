import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/TextField'
import { normalizeLinkUrl } from './linkUrl'

export type LinkLabels = {
  // Name of the toolbar button, also its tooltip.
  button: string
  // Title when a link is made, and when one that exists is changed.
  insertTitle: string
  editTitle: string
  url: string
  urlHint: string
  urlError: string
  // Opens the link that is being edited.
  open: string
  text: string
  textHint: string
  save: string
  remove: string
  cancel: string
}

export type LinkDialogProps = {
  href: string
  // Ask for the text of the link: there is no selected text and no link to change.
  askText: boolean
  labels: LinkLabels
  onSave: (href: string, text: string) => void
  // Without it (a new link) there is nothing to remove, so the button is not shown.
  onRemove?: () => void
  // Opens the saved address of the link that is being edited. Only there when there is one.
  onOpen?: () => void
  onClose: () => void
}

// Render it only while it is needed, so the fields always start with the right values.
export function LinkDialog({
  href,
  askText,
  labels,
  onSave,
  onRemove,
  onOpen,
  onClose,
}: LinkDialogProps) {
  const [url, setUrl] = useState(href)
  const [text, setText] = useState('')
  const [invalid, setInvalid] = useState(false)

  function handleSave() {
    const address = normalizeLinkUrl(url)
    if (address === null) {
      setInvalid(true)
      return
    }
    onSave(address, text)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={onRemove ? labels.editTitle : labels.insertTitle}
      footer={
        <>
          {onOpen ? (
            <Button variant="ghost" onClick={onOpen}>
              {labels.open}
            </Button>
          ) : null}
          {onRemove ? (
            <Button variant="ghost" onClick={onRemove}>
              {labels.remove}
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            {labels.cancel}
          </Button>
          <Button onClick={handleSave}>{labels.save}</Button>
        </>
      }
    >
      <div
        className="flex flex-col gap-3"
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            handleSave()
          }
        }}
      >
        <TextField
          label={labels.url}
          hint={labels.urlHint}
          error={invalid ? labels.urlError : undefined}
          value={url}
          onChange={(event) => {
            setUrl(event.target.value)
            setInvalid(false)
          }}
          type="url"
          // An address is written from left to right in every language.
          dir="ltr"
          inputMode="url"
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
        {askText ? (
          <TextField
            label={labels.text}
            hint={labels.textHint}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        ) : null}
      </div>
    </Modal>
  )
}
