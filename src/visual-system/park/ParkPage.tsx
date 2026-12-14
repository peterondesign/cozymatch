import { PerformanceMonitor } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { Market } from './Market'
import type { MarketStall } from './park-geometry'
import { marketOpen } from '../../game/riverside'
import { DPad, emptyMovement, type Movement } from '../../Hud'
import { GameHudBar } from '../../game/GameHudBar'
import { markSceneReady } from '../../sceneLifecycle'
import { ClarityR3FMirror } from '../../clarityCanvasMirror'
import { getSceneDpr, isMobileViewport, isPortraitViewport } from '../../mobilePerf'
import { useGameStore, useVisibleUpgrades } from '../../game/gameStore'
import { useConversationStore } from '../../game/conversation/conversationStore'
import { useConversationFlow } from '../../game/conversation/useConversationFlow'
import { ConversationOutcome } from '../conversation/ConversationOutcome'
import { DialogueOptions } from '../conversation/DialogueOptions'
import { DialogueProgress } from '../conversation/DialogueProgress'
import { WaveInteraction } from '../conversation/WaveInteraction'
import { UiButton } from '../ui/Button'
import '../ui/styles.css'
import './park.css'
import type { MatchaCartSlotProps } from './park-architecture'
import type { ParkLook } from './park-look'
import { IDLE_PARK_CONTEXT, type ParkContextInfo } from './park-sim'
import { evaluateParkTime, formatClockHour, TIME_PRESETS } from './park-time'
import { ParkScene, type DeliveryTelemetry, type ParkSceneControls } from './ParkScene'
import { triggerCoinFlight } from '../../game/CoinFlight'
import { deliveryDestinationFor } from './park-geometry'
import type { WaveTargetInfo } from './ParkVisitors'
import type { ParkPortalId } from './park-sim'
import * as THREE from 'three'

const LOOKS: { id: ParkLook; label: string }[] = [
  { id: 'colour', label: 'Colour' },
  { id: 'clay', label: 'Clay' },
]

function getInitialParkParams() {
  if (typeof window === 'undefined') {
    return { look: 'colour' as ParkLook, hour: 15.8 }
  }
  const sp = new URLSearchParams(window.location.search)
  const look: ParkLook = sp.get('look') === 'clay' ? 'clay' : 'colour'
  const rawHour = Number(sp.get('hour') ?? '15.8')
  const hour = Number.isFinite(rawHour) ? ((rawHour % 24) + 24) % 24 : 15.8
  return { look, hour }
}

export interface ParkPageProps {
  CartComponent?: ComponentType<MatchaCartSlotProps>
  playable?: boolean
  onEnterLocation?: (portalId: ParkPortalId) => void
}

/**
 * Living WebGL Park visual-system diorama with playable Matcha Owner,
 * WASD + 8-way DPad + Sit/Wave controls, pulsing gold portals, flowing reflective river,
 * full 24-hour night-to-day transitions, fixed Grocer, and interchangeable Matcha Cart slot.
 */
export function ParkPage({
  CartComponent,
  playable = false,
  onEnterLocation,
}: ParkPageProps) {
  const initial = useMemo(() => getInitialParkParams(), [])
  const [look, setLook] = useState<ParkLook>(initial.look)
  const [dpr, setDpr] = useState(() => getSceneDpr(playable)[1])
  const [hour, setHour] = useState<number>(initial.hour)
  const [playing, setPlaying] = useState<boolean>(false)
  const [context, setContext] = useState<ParkContextInfo>(IDLE_PARK_CONTEXT)
  const [notice, setNotice] = useState<string | null>(null)
  const menuOpen = useGameStore(state => state.menuOpen)
  const [market, setMarket] = useState<MarketStall | null>(null)
  const [riding, setRiding] = useState(false)
  const [deliveryTelemetry, setDeliveryTelemetry] = useState<DeliveryTelemetry | null>(null)
  const [intro, setIntro] = useState(() => !localStorage.getItem('cozy-river-intro'))
  const isPro = useGameStore(state => state.isPro)
  const ticket = useGameStore(state => state.riverside.ticket)
  const packed = playable && isPro && ticket?.stage === 'packed'
  const activeDest = useMemo(() => deliveryDestinationFor(ticket?.dest), [ticket?.dest])
  const onboarded = useGameStore(state => state.onboarded)
  const inGameMinutes = useGameStore(state => state.inGameMinutes)
  const equippedUpgrades = useVisibleUpgrades()
  const activeLook = playable ? 'colour' : look
  const [waveTarget, setWaveTarget] = useState<WaveTargetInfo | null>(null)
  const phase = useConversationStore(state => state.phase)
  const beat = useConversationStore(state => state.beat)
  const dialogue = useConversationStore(state => state.dialogue)
  const choose = useConversationStore(state => state.choose)
  const conversing = phase !== 'idle'
  useConversationFlow(playable && menuOpen)
  const activeHour = playable ? ((inGameMinutes / 60) % 24 + 24) % 24 : hour

  const movementRef = useRef<Movement>(emptyMovement())
  const controlsRef = useRef<ParkSceneControls | null>(null)
  const noticeTimerRef = useRef<number | null>(null)
  const clarityMirrorRef = useRef<HTMLImageElement | null>(null)

  const showNotice = useCallback((msg: string) => {
    setNotice(msg)
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2600)
  }, [])

  const toggleBike = useCallback(() => {
    const ctrl = controlsRef.current
    if (!ctrl) return
    const wasRiding = ctrl.isRiding()
    const next = ctrl.toggleBike()
    setRiding(next)
    if (wasRiding && !next) {
      showNotice('🚲 Bike parked right here')
    } else if (!wasRiding && !next) {
      showNotice('Walk closer to your parked bike to ride')
    } else if (!wasRiding && next && packed) {
      showNotice(`Follow the golden arrow to ${activeDest.name}!`)
    }
  }, [activeDest.name, packed, showNotice])

  const handleWalkToBike = useCallback(() => {
    controlsRef.current?.walkToBike()
  }, [])

  const handleCompleteDelivery = useCallback(() => {
    const paid = useGameStore.getState().deliver()
    if (!paid) return
    controlsRef.current?.setBike(false)
    setRiding(false)
    setDeliveryTelemetry(null)
    triggerCoinFlight({ amount: paid, originX: 0.5, originY: 0.48, label: `${activeDest.name} Delivery!` })
    showNotice(`✦ Delivered to ${ticket?.customer ?? 'Sora'} at ${activeDest.name}! +${paid} gold`)
  }, [activeDest.name, showNotice, ticket?.customer])

  const handleOpenMarketStall = useCallback((stall: MarketStall) => {
    if (!playable) return showNotice('Farmer’s Market · 8 AM–6 PM')
    movementRef.current = emptyMovement()
    setMarket(stall)
  }, [playable, showNotice])

  const handleInteract = useCallback(() => {
    if (packed && deliveryTelemetry?.readyToDeliver) {
      handleCompleteDelivery()
      return
    }
    const ctx = controlsRef.current?.interact()
    if (!ctx) return
    const game = useGameStore.getState()
    if (ctx.action === 'market' && ctx.stall) {
      handleOpenMarketStall(ctx.stall)
    } else if (ctx.action === 'bike') {
      const next = controlsRef.current?.isRiding() ?? false
      setRiding(next)
      if (next && packed) {
        showNotice(`Follow the golden arrow to ${activeDest.name}!`)
      }
    } else if (ctx.action === 'swing') {
      setRiding(false)
      if (playable) game.recordEvent('use_swing')
    } else if (ctx.action === 'portal') {
      if (ctx.portalId && onEnterLocation) onEnterLocation(ctx.portalId)
      else if (ctx.portalId === 'grocer') showNotice('🛒 Entered Cozy Grocer!')
      else if (ctx.portalId === 'tea') showNotice('🍵 Entered Matcha Kiosk!')
      else if (ctx.portalId === 'garden') showNotice('🌱 Inspecting Herb Garden!')
    } else if (ctx.action === 'sit') {
      setRiding(false)
      showNotice('🪑 Taking a cozy rest on the bench')
    } else if (ctx.action === 'stand') {
      showNotice('🧍 Ready to explore!')
    }
  }, [activeDest.name, deliveryTelemetry?.readyToDeliver, handleCompleteDelivery, handleOpenMarketStall, onEnterLocation, showNotice, playable, packed])

  const handleWave = useCallback(() => {
    if (useConversationStore.getState().phase !== 'idle') return
    const greeted = controlsRef.current?.wave()
    if (greeted) {
      setRiding(false)
      // Held movement keys should not carry on once the conversation is over
      movementRef.current = emptyMovement()
      setNotice(null)
    } else {
      showNotice('👋 Waving hello to the park!')
    }
  }, [showNotice])

  // Keyboard controls: WASD / Arrows (8-directional), F = Wave, E/Space = Interact/Sit
  useEffect(() => {
    const keyMap: Record<string, keyof Movement> = {
      KeyW: 'up',
      ArrowUp: 'up',
      KeyS: 'down',
      ArrowDown: 'down',
      KeyA: 'left',
      ArrowLeft: 'left',
      KeyD: 'right',
      ArrowRight: 'right',
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (playable && (menuOpen || !onboarded || market)) return
      if (e.repeat && !keyMap[e.code]) return
      // Movement and actions wait until the conversation is over; replies use 1, 2 and 3
      if (useConversationStore.getState().phase !== 'idle') return
      const dir = keyMap[e.code]
      if (dir) {
        movementRef.current[dir] = true
        return
      }
      if (e.code === 'KeyB') {
        toggleBike()
      } else if (e.code === 'KeyF') {
        handleWave()
      } else if (e.code === 'KeyE' || e.code === 'Space') {
        if (context.action || (packed && deliveryTelemetry?.readyToDeliver)) {
          e.preventDefault()
          handleInteract()
        }
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      const dir = keyMap[e.code]
      if (dir) movementRef.current[dir] = false
    }
    const onBlur = () => {
      movementRef.current = emptyMovement()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [context.action, deliveryTelemetry?.readyToDeliver, handleInteract, handleWave, menuOpen, onboarded, packed, playable, market, toggleBike])

  useEffect(() => {
    if (!playing) return
    let rafId = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      setHour(prev => (prev + dt * 0.85) % 24)
      rafId = requestAnimationFrame(step)
    }
    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [playing])

  const timeState = useMemo(() => evaluateParkTime(activeHour), [activeHour])

  return (
    <div className={`vs-park vs-park--${activeLook}${playable ? ' vs-park--playable' : ''}`}>
      <header className="vs-park-bar">
        {!playable && <div>
          <h1 className="vs-park-title">Park</h1>
          <p className="vs-park-sub">
            WASD / 8-Way D-Pad / Click-to-Walk · Matcha Owner, gold portals &amp; swappable Matcha Kiosk
          </p>
        </div>}

        <div className="vs-park-header-right">
          {playable && <GameHudBar />}
          <div className="vs-park-clock-pill" aria-live="polite">
            <span>{formatClockHour(activeHour)}</span>
            <span>·</span>
            <span>{timeState.phaseLabel}</span>
          </div>

          {!playable && <div className="vs-park-toggle" role="group" aria-label="Surface look">
            {LOOKS.map(option => (
              <button
                key={option.id}
                type="button"
                aria-pressed={look === option.id}
                onClick={() => setLook(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>}
        </div>
      </header>

      <div className="vs-park-stage">
        {playable && (
          <img
            ref={clarityMirrorRef}
            className="cozy-clarity-canvas-mirror"
            data-clarity-unmask="true"
            aria-hidden="true"
            alt=""
            hidden
          />
        )}
        <Canvas
          frameloop={playable && (menuOpen || market) ? 'never' : 'always'}
          shadows={isMobileViewport() ? true : 'soft'}
          dpr={isMobileViewport() ? Math.min(dpr, 1.5) : dpr}
          camera={{ fov: isPortraitViewport() ? 44 : 31, near: 0.4, far: 260, position: [0.2, 11.2, 28.5] }}
          gl={{ alpha: !playable, antialias: true, preserveDrawingBuffer: !playable, powerPreference: isMobileViewport() ? 'default' : 'high-performance' }}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace
            gl.toneMapping = THREE.ACESFilmicToneMapping
            gl.toneMappingExposure = 1
            gl.domElement.addEventListener('webglcontextlost', event => {
              event.preventDefault()
              console.warn('[ParkPage] WebGL context lost')
            })
            if (playable) requestAnimationFrame(() => requestAnimationFrame(markSceneReady))
          }}
          role="img"
          aria-label="Cozy Matcha Park diorama with playable Matcha Owner, Grocer, high-fidelity Matcha Kiosk, arched bridge, and flowing reflective water"
        >
          {playable && <ClarityR3FMirror targetRef={clarityMirrorRef} />}
          <PerformanceMonitor
            onDecline={() => setDpr(value => Math.max(isMobileViewport() ? 1 : 0.75, value - 0.25))}
            onIncline={() => setDpr(value => Math.min(getSceneDpr(playable)[1], value + 0.25))}
          />
          <ParkScene
            onCross={playable ? () => useGameStore.getState().recordEvent('cycle_bridge') : undefined}
            look={activeLook}
            timeState={evaluateParkTime(activeHour)}
            movementRef={movementRef}
            controlsRef={controlsRef}
            onContextChange={setContext}
            onDeliveryTelemetry={setDeliveryTelemetry}
            onOpenMarketStall={handleOpenMarketStall}
            onCompleteDelivery={handleCompleteDelivery}
            onRidingChange={setRiding}
            onWaveTargetChange={setWaveTarget}
            CartComponent={CartComponent}
            equippedUpgrades={equippedUpgrades}
          />
        </Canvas>

        {/* Interactive Notice Toast */}
        {notice && (
          <div className="vs-park-notice" role="status">
            {notice}
          </div>
        )}

        {/* Third-Person Bike Delivery Compass & Distance Tracker */}
        {packed && deliveryTelemetry && !conversing && !market && !menuOpen && (
          <div className="vs-delivery-tracker" role="status" aria-live="polite">
            <span
              className="vs-delivery-tracker-arrow"
              style={{ transform: `rotate(${deliveryTelemetry.relativeAngleDeg}deg)` }}
              aria-hidden="true"
            >
              ↑
            </span>
            <span>
              {deliveryTelemetry.customer} · {deliveryTelemetry.destName}
            </span>
            <span className="vs-delivery-tracker-dist">
              {deliveryTelemetry.readyToDeliver ? 'Arrived!' : `${deliveryTelemetry.dist}m`}
            </span>
            {deliveryTelemetry.readyToDeliver ? (
              <button type="button" className="vs-delivery-tracker-deliver" onClick={handleCompleteDelivery}>
                Hand over drink
              </button>
            ) : !riding ? (
              <button
                type="button"
                className="vs-delivery-tracker-deliver"
                onClick={context.nearBike ? toggleBike : handleWalkToBike}
              >
                {context.nearBike ? 'Hop on bike' : 'Walk to bike'}
              </button>
            ) : null}
          </div>
        )}

        {market && <Market stall={market} close={() => setMarket(null)} />}
        {playable && onboarded && !conversing && !market && !menuOpen && !notice && (
          <div className={`river-invite${packed ? ' is-delivery' : isPro ? ' is-market' : intro ? ' is-pro-intro' : ''}`}>
            {packed ? <>
              <strong>{riding ? `3rd-person delivery → ${activeDest.name}` : `Hop on your bike to deliver to ${activeDest.name}`}</strong>
              <button onClick={() => useGameStore.getState().cancelDelivery()}>Cancel</button>
            </> : isPro ? <strong>Farmer’s Market Square · {marketOpen(inGameMinutes) ? 'Open until 6 PM' : 'Opens at 8 AM'} far across the bridge</strong>
              : intro && <>
                <button onClick={() => useGameStore.getState().openMenu('premium')}>Explore PRO → Farmer’s Market &amp; bike deliveries</button>
                <button aria-label="Dismiss introduction" onClick={() => { setIntro(false); localStorage.setItem('cozy-river-intro','1') }}>×</button>
              </>}
          </div>
        )}
        {!conversing && !market && <>
          {/* On-Screen 8-Directional D-Pad (bottom-left of stage) */}
          <div className="vs-park-dpad-wrap">
            <DPad movement={movementRef} horizontalVerb="Move" diagonals />
          </div>

          {/* Proximity-driven actions: only show Ride Bike or Sit when actually close to the bike or bench */}
          <div className="vs-park-actions">
            {packed && deliveryTelemetry?.readyToDeliver && (
              <button type="button" className="vs-park-action-btn vs-park-action-btn--primary" onClick={handleCompleteDelivery}>
                🍵 Hand over drink
              </button>
            )}
            {riding && (
              <button type="button" className="vs-park-action-btn" onClick={toggleBike}>
                🚲 Park bike here
              </button>
            )}
            {!riding && context.nearBike && context.action !== 'bike' && (
              <button type="button" className="vs-park-action-btn" onClick={toggleBike}>
                🚲 Ride bike
              </button>
            )}
            <WaveInteraction targetName={waveTarget?.name ?? null} onWave={handleWave} />
            {context.action && (
              <button type="button" className="vs-park-action-btn vs-park-action-btn--primary" onClick={handleInteract}>
                {context.label}
              </button>
            )}
            {!waveTarget && (
              <button type="button" className="vs-park-action-btn" onClick={handleWave}>
                👋 Wave
              </button>
            )}
          </div>
        </>}

        {/* Conversation: progress and replies along the bottom, the result stamp up top */}
        {phase === 'talking' && dialogue && (
          <div className="vs-park-dialogue">
            <div className="vs-park-dialogue-meta">
              <DialogueProgress current={Math.min(3, dialogue.step + 1)} />
              {!dialogue.result && (
                <UiButton variant="tertiary" className="vs-park-walkaway" onClick={() => useConversationStore.getState().cancel()}>
                  Walk away
                </UiButton>
              )}
            </div>
            {beat === 'choosing' && <DialogueOptions options={dialogue.options} onSelect={choose} />}
          </div>
        )}
        {phase === 'outcome' && dialogue?.result && (
          <div className="vs-park-outcome">
            <ConversationOutcome
              outcome={dialogue.result.outcome}
              multiplier={dialogue.result.multiplier}
              insight={dialogue.result.insight}
              onDone={() => useConversationStore.getState().part()}
            />
          </div>
        )}
      </div>

      {!playable && <footer className="vs-park-dock">
        <div className="vs-park-scrubber-row">
          <button
            type="button"
            className="vs-park-play-btn"
            aria-pressed={playing}
            onClick={() => setPlaying(p => !p)}
          >
            {playing ? '⏸ Pause Cycle' : '▶ Play 24h Cycle'}
          </button>

          <div className="vs-park-slider-wrap">
            <input
              type="range"
              className="vs-park-slider"
              min={0}
              max={24}
              step={0.05}
              value={hour}
              aria-label="Time of day (0 to 24 hours)"
              onChange={e => {
                setPlaying(false)
                setHour(Number(e.target.value))
              }}
            />
          </div>
        </div>

        <div className="vs-park-presets" role="group" aria-label="Time of day presets">
          {TIME_PRESETS.map(preset => (
            <button
              key={preset.label}
              type="button"
              className="vs-park-preset-btn"
              aria-pressed={Math.abs(hour - preset.hour) < 0.45}
              onClick={() => {
                setPlaying(false)
                setHour(preset.hour)
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </footer>}
    </div>
  )
}
