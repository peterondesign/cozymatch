import { useState } from 'react'
import leafPng from '../assets/qte/png-atoms/leaf.png'
import puckPng from '../assets/qte/png-atoms/pointer-puck.png'
import sifterPng from '../assets/qte/png-atoms/sifter.png'
import whiskPng from '../assets/qte/png-atoms/whisk.png'
import spinDialPng from '../assets/qte/png-atoms/spin-dial.png'
import wagashiPng from '../assets/qte/png-atoms/wagashi.png'
import stepDropPng from '../assets/qte/png-atoms/step-drop.png'

type QteKind =
  | 'tapRush'
  | 'timingTap'
  | 'holdRelease'
  | 'tapFill'
  | 'followBall'
  | 'dodgeTap'
  | 'spinAlign'
  | 'followPulse'

type VisualState = 'default' | 'sweetSpot' | 'success' | 'warning' | 'locked'

const mechanics: Array<{
  id: QteKind
  title: string
  shortTitle: string
  controls: string
  subtitle: string
  accent: string
}> = [
  { id: 'tapRush', title: 'Tap Rush', shortTitle: 'TAP RUSH', controls: 'Tap / Click / Space', subtitle: 'Rapid taps hold the marker in the green zone.', accent: '#8ab84d' },
  { id: 'timingTap', title: 'Timing Tap', shortTitle: 'TIMING TAP', controls: 'Tap / Click / Space', subtitle: 'Tap as the orb enters the emerald arc.', accent: '#82ad45' },
  { id: 'holdRelease', title: 'Hold & Release', shortTitle: 'HOLD', controls: 'Hold / Release / Space', subtitle: 'Release the pressure inside the sweet spot.', accent: '#91b64f' },
  { id: 'tapFill', title: 'Tap & Fill', shortTitle: 'TAP & FILL', controls: 'Tap / Click / Space', subtitle: 'Stop at the gold line before overflow.', accent: '#d8aa48' },
  { id: 'followBall', title: 'Follow the Ball', shortTitle: 'FOLLOW', controls: 'Pointer / WASD / Arrows', subtitle: 'Keep the whisk puck on the gliding matcha orb.', accent: '#78a942' },
  { id: 'dodgeTap', title: 'Dodge Tap', shortTitle: 'DODGE', controls: 'Click / A D / Arrows', subtitle: 'Choose the jade ice cue, avoid the red splash.', accent: '#66a2a4' },
  { id: 'spinAlign', title: 'Spin Align', shortTitle: 'SPIN', controls: 'Drag / Arrows / Tap Lock', subtitle: 'Rotate the bowl crest into alignment.', accent: '#809d45' },
  { id: 'followPulse', title: 'Follow Pulse', shortTitle: 'PULSE', controls: 'Tap / Click / Space', subtitle: 'Tap when the ring overlaps the golden core.', accent: '#e1b95c' },
]

function LeafMark({ state }: { state: VisualState }) {
  const opacity = state === 'locked' ? 0.35 : state === 'warning' ? 0.72 : 1
  return <img src={leafPng} alt="" className="cozy-qte-atomic-leaf" style={{ opacity }} draggable={false} />
}

function TapRushPreview({ state }: { state: VisualState }) {
  const height = state === 'sweetSpot' ? 66 : state === 'success' ? 76 : state === 'warning' ? 38 : 52
  return (
    <div className="cozy-qte-rush-preview">
      <img src={sifterPng} alt="" className="cozy-qte-rush-asset" draggable={false} />
      <div className="cozy-qte-rush-meter">
        <div className="cozy-qte-rush-track">
          <div className="cozy-qte-rush-fill" style={{ height: `${height}%` }} />
          <div className="cozy-qte-rush-target" />
        </div>
      </div>
      <button type="button" className="cozy-qte-rush-button">Tap!</button>
    </div>
  )
}

function TimingPreview({ state }: { state: VisualState }) {
  const orb = state === 'sweetSpot' ? 50 : state === 'success' ? 57 : state === 'warning' ? 22 : 38
  const orbX = 48 + orb * 2.64
  const orbY = 145 - Math.sin((orb / 100) * Math.PI) * 112
  return (
    <div className="cozy-qte-arc-preview">
      <svg viewBox="0 0 360 190" role="img" aria-label="Timing tap arc">
        <path d="M48 145 A132 132 0 0 1 312 145" fill="none" stroke="#efe2cb" strokeWidth="26" strokeLinecap="round" />
        <path d="M48 145 A132 132 0 0 1 312 145" fill="none" stroke="#87a54a" strokeWidth="19" strokeLinecap="round" />
        <path d="M128 58 A132 132 0 0 1 232 58" fill="none" stroke="#d2e89a" strokeWidth="19" strokeLinecap="round" />
      </svg>
      <img
        src={puckPng}
        alt=""
        className="cozy-qte-timing-puck"
        style={{ left: `${(orbX / 360) * 100}%`, top: `${(orbY / 190) * 100}%` }}
        draggable={false}
      />
      <button type="button" className="cozy-qte-small-action">Tap on Beat</button>
    </div>
  )
}

function HoldPreview({ state }: { state: VisualState }) {
  const charge = state === 'sweetSpot' ? 67 : state === 'success' ? 72 : state === 'warning' ? 28 : 48
  return (
    <div className="cozy-qte-hold-preview">
      <img src={whiskPng} alt="" className="cozy-qte-hold-whisk" draggable={false} />
      <div className="cozy-qte-hold-meter">
        <div className="cozy-qte-hold-track">
          <div className="cozy-qte-hold-fill" style={{ width: `${charge}%` }} />
          <div className="cozy-qte-hold-zone" />
          <img src={puckPng} alt="" className="cozy-qte-hold-puck" style={{ left: `${charge}%` }} draggable={false} />
        </div>
      </div>
      <button type="button" className="cozy-qte-small-action">{state === 'sweetSpot' ? 'Release!' : 'Hold'}</button>
    </div>
  )
}

function FillPreview({ state }: { state: VisualState }) {
  const amount =
    state === 'warning'
      ? 92
      : state === 'success'
        ? 76
        : state === 'sweetSpot'
          ? 68
          : state === 'locked'
            ? 36
            : 48
  const targetText =
    state === 'warning'
      ? 'Overflow!'
      : state === 'success'
        ? 'Perfect fill!'
        : 'Tap to Fill'
  return (
    <div className="cozy-qte-fill-preview">
      <div className="cozy-qte-recipe-gauge" role="meter" aria-label={`${amount}% filled`}>
        <div className="cozy-qte-recipe-gauge-cap" />
        <div className="cozy-qte-recipe-gauge-glass">
          <div
            className={`cozy-qte-recipe-gauge-liquid ${state === 'warning' ? 'is-warning' : ''}`}
            style={{ height: `${amount}%` }}
          >
            <span className="cozy-qte-recipe-gauge-wave" />
            <span className="cozy-qte-recipe-gauge-bubble bubble-one" />
            <span className="cozy-qte-recipe-gauge-bubble bubble-two" />
            <span className="cozy-qte-recipe-gauge-bubble bubble-three" />
          </div>
          <span className="cozy-qte-recipe-gauge-mark mark-one" />
          <span className="cozy-qte-recipe-gauge-mark mark-two" />
          <span className="cozy-qte-recipe-gauge-mark mark-three" />
          <span className="cozy-qte-recipe-gauge-target">
            <img src={stepDropPng} alt="" draggable={false} />
          </span>
        </div>
        <div className="cozy-qte-recipe-gauge-base" />
      </div>
      <button type="button" className="cozy-qte-small-action">{targetText}</button>
    </div>
  )
}

function FollowPreview({ state }: { state: VisualState }) {
  return (
    <div className="cozy-qte-follow-preview">
      <svg viewBox="0 0 360 220" role="img" aria-label="Follow the ball path">
        <path d="M48 164 C92 46 268 46 312 164" fill="none" stroke="#dfcba9" strokeWidth="18" strokeLinecap="round" />
        <path d="M48 164 C92 46 268 46 312 164" fill="none" stroke="#fffaf0" strokeWidth="10" strokeLinecap="round" strokeDasharray="3 12" />
        <circle cx={state === 'success' ? 180 : state === 'sweetSpot' ? 202 : 130} cy={state === 'success' ? 76 : 92} r="28" fill="#78a43f" />
        <circle cx={state === 'warning' ? 88 : 180} cy="164" r="24" fill="#f8c95c" stroke="#fff" strokeWidth="5" />
      </svg>
      <img src={puckPng} alt="" className="cozy-qte-follow-puck" draggable={false} />
      <span className="cozy-qte-follow-caption">Keep the puck on the orb</span>
    </div>
  )
}

function DodgePreview({ state }: { state: VisualState }) {
  const danger = state === 'warning'
  return (
    <div className="cozy-qte-dodge-preview">
      <button type="button" className={`cozy-qte-dodge-cue ${danger ? 'is-danger' : ''}`}>
        <span>A</span>
      </button>
      <div className="cozy-qte-dodge-signal">
        <span className="cozy-qte-dodge-arrow">←</span>
        <span className="cozy-qte-dodge-arrow">→</span>
      </div>
      <button type="button" className="cozy-qte-dodge-cue is-safe">
        <span>D</span>
      </button>
    </div>
  )
}

function SpinPreview({ state }: { state: VisualState }) {
  const rotation = state === 'sweetSpot' ? 18 : state === 'success' ? 0 : state === 'warning' ? 62 : 38
  return (
    <div className="cozy-qte-spin-preview">
      <img src={spinDialPng} alt="Spin align bowl" className="cozy-qte-spin-dial" style={{ transform: `rotate(${rotation}deg)` }} draggable={false} />
      <svg className="cozy-qte-spin-pointer" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M50 50L50 10" stroke="#fffdf5" strokeWidth="7" strokeLinecap="round" />
        <circle cx="50" cy="50" r="8" fill="#91b84d" stroke="#fff" strokeWidth="4" />
      </svg>
      <button type="button" className="cozy-qte-small-action">Lock</button>
    </div>
  )
}

function PulsePreview({ state }: { state: VisualState }) {
  const scale = state === 'sweetSpot' ? 1 : state === 'success' ? 0.72 : state === 'warning' ? 1.3 : 1.12
  return (
    <div className="cozy-qte-pulse-preview">
      <div className="cozy-qte-pulse-rings" style={{ transform: `scale(${scale})` }}>
        <span /><span /><span />
      </div>
      <img src={wagashiPng} alt="Wagashi sweet" className="cozy-qte-pulse-wagashi" draggable={false} />
      <button type="button" className="cozy-qte-small-action">Tap!</button>
    </div>
  )
}

export function AllQteMechanics() {
  const [selected, setSelected] = useState<QteKind>('timingTap')
  const [visualState, setVisualState] = useState<VisualState>('sweetSpot')
  const mechanic = mechanics.find(item => item.id === selected) ?? mechanics[0]

  const preview = (() => {
    switch (selected) {
      case 'tapRush': return <TapRushPreview state={visualState} />
      case 'timingTap': return <TimingPreview state={visualState} />
      case 'holdRelease': return <HoldPreview state={visualState} />
      case 'tapFill': return <FillPreview state={visualState} />
      case 'followBall': return <FollowPreview state={visualState} />
      case 'dodgeTap': return <DodgePreview state={visualState} />
      case 'spinAlign': return <SpinPreview state={visualState} />
      case 'followPulse': return <PulsePreview state={visualState} />
    }
  })()

  return (
    <div className="cozy-qte-all-container">
      <aside className="cozy-qte-all-list" aria-label="All QTE mechanics">
        {mechanics.map(item => (
          <button
            key={item.id}
            type="button"
            className={`cozy-qte-all-card ${selected === item.id ? 'is-active' : ''}`}
            onClick={() => setSelected(item.id)}
          >
            <span className="cozy-qte-all-card-dot" style={{ background: item.accent }} />
            <span>
              <strong>{item.shortTitle}</strong>
              <small>{item.controls}</small>
            </span>
          </button>
        ))}
      </aside>

      <main className={`cozy-qte-all-stage is-${visualState}`}>
        <header className="cozy-qte-all-header">
          <div>
            <span className="cozy-qte-all-kicker">QUICK-TIME EVENT</span>
            <h2>{mechanic.title}</h2>
            <p>{mechanic.subtitle}</p>
          </div>
          <LeafMark state={visualState} />
        </header>

        <div className="cozy-qte-all-preview">{preview}</div>

        <div className="cozy-qte-all-state-row" aria-label="Visual state">
          {([
            ['default', 'Default'],
            ['sweetSpot', 'Sweet spot'],
            ['success', 'Success'],
            ['warning', 'Warning'],
            ['locked', 'Locked'],
          ] as Array<[VisualState, string]>).map(([state, label]) => (
            <button
              key={state}
              type="button"
              className={visualState === state ? 'is-active' : ''}
              onClick={() => setVisualState(state)}
            >
              {label}
            </button>
          ))}
        </div>

        <footer className="cozy-qte-all-footer">
          <span>{mechanic.controls}</span>
          {visualState === 'locked' && <button type="button" className="cozy-qte-all-lock">Locked</button>}
          {visualState === 'warning' && <span className="cozy-qte-all-warning">Check timing!</span>}
          {visualState === 'success' && <span className="cozy-qte-all-success">Perfect! ✨</span>}
        </footer>
      </main>
    </div>
  )
}
