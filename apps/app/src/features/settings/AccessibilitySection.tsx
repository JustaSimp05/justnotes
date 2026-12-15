import { OptionList } from './OptionList'
import { useSetting } from './useSettings'
import type { InterfaceSize, MotionChoice } from './settings'

export type AccessibilityLabels = {
  sizeTitle: string
  sizeDescription: string
  sizes: Record<InterfaceSize, { name: string; description: string }>
  motionTitle: string
  motionDescription: string
  motions: Record<MotionChoice, { name: string; description: string }>
}

const SIZE_ORDER: InterfaceSize[] = ['compact', 'normal', 'large', 'xlarge']
const MOTION_ORDER: MotionChoice[] = ['system', 'reduced', 'full']

export function AccessibilitySection({ labels }: { labels: AccessibilityLabels }) {
  const [size, setSize] = useSetting('interfaceSize')
  const [motion, setMotion] = useSetting('motion')

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.sizeTitle}</h3>
          <p className="text-sm text-ink-muted">{labels.sizeDescription}</p>
        </div>
        <OptionList
          title={labels.sizeTitle}
          name="interfaceSize"
          options={SIZE_ORDER.map((value) => ({ value, ...labels.sizes[value] }))}
          value={size}
          onChange={setSize}
        />
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.motionTitle}</h3>
          <p className="text-sm text-ink-muted">{labels.motionDescription}</p>
        </div>
        <OptionList
          title={labels.motionTitle}
          name="motion"
          options={MOTION_ORDER.map((value) => ({ value, ...labels.motions[value] }))}
          value={motion}
          onChange={setMotion}
        />
      </section>
    </div>
  )
}
