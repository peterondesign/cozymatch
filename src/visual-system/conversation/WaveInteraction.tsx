import { UiButton } from '../ui/Button'
import './conversation.css'

function WaveHand() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden className="vs-wave-hand">
      <path
        d="M7.5 11.5V6.2a1.4 1.4 0 0 1 2.8 0v4.3M10.3 10.2V4.6a1.4 1.4 0 0 1 2.8 0v5.6M13.1 10.2V5.6a1.4 1.4 0 0 1 2.8 0v6.2M15.9 11.8V8.6a1.4 1.4 0 0 1 2.8 0v5.2c0 4-2.6 6.6-6.4 6.6-2.4 0-3.9-.9-5.2-2.6l-2.6-3.6a1.4 1.4 0 0 1 2.2-1.7l.8 1"
        fill="#ffe9c4"
        stroke="#6b4426"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** The contextual "Wave to Mia" prompt that appears when someone is close enough to greet. */
export function WaveInteraction({ targetName, onWave }: { targetName: string | null; onWave: () => void }) {
  if (!targetName) return null
  return (
    <UiButton key={targetName} variant="primary" className="vs-wave-btn" icon={<WaveHand />} onClick={onWave}>
      Wave to {targetName}
      <kbd>F</kbd>
    </UiButton>
  )
}
