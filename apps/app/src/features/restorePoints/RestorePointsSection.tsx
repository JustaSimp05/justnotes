import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useFolderLocks } from '../lock/useFolderLocks'
import { RESTORE_POINTS_KEEP_CHOICES } from '../settings/settings'
import type { RestorePointsEvery, RestorePointsKeep } from '../settings/settings'
import { useSetting } from '../settings/useSettings'
import { deleteRestorePoint } from './operations'
import type { RestoreSummary } from './restore'
import { restorePointForLocks } from './triggers'
import type { RestorePointCounts, RestorePointReason } from './types'
import { useRestorePoints } from './useRestorePoints'
import type { RestorePointRow } from './useRestorePoints'

export type RestorePointsLabels = {
  title: string
  description: string
  autoTitle: string
  autoHint: string
  keepTitle: string
  keepOption: (count: number) => string
  everyTitle: string
  every: Record<RestorePointsEvery, string>
  listTitle: string
  empty: string
  reasons: Record<RestorePointReason, string>
  contents: (counts: RestorePointCounts) => string
  restore: string
  remove: string
  restoreTitle: (when: string) => string
  restoreMessage: string
  restoreConfirm: string
  deleteTitle: (when: string) => string
  deleteMessage: string
  deleteConfirm: string
  cancel: string
  working: string
  restoredTitle: string
  restoredKinds: Record<keyof RestoreSummary, string>
  nothingToRestore: string
  // The title of the old version of a note that was edited since, so it can be told apart.
  copyTitle: (title: string, when: string) => string
  failed: string
}

const EVERY_ORDER: RestorePointsEvery[] = ['open', 'day', 'week']
const SUMMARY_ORDER: (keyof RestoreSummary)[] = [
  'notesBack',
  'notesCopied',
  'folders',
  'tags',
  'schedules',
  'subjects',
]

type Step =
  | { name: 'idle' }
  | { name: 'asking'; what: 'restore' | 'delete'; point: RestorePointRow }
  | { name: 'working' }
  | { name: 'restored'; summary: RestoreSummary }
  | { name: 'failed' }

const radioRow = 'flex cursor-pointer items-center gap-2 text-sm'

export function RestorePointsSection({
  labels,
  language,
}: {
  labels: RestorePointsLabels
  language?: string
}) {
  const points = useRestorePoints()
  const { snapshot } = useFolderLocks()
  const [on, setOn] = useSetting('restorePointsOn')
  const [keep, setKeep] = useSetting('restorePointsKeep')
  const [every, setEvery] = useSetting('restorePointsEvery')
  const [step, setStep] = useState<Step>({ name: 'idle' })

  const when = (time: number) =>
    new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(time),
    )

  const close = () => setStep((now) => (now.name === 'working' ? now : { name: 'idle' }))

  async function confirm() {
    if (step.name !== 'asking') return
    const { what, point } = step
    setStep({ name: 'working' })
    try {
      if (what === 'delete') {
        await deleteRestorePoint(point.id)
        setStep({ name: 'idle' })
        return
      }
      const result = await restorePointForLocks(point.id, snapshot, {
        keep,
        copyTitle: (title, madeAt) => labels.copyTitle(title, when(madeAt)),
      })
      setStep(result === null ? { name: 'failed' } : { name: 'restored', summary: result.summary })
    } catch {
      setStep({ name: 'failed' })
    }
  }

  const asking = step.name === 'asking' ? step : null
  const back = SUMMARY_ORDER.filter((kind) => step.name === 'restored' && step.summary[kind] > 0)

  return (
    <section className="flex flex-col gap-4" aria-labelledby="restore-points">
      <div>
        <h3 id="restore-points" className="text-sm font-semibold">
          {labels.title}
        </h3>
        <p className="text-sm text-ink-muted">{labels.description}</p>
      </div>

      <div className="flex flex-col gap-1">
        <label className="flex items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            role="switch"
            className="size-5 accent-[var(--color-accent)]"
            checked={on}
            onChange={(event) => setOn(event.target.checked)}
          />
          {labels.autoTitle}
        </label>
        <p className="text-xs text-ink-muted">{labels.autoHint}</p>
      </div>

      <fieldset className="flex flex-col gap-2" disabled={!on}>
        <legend className="text-sm font-medium">{labels.keepTitle}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {RESTORE_POINTS_KEEP_CHOICES.map((count) => (
            <label key={count} className={radioRow}>
              <input
                type="radio"
                name="restorePointsKeep"
                checked={keep === count}
                onChange={() => setKeep(count satisfies RestorePointsKeep)}
                className="size-4 accent-accent"
              />
              {labels.keepOption(count)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2" disabled={!on}>
        <legend className="text-sm font-medium">{labels.everyTitle}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {EVERY_ORDER.map((value) => (
            <label key={value} className={radioRow}>
              <input
                type="radio"
                name="restorePointsEvery"
                checked={every === value}
                onChange={() => setEvery(value)}
                className="size-4 accent-accent"
              />
              {labels.every[value]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-medium">{labels.listTitle}</h4>
        {points !== undefined && points.length === 0 ? (
          <p className="text-sm text-ink-muted">{labels.empty}</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface-raised">
            {(points ?? []).map((point) => (
              <li key={point.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="flex min-w-0 flex-1 flex-col text-sm">
                  <span className="font-medium">{when(point.createdAt)}</span>
                  <span className="text-xs text-ink-muted">{labels.reasons[point.reason]}</span>
                  <span className="text-xs text-ink-muted">{labels.contents(point.counts)}</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    disabled={step.name === 'working'}
                    aria-label={`${labels.restore} (${when(point.createdAt)})`}
                    onClick={() => setStep({ name: 'asking', what: 'restore', point })}
                  >
                    {labels.restore}
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={step.name === 'working'}
                    aria-label={`${labels.remove} (${when(point.createdAt)})`}
                    onClick={() => setStep({ name: 'asking', what: 'delete', point })}
                  >
                    {labels.remove}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {step.name === 'working' || step.name === 'failed' || step.name === 'restored' ? (
        <div
          role={step.name === 'failed' ? 'alert' : 'status'}
          className={`text-sm ${step.name === 'failed' ? 'text-accent' : 'text-ink-muted'}`}
        >
          {step.name === 'working' ? labels.working : null}
          {step.name === 'failed' ? labels.failed : null}
          {step.name === 'restored' ? (
            back.length === 0 ? (
              labels.nothingToRestore
            ) : (
              <div className="flex flex-col gap-1">
                <p className="font-medium text-ink">{labels.restoredTitle}</p>
                <ul>
                  {back.map((kind) => (
                    <li key={kind}>
                      {labels.restoredKinds[kind]}: {step.summary[kind]}
                    </li>
                  ))}
                </ul>
              </div>
            )
          ) : null}
        </div>
      ) : null}

      <Modal
        open={asking !== null}
        onClose={close}
        title={
          asking === null
            ? ''
            : asking.what === 'restore'
              ? labels.restoreTitle(when(asking.point.createdAt))
              : labels.deleteTitle(when(asking.point.createdAt))
        }
        footer={
          <>
            <Button variant="ghost" onClick={close}>
              {labels.cancel}
            </Button>
            <Button onClick={() => void confirm()}>
              {asking?.what === 'delete' ? labels.deleteConfirm : labels.restoreConfirm}
            </Button>
          </>
        }
      >
        <p className="text-ink-muted">
          {asking?.what === 'delete' ? labels.deleteMessage : labels.restoreMessage}
        </p>
      </Modal>
    </section>
  )
}
