import { useCallback, useEffect, useRef, useState } from 'react'
import { Hud, emptyMovement } from './Hud'
import { ParkScene, type ParkControls } from './ParkScene'
import { idleContext, type Context } from './parkSim'
import { useGrocerStore } from './store'

const keyMap: Record<string, 'up' | 'down' | 'left' | 'right'> = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' }
const portalMessages = { tea: 'The tea house opens soon. Come back later for a cup of matcha.', garden: 'The garden is still growing. Check back soon.' }
const overlayModes = ['off', 'half', 'full'] as const

export function Park() {
  const restockShelves = useGrocerStore(state => state.restockShelves)
  const coins = useGrocerStore(state => state.coins)
  const movement = useRef(emptyMovement())
  const controls = useRef<ParkControls | null>(null)
  const [context, setContext] = useState<Context>(idleContext)
  const [night, setNight] = useState(false)
  const [overlay, setOverlay] = useState<(typeof overlayModes)[number]>('off')
  const [notice, setNotice] = useState<string | null>(null)
  const noticeTimer = useRef(0)
  useEffect(() => { restockShelves() }, [restockShelves])

  const say = useCallback((message: string) => {
    setNotice(message)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3200)
  }, [])
  useEffect(() => () => window.clearTimeout(noticeTimer.current), [])
  const enterPortal = useCallback((id: 'grocer' | 'tea' | 'garden') => {
    if (id === 'grocer') window.location.assign('/grocer')
    else say(portalMessages[id])
  }, [say])

  useEffect(() => {
    const set = (event: KeyboardEvent, value: boolean) => {
      if (event.target instanceof HTMLInputElement || event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      const direction = keyMap[key]
      if (direction) { event.preventDefault(); movement.current[direction] = value; return }
      if (!value || event.repeat) return
      if (key === 'e' || key === ' ') { event.preventDefault(); controls.current?.interact() }
      if (key === 'f') controls.current?.wave()
      if (import.meta.env.DEV && key === 'n') setNight(n => !n)
    }
    const down = (event: KeyboardEvent) => set(event, true)
    const up = (event: KeyboardEvent) => set(event, false)
    const reset = () => { Object.assign(movement.current, emptyMovement()) }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', reset)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', reset) }
  }, [])

  return <main className={`park${night ? ' park-night' : ''}`}>
    <div className="park-sky" aria-hidden="true">
      <div className="park-cloud park-cloud-one" /><div className="park-cloud park-cloud-two" /><div className="park-cloud park-cloud-three" />
      <div className="park-stars" />
    </div>
    <div className="park-scene"><ParkScene movement={movement} night={night} controls={controls} onContext={setContext} onPortal={enterPortal} /></div>
    {overlay !== 'off' && <img className={`park-reference park-reference-${overlay}`} src="/assets/reference/park.webp" alt="" aria-hidden="true" />}
    <Hud title="Cozy Park" titleIcon="🌿" coins={coins} leave={{ href: '/grocer', label: '← Grocer' }} notice={notice} movement={movement} horizontalVerb="Move" diagonals
      hint={<><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / arrows walk · click to go · <kbd>E</kbd> sit / enter · <kbd>F</kbd> wave</>}>
      <div className="park-actions">
        {context.canWave && <button onClick={() => controls.current?.wave()}><kbd>F</kbd> 👋 Wave</button>}
        {context.action && <button className="park-action-main" onClick={() => controls.current?.interact()}><kbd>E</kbd> {context.label}</button>}
      </div>
      {import.meta.env.DEV && <div className="dev-tools" aria-label="Developer tools">
        <button onClick={() => setNight(n => !n)} aria-pressed={night}>{night ? '🌙 Night' : '☀️ Day'} <kbd>N</kbd></button>
        <button onClick={() => setOverlay(mode => overlayModes[(overlayModes.indexOf(mode) + 1) % overlayModes.length])}>🖼 Reference: {overlay}</button>
      </div>}
    </Hud>
  </main>
}
