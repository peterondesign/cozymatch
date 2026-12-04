import { useEffect, useRef, useState, type ReactNode } from 'react'
import { isNight, saveNight } from './sceneLifecycle'
import { lightingRanges, useSceneLighting, type LightingScene } from './sceneLighting'
import './sceneDevPanel.css'

const sliderLabels: Record<keyof typeof lightingRanges, string> = {
  exposure: 'Exposure', sun: 'Sunlight', ambient: 'Ambient light', environment: 'Reflections',
  lamps: 'Lamp brightness', cafeLight: 'Café light', grocerLight: 'Grocer light',
  saturation: 'Saturation', contrast: 'Contrast',
  playerSpeed: 'Character walk speed', npcSpeed: 'NPC walk speed',
}
const colorLabels = { sunColor: 'Sun color', ambientColor: 'Ambient color', fogColor: 'Fog color' } as const

export function SceneDevPanel({ scene, children }: { scene: LightingScene; children?: ReactNode }) {
  const [night, setNight] = useState(isNight)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef(0)
  const theme = night ? 'night' : 'day'
  const settings = useSceneLighting(state => state.profiles[scene][theme])
  const update = useSceneLighting(state => state.update)
  const reset = useSceneLighting(state => state.reset)
  useEffect(() => {
    const sync = () => setNight(isNight())
    window.addEventListener('cozy-theme-change', sync)
    return () => window.removeEventListener('cozy-theme-change', sync)
  }, [])
  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  const showSaved = (msg = 'Saved as default') => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 1800)
  }

  if (!import.meta.env.DEV && !new URLSearchParams(location.search).has('dev')) return null
  return <details className="scene-dev" onKeyDown={event => event.stopPropagation()}>
    <summary>Dev · {scene === 'grocer' ? 'Grocer' : scene === 'cafe' ? 'Counter' : 'Park'}</summary>
    <div className="scene-dev-body" aria-label={`${scene} lighting controls`}>
      <div className="scene-dev-actions">
        <button onClick={() => saveNight(!night)} aria-pressed={night}>{night ? 'Night' : 'Day'}</button>
        <button onClick={() => { reset(scene, theme); showSaved(`Reset ${theme} defaults`) }}>Reset {theme}</button>
      </div>
      <p>{toast ? <strong>✓ {toast}</strong> : `Editing ${theme}. Saved as default.`}</p>
      {(Object.keys(sliderLabels) as (keyof typeof lightingRanges)[]).map(key =>
        <label key={key}>
          <span>{sliderLabels[key]} <output>{settings[key].toFixed(2)}</output></span>
          <input type="range" min={lightingRanges[key][0]} max={lightingRanges[key][1]} step="0.01" value={settings[key]} onChange={event => { update(scene, theme, { [key]: event.currentTarget.valueAsNumber }); showSaved() }} />
        </label>)}
      {(Object.keys(colorLabels) as (keyof typeof colorLabels)[]).map(key =>
        <label className="scene-dev-color" key={key}>
          <span>{colorLabels[key]}</span>
          <input type="color" value={settings[key]} onChange={event => { update(scene, theme, { [key]: event.currentTarget.value }); showSaved() }} />
        </label>)}
      {children}
    </div>
  </details>
}
