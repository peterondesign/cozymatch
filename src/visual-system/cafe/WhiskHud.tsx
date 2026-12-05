import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import leafPng from '../ui/assets/qte/png-atoms/step-leaf.png'
import whiskPng from '../ui/assets/qte/png-atoms/step-whisk.png'
import { QteArcMeter } from '../ui/qte/QteArcMeter'
import {
  CloseModalButton,
  OrderQualityCard,
  RecipeOrderHeader,
  RecipeProgressRibbon,
  StepInstructionBar,
  type QteStep,
} from '../ui/qte/QteChrome'
import type { WhiskState } from './stall/whiskState'

const STEPS: QteStep[] = [
  { id: 'sift', label: 'Sift Matcha', icon: 'sifter', state: 'completed' },
  { id: 'water', label: 'Add Water', icon: 'water', state: 'completed' },
  { id: 'whisk', label: 'Whisk', icon: 'whisk', state: 'active' },
  { id: 'serve', label: 'Serve Order', icon: 'cup', state: 'upcoming' },
]

/** How far down the meter the ends of its track reach; the tea is framed below this line. */
const ARC_ENDS = 0.76

type Reading = { value: number; leaves: number; done: boolean; fast: boolean }

/** The drink-making UI from /visual-system/ui, laid over the WebGL close-up and fed by the whisk. */
export function WhiskHud({ whisk, onClose, onAgain }: { whisk: WhiskState; onClose: () => void; onAgain: () => void }) {
  const [reading, setReading] = useState<Reading>({ value: 0, leaves: 0, done: false, fast: false })
  const root = useRef<HTMLDivElement>(null)
  const meter = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)

  // Tell the camera which band of the stage is free, so it can frame the bowl between the meter and the bar
  useLayoutEffect(() => {
    const measure = () => {
      const stage = root.current?.getBoundingClientRect()
      const arc = meter.current?.getBoundingClientRect()
      const strip = bar.current?.getBoundingClientRect()
      if (!stage?.height || !arc || !strip) return
      whisk.clear = [
        (arc.top + arc.height * ARC_ENDS - stage.top) / stage.height,
        (strip.top - stage.top) / stage.height,
      ]
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (root.current) observer.observe(root.current)
    return () => observer.disconnect()
  }, [whisk])

  useEffect(() => {
    let frame = 0
    let lastFast = -Infinity
    const read = (now: number) => {
      if (whisk.fast) lastFast = now
      const next: Reading = {
        value: Math.round(whisk.value * 200) / 200,
        leaves: Math.min(3, Math.floor(whisk.foam * 3 + 0.001)),
        done: whisk.done,
        // Held briefly so the warning does not flicker with every stroke
        fast: now - lastFast < 700,
      }
      setReading(previous =>
        previous.value === next.value && previous.leaves === next.leaves && previous.done === next.done && previous.fast === next.fast
          ? previous
          : next,
      )
      frame = requestAnimationFrame(read)
    }
    frame = requestAnimationFrame(read)
    return () => cancelAnimationFrame(frame)
  }, [whisk])

  const { value, leaves, done, fast } = reading

  return (
    <div ref={root} className="vs-cafe-hud">
      <div className="cozy-qte-stage-topbar">
        <RecipeOrderHeader recipeName="Traditional Hot Matcha" customerName="Kenji" />
        <RecipeProgressRibbon steps={STEPS} currentStepIndex={done ? 3 : 2} />
        <CloseModalButton onClick={onClose} />
      </div>

      <div ref={meter} className="cozy-qte-floating-arc-anchor vs-cafe-arc">
        <QteArcMeter value={value} feedback={fast && !done ? 'TOO FAST' : null} />
      </div>

      {done && (
        <div className="cozy-qte-floating-quality-anchor vs-cafe-result">
          <OrderQualityCard rating={3} verdict="Perfect! ✨" />
          <button type="button" className="cozy-qte-serve-btn" onClick={onAgain}>
            <img src={leafPng} alt="" width={22} height={22} draggable={false} />
            <span>Whisk again</span>
          </button>
        </div>
      )}

      <div ref={bar} className="cozy-qte-bottom-widget-anchor">
        <StepInstructionBar
          title={done ? 'Whisked' : 'Whisk'}
          subtitle={done ? 'Smooth, even foam' : fast ? 'Ease off a little' : 'Drag in the bowl and keep a steady rhythm'}
          icon={<img src={whiskPng} alt="" width={30} height={30} draggable={false} />}
          leafScore={leaves}
          maxLeaves={3}
        />
      </div>
    </div>
  )
}
