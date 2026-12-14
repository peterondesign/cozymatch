import { PerformanceMonitor } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import leafPng from '../ui/assets/qte/png-atoms/step-leaf.png'
import '../ui/styles.css'
import './cafe.css'
import type { Look } from './stall/look'
import { StallScene } from './stall/StallScene'
import type { CustomerReaction } from './stall/customer'
import { createPrepState, resetPrep, type Mode } from './stall/prepState'
import { PrepQte } from './PrepQte'
import { RECIPES, CUSTOMERS, evaluateOrderOutcome, type OrderOutcome, type Recipe } from '../../cafe/recipes'
import { drinkArt } from '../ui/qte/DrinkIconLibrary'
import { CLEAN_AFTER, DELIVERY_FEE, nextRecipe } from '../../game/riverside'
import { CounterClean } from './CounterClean'
import { navigateToScene } from '../../navigation'
import { cafeSessionReducer, createCafeSession } from '../../game/scenes/cafe/cafeSession'
import { GameHudBar } from '../../game/GameHudBar'
import { getLevelCompletion, useGameStore, useVisibleUpgrades } from '../../game/gameStore'
import { useGrocerStore } from '../../store'
import { cafeAudio } from '../../cafe/audio'
import { isLoaderDone, markSceneReady } from '../../sceneLifecycle'
import { getSceneDpr, isMobileViewport, isPortraitViewport } from '../../mobilePerf'
import { UiButton } from '../ui/Button'
import { GUEST_PROFILES } from '../characters/character-profiles'
import { formatMultiplier, goldMultiplierAt, tipChanceAt } from '../../game/goldBoost'
import { exposeDev } from '../../game/devHooks'
import { grocerCatalog } from '../../grocerCatalog'
import { useToastStore } from '../../game/toastStore'
import { triggerCoinFlight } from '../../game/CoinFlight'
import { deliveryDestinationFor } from '../park/park-geometry'
import * as THREE from 'three'

/** The park conversation boost at the moment an order is paid out */
function boostAtPayout() {
  const { goldBoost } = useGameStore.getState()
  const now = Date.now()
  return { goldMultiplier: goldMultiplierAt(goldBoost, now), tipChance: tipChanceAt(goldBoost, now), tipRoll: Math.random() }
}

function ingredientName(id: string) {
  return grocerCatalog.find(item => item.id === id)?.name ?? id
}

function missingIngredients(recipe: Recipe): { id: string; name: string; count: number }[] {
  const needed = new Map<string, number>()
  recipe.steps.forEach(step => {
    if (step.ingredientId) needed.set(step.ingredientId, (needed.get(step.ingredientId) ?? 0) + 1)
  })
  const pantry = useGrocerStore.getState().pantry
  return [...needed].flatMap(([id, count]) => {
    const available = pantry[id] ?? 0
    return available < count ? [{ id, name: ingredientName(id), count: count - available }] : []
  })
}

const LOOKS: { id: Look; label: string }[] = [
  { id: 'clay', label: 'Clay' },
  { id: 'colour', label: 'Colour' },
]

/** Seconds between one guest walking off and the next one setting out. */
const NEXT_GUEST_DELAY = 1.8
/** The result stays up at least this long, so mashing the last QTE cannot skip it. */
const RESULT_MIN_SECONDS = 1.2

function queuedRecipe(index: number) {
  const { currentLevel, riverside, isPro } = useGameStore.getState()
  return nextRecipe(RECIPES, index, currentLevel, riverside, isPro)
}

/** Counts up to a value so earning coins feels like a reward rather than a number change. */
function useCountUp(value: number, active: boolean) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!active) {
      setShown(0)
      return
    }
    const start = performance.now()
    let raf = 0
    const tick = () => {
      const k = Math.min(1, (performance.now() - start) / 900)
      setShown(Math.round(value * (1 - (1 - k) ** 3)))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, active])
  return shown
}

function launchBikeDelivery() {
  sessionStorage.setItem('cozy-park-entry-from', 'tea')
  sessionStorage.setItem('cozy-park-auto-bike', '1')
  navigateToScene('/park')
}

function ResultCard({
  outcome,
  onNext,
  remaining,
  packedDeliveryLabel,
}: {
  outcome: OrderOutcome
  onNext: () => void
  remaining: number
  packedDeliveryLabel?: string | null
}) {
  const total = useCountUp(outcome.totalCoins, true)
  const currentLevel = useGameStore(state => state.currentLevel)
  const objectiveProgress = useGameStore(state => state.objectiveProgress)
  const level = getLevelCompletion(currentLevel, objectiveProgress)
  const won = outcome.kind !== 'loss'
  const rows: [string, number][] = [
    ['Drink', outcome.baseCoins],
    ['Tip', outcome.tipCoins],
    ['Streak', outcome.streakBonus],
    ['Pantry', outcome.pantryBonus],
    [`Park chat ${formatMultiplier(outcome.multiplier)}`, outcome.boostCoins],
  ]
  return (
    <section className={`vs-cafe-result-card is-${outcome.kind}`} aria-live="polite">
      <div className="vs-cafe-result-stars" aria-label={`${outcome.stars} stars`}>
        {[0, 1, 2].map(i => <span key={i} className={i < outcome.stars ? 'is-on' : ''}>★</span>)}
      </div>
      <strong className="vs-cafe-result-title">{outcome.title}</strong>
      <span className="vs-cafe-result-quality">{outcome.quality}% quality</span>
      {won ? (
        <>
          <div className="vs-cafe-result-coins">
            <span className="vs-cafe-coin" aria-hidden />+{total}
          </div>
          <ul className="vs-cafe-result-breakdown">
            {rows.filter(([, amount]) => amount !== 0).map(([label, amount]) => (
              <li key={label} className={amount < 0 ? 'is-penalty' : undefined}><span>{label}</span><b>{amount < 0 ? `−${-amount}` : `+${amount}`}</b></li>
            ))}
          </ul>
        </>
      ) : (
        <p className="vs-cafe-result-sub">{outcome.subtitle}</p>
      )}
      <div className="vs-cafe-result-level">
        <span>Level {currentLevel} · {remaining ? `${remaining} until cleaning` : 'Cleaning time!'}</span>
        {level.items.slice(0, 2).map(item => (
          <div key={item.id} className="vs-cafe-result-objective">
            <small>{item.label}</small>
            <i><b style={{ width: `${(item.current / item.target) * 100}%` }} /></i>
          </div>
        ))}
      </div>
      {packedDeliveryLabel ? (
        <div style={{ display: 'flex', gap: 8, width: '100%', justifyContent: 'center', flexWrap: 'wrap' }}>
          <UiButton variant="primary" onClick={launchBikeDelivery}>
            <span>🚲 Hop on bike → {packedDeliveryLabel}</span>
          </UiButton>
          <UiButton variant="secondary" onClick={onNext}>
            <span>{remaining ? 'Next guest' : 'Clean counter'}</span>
          </UiButton>
        </div>
      ) : (
        <UiButton variant="primary" onClick={onNext}>
          <span>{remaining ? 'Next guest' : 'Clean counter'}</span>
        </UiButton>
      )}
    </section>
  )
}

/** The café stall as a WebGL scene made only of code: geometry, shaders and canvas-drawn textures. */
export function CafePage({ playable = false }: { playable?: boolean }) {
  const [look, setLook] = useState<Look>('clay')
  const activeLook = playable ? 'colour' : look
  const menuOpen = useGameStore(state => state.menuOpen)
  const equippedUpgrades = useVisibleUpgrades()
  const pantry = useGrocerStore(state => state.pantry)
  const [mode, setMode] = useState<Mode>('stall')
  const [customerVisible, setCustomerVisible] = useState(false)
  const clarityMirrorRef = useRef<HTMLImageElement | null>(null)
  const [reaction, setReaction] = useState<CustomerReaction>('none')
  const [cameraReset, setCameraReset] = useState(0)
  const [dpr, setDpr] = useState(() => isMobileViewport() ? getSceneDpr(playable)[1] : (playable ? 1.25 : 1.5))
  const [session, dispatchSession] = useReducer(cafeSessionReducer, playable, live => createCafeSession(live ? queuedRecipe(0) : RECIPES[0]))
  const [prep] = useState(() => createPrepState(session.recipe))
  const world = useGameStore(s => s.riverside)
  const isPro = useGameStore(s => s.isPro)
  const remaining = playable ? Math.max(0, CLEAN_AFTER - world.served + world.cleaned) : CLEAN_AFTER
  const ticket = world.ticket
  const [dismissedDeliveryNumber, setDismissedDeliveryNumber] = useState<number | null>(null)
  const [outcome, setOutcome] = useState<OrderOutcome | null>(null)
  const [earnedPop, setEarnedPop] = useState<{ amount: number; key: number } | null>(null)
  const [cleanProgress, setCleanProgress] = useState({ cleaned: 0, total: 7, ratio: 0, done: false })
  const [cleanWipeSignal, setCleanWipeSignal] = useState(0)
  const outcomeAt = useRef(0)
  const cleaningActive = playable && !remaining && !outcome && !menuOpen
  const sceneMode: Mode = cleaningActive ? 'clean' : mode
  const handleCleanComplete = useCallback(() => {
    useGameStore.getState().cleanCounter()
  }, [])
  const handleWipeNext = useCallback(() => {
    setCleanWipeSignal(s => s + 1)
  }, [])
  const deliveryDest = useMemo(() => deliveryDestinationFor(ticket?.dest), [ticket?.dest])
  const recipe = session.recipe
  useEffect(() => {
    if (!playable || ticket?.stage !== 'accepted' || recipe.id === ticket.recipe) return
    if (session.phase !== 'entering' && session.phase !== 'ready') return
    const delivery = RECIPES.find(r => r.id === ticket.recipe)
    if (delivery) {
      resetPrep(prep, delivery)
      dispatchSession({ type: 'queue-delivery', recipe: delivery })
    }
  }, [playable, ticket, recipe, prep, session.phase])
  // Someone won over in the park takes the next free spot in the queue
  const [invited, setInvited] = useState<{ order: number; index: number } | null>(null)
  const invitedOrderRef = useRef(-1)
  useEffect(() => {
    if (!playable || !remaining || session.phase !== 'entering' || invitedOrderRef.current === session.orderIndex) return
    invitedOrderRef.current = session.orderIndex
    const id = useGameStore.getState().takeInvitedGuest()
    const index = id ? GUEST_PROFILES.findIndex(profile => profile.id === id) : -1
    setInvited(index >= 0 ? { order: session.orderIndex, index } : null)
  }, [playable, session.phase, session.orderIndex, remaining])
  const invitedGuest = invited?.order === session.orderIndex
  const guestIndex = invitedGuest ? invited.index : session.orderIndex % GUEST_PROFILES.length
  // The guest at the counter is one of the shared cast; their order lines come from the customer list
  const customer = { ...CUSTOMERS[session.orderIndex % CUSTOMERS.length], name: GUEST_PROFILES[guestIndex].name }
  const step = recipe.steps[session.stepIndex]
  const sessionRef = useRef(session)
  sessionRef.current = session

  // A guest sets out whenever an order is waiting to be taken
  useEffect(() => {
    if (!remaining || session.phase !== 'entering') return
    if (!playable) {
      dispatchSession({ type: 'customer-ready' })
      return
    }
    // The first guest waits until the loading screen has gone, so the player sees them arrive
    let timer = 0
    const send = () => {
      timer = window.setTimeout(() => setCustomerVisible(true), session.orderIndex === 0 ? 500 : NEXT_GUEST_DELAY * 1000)
    }
    if (isLoaderDone()) send()
    else window.addEventListener('cozy-loader-done', send, { once: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('cozy-loader-done', send)
    }
  }, [playable, session.phase, session.orderIndex, remaining])

  const onCustomerArrive = useCallback(() => {
    dispatchSession({ type: 'customer-ready' })
    cafeAudio.play('bell')
  }, [])

  const pendingAdvanceRef = useRef(false)

  const advanceToNextOrder = useCallback(() => {
    pendingAdvanceRef.current = false
    setDismissedDeliveryNumber(null)
    const current = sessionRef.current
    setReaction('none')
    const next = playable ? queuedRecipe(current.orderIndex + 1) : RECIPES[(current.orderIndex + 1) % RECIPES.length]
    resetPrep(prep, next)
    dispatchSession({ type: 'next-order', recipe: next })
  }, [prep, playable])

  const onCustomerDepart = useCallback(() => {
    if (pendingAdvanceRef.current) advanceToNextOrder()
  }, [advanceToNextOrder])

  const turnAwayGuest = useCallback((missing: { id: string; name: string; count: number }[]) => {
    const current = sessionRef.current
    const first = missing[0]
    useToastStore.getState().push({
      tone: 'error',
      title: `Out of ${first.name}`,
      detail: `Couldn't make ${current.recipe.name}. Restock at the Grocer or Garden.`,
      duration: 4800,
    })
    cafeAudio.play('loss')
    setReaction('sad')
    pendingAdvanceRef.current = true
    setCustomerVisible(false)
  }, [])

  const startOrder = useCallback(() => {
    if (sessionRef.current.phase !== 'ready' || !remaining || useGameStore.getState().menuOpen) return
    const missing = playable ? missingIngredients(sessionRef.current.recipe) : []
    if (missing.length) {
      turnAwayGuest(missing)
      return
    }
    const low = sessionRef.current.recipe.steps
      .map(step => step.ingredientId)
      .filter((id): id is string => !!id)
      .filter((id, index, ids) => ids.indexOf(id) === index)
      .map(id => ({ id, name: ingredientName(id), count: useGrocerStore.getState().pantry[id] ?? 0 }))
      .filter(item => item.count <= 2)
    if (low.length) {
      useToastStore.getState().push({
        tone: 'warning',
        title: `${low[0].name} is running low`,
        detail: `${low[0].count} left in your pantry.`,
        duration: 3600,
      })
    }
    resetPrep(prep, sessionRef.current.recipe)
    setOutcome(null)
    setReaction('none')
    dispatchSession({ type: 'start-recipe' })
    setMode('prep')
  }, [prep, turnAwayGuest, remaining, playable])

  const finishOrder = useCallback((evaluated: OrderOutcome, scores: number[] = []) => {
    outcomeAt.current = performance.now()
    setOutcome(evaluated)
    setMode(playable && evaluated.kind !== 'loss' ? 'pickup' : 'stall')
    setReaction(evaluated.kind === 'loss' ? 'sad' : 'happy')
    if (!playable) return
    if (evaluated.kind !== 'loss') {
      useGrocerStore.getState().addCoins(evaluated.totalCoins)
      // The serve goes last, so an order that completes a level never also counts towards the next
      if (evaluated.kind === 'excellent') useGameStore.getState().recordEvent('excellent_order', 1)
      useGameStore.getState().recordGoldEarned(evaluated.totalCoins, 'cafe_order')
      useGameStore.getState().serveDrink(sessionRef.current.recipe, scores, evaluated.kind === 'excellent', prep.missedCut)
      cafeAudio.play(evaluated.kind === 'excellent' ? 'excellentWin' : 'win')
      if (evaluated.totalCoins > 0) {
        setEarnedPop({ amount: evaluated.totalCoins, key: Date.now() })
        triggerCoinFlight({
          amount: evaluated.totalCoins,
          originX: 0.5,
          originY: 0.56,
          label: evaluated.kind === 'excellent' ? 'Excellent Serve!' : 'Order Served!',
        })
      }
    } else {
      cafeAudio.play('loss')
    }
  }, [playable, prep])

  useEffect(() => {
    if (mode !== 'pickup' || menuOpen) return
    const timer = window.setTimeout(() => setMode('stall'), matchMedia('(prefers-reduced-motion: reduce)').matches ? 650 : 2100)
    return () => window.clearTimeout(timer)
  }, [mode, menuOpen])

  const nextGuest = useCallback(() => {
    if (performance.now() - outcomeAt.current < RESULT_MIN_SECONDS * 1000) return
    if (pendingAdvanceRef.current) return
    setOutcome(null)
    if (!playable) return advanceToNextOrder()
    pendingAdvanceRef.current = true
    setCustomerVisible(false)
  }, [playable, advanceToNextOrder])

  const completeStep = useCallback((score: number) => {
    const current = sessionRef.current
    const done = current.recipe.steps[current.stepIndex]
    if (!done || current.phase !== 'playing' || prep.stepIndex !== current.stepIndex) return
    if (playable && done.ingredientId) {
      const available = useGrocerStore.getState().pantry[done.ingredientId] ?? 0
      if (available <= 0) {
        useToastStore.getState().push({
          tone: 'error',
          title: `Out of ${ingredientName(done.ingredientId)}`,
          detail: `This order cannot be completed. Restock before serving the next guest.`,
          duration: 5200,
        })
        const evaluated = evaluateOrderOutcome({
          recipe: current.recipe,
          stepScores: [...current.stepScores, 0],
          streak: current.streak,
          pantryMatches: current.pantryMatches,
          patienceDepleted: true,
          ...boostAtPayout(),
        })
        dispatchSession({ type: 'serve', patienceDepleted: true })
        finishOrder(evaluated)
        return
      }
    }
    const pantryMatch = playable && !!done.ingredientId && useGrocerStore.getState().consumePantry(done.ingredientId)
    if (playable && done.ingredientId) {
      const left = useGrocerStore.getState().pantry[done.ingredientId] ?? 0
      if (left === 1) {
        useToastStore.getState().push({
          tone: 'warning',
          title: `${ingredientName(done.ingredientId)} is running low`,
          detail: 'Only 1 left in the pantry.',
          duration: 3600,
        })
      }
    }
    prep.stepIndex = current.stepIndex + 1
    prep.progress = 0
    dispatchSession({ type: 'complete-step', score, pantryMatch })
    if (current.stepIndex + 1 < current.recipe.steps.length) return
    const evaluated = evaluateOrderOutcome({
      recipe: current.recipe,
      stepScores: [...current.stepScores, score],
      streak: current.streak,
      pantryMatches: current.pantryMatches + (pantryMatch ? 1 : 0),
      patienceDepleted: current.patience <= 0,
      ...boostAtPayout(),
    })
    dispatchSession({ type: 'serve', patienceDepleted: current.patience <= 0 })
    finishOrder(evaluated, [...current.stepScores, score])
  }, [finishOrder, prep, playable])

  exposeDev('__cozyCafe', { startOrder, completeStep, nextGuest, session: sessionRef })

  // Patience drains while the guest waits and while the drink is made
  useEffect(() => {
    if (!playable || session.phase !== 'playing') return
    const timer = window.setInterval(() => dispatchSession({ type: 'tick-patience', seconds: 0.25 }), 250)
    return () => window.clearInterval(timer)
  }, [playable, session.phase])

  // A guest who runs out of patience gives up and leaves
  useEffect(() => {
    if (!playable || session.phase !== 'playing' || session.patience > 0) return
    const evaluated = evaluateOrderOutcome({
      recipe: session.recipe,
      stepScores: session.stepScores,
      streak: session.streak,
      pantryMatches: session.pantryMatches,
      patienceDepleted: true,
    })
    dispatchSession({ type: 'serve', patienceDepleted: true })
    resetPrep(prep, session.recipe)
    finishOrder(evaluated)
  }, [playable, session, finishOrder, prep])

  // Space takes the order and calls the next guest, like the buttons
  useEffect(() => {
    if (sceneMode !== 'stall') return
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return
      if ((event.target as HTMLElement)?.tagName === 'BUTTON') return
      if (sessionRef.current.phase === 'ready') {
        event.preventDefault()
        startOrder()
      } else if (outcome) {
        event.preventDefault()
        nextGuest()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sceneMode, outcome, startOrder, nextGuest])

  const ordering = mode === 'stall' && session.phase === 'ready' && !outcome && remaining > 0
  const deliveryBannerVisible = ordering && ticket?.stage !== 'paid' && ticket?.stage !== 'cancelled' &&
    (ticket?.number ? dismissedDeliveryNumber !== ticket.number : dismissedDeliveryNumber !== -1)
  const patienceLow = session.patience < 0.3
  const orderMissing = useMemo(() => (playable && ordering ? missingIngredients(recipe) : []), [playable, ordering, recipe, pantry])
  const orderLow = useMemo(() => {
    if (!ordering || orderMissing.length) return []
    const ids = [...new Set(recipe.steps.map(s => s.ingredientId).filter((id): id is string => !!id))]
    return ids.map(id => ({ id, name: ingredientName(id), count: pantry[id] ?? 0 })).filter(item => item.count <= 2)
  }, [ordering, orderMissing.length, recipe, pantry])

  return (
    <div className={`vs-cafe vs-cafe--${activeLook}${playable ? ' vs-cafe--playable' : ''}`}>
      <header className="vs-cafe-bar">
        {!playable && <div>
          <h1 className="vs-cafe-title">Café stall</h1>
          <p className="vs-cafe-sub">{recipe.name}</p>
        </div>}
        <div className="vs-cafe-header-right">
          {playable && <GameHudBar showExitToPark earnedPop={earnedPop ?? undefined} />}
          {!playable && <div className="vs-cafe-toggle" role="group" aria-label="Surface look">
            {LOOKS.map(option => (
              <button key={option.id} type="button" aria-pressed={look === option.id} onClick={() => setLook(option.id)}>
                {option.label}
              </button>
            ))}
          </div>}
        </div>
      </header>

      <div className={`vs-cafe-stage is-${sceneMode}`}>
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
          frameloop={playable && menuOpen ? 'never' : 'always'}
          shadows={isMobileViewport() ? true : 'soft'}
          dpr={isMobileViewport() ? Math.min(dpr, 2) : dpr}
          camera={{ fov: isPortraitViewport() ? 24 : 15, near: 0.5, far: 700, position: [0, 6.0, 21.5] }}
          gl={{ alpha: !playable, antialias: true, powerPreference: isMobileViewport() ? 'default' : 'high-performance' }}
          role="img"
          aria-label={`Matcha café stall. ${mode === 'prep' ? `Preparing ${recipe.name}` : 'Counter view'}`}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace
            gl.toneMapping = THREE.ACESFilmicToneMapping
            gl.toneMappingExposure = 1
            gl.domElement.addEventListener('webglcontextlost', event => {
              event.preventDefault()
              console.warn('[CafePage] WebGL context lost')
            })
            if (playable) requestAnimationFrame(() => requestAnimationFrame(markSceneReady))
          }}
        >
          <PerformanceMonitor
            onDecline={() => setDpr(value => Math.max(isMobileViewport() ? 1 : 0.75, value - 0.25))}
            onIncline={() => setDpr(value => Math.min(isMobileViewport() ? 2 : (playable ? 1.5 : 1.75), value + 0.25))}
          />
          <StallScene
            look={activeLook}
            mode={sceneMode}
            prep={prep}
            equipped={equippedUpgrades}
            parkWindow={playable}
            customerVisible={customerVisible && !cleaningActive}
            customerIndex={guestIndex}
            customerReaction={reaction}
            onCustomerArrive={onCustomerArrive}
            onCustomerDepart={onCustomerDepart}
            playable={playable}
            cameraReset={cameraReset}
            cleanWipeSignal={cleanWipeSignal}
            onCleanProgress={setCleanProgress}
            onCleanComplete={handleCleanComplete}
          />
        </Canvas>

        {cleaningActive && <CounterClean progress={cleanProgress} onWipeNext={handleWipeNext} />}
        {playable && deliveryBannerVisible && (
          <div className="river-dispatch">
            <button
              type="button"
              className="river-dispatch-main"
              onClick={() => {
                const game = useGameStore.getState()
                if (!isPro) game.openMenu('premium')
                else if (ticket?.stage === 'packed') launchBikeDelivery()
                else if (ticket?.stage === 'accepted') game.cancelDelivery()
                else {
                  setDismissedDeliveryNumber(null)
                  game.acceptDelivery(recipe.id)
                }
              }}
            >
              <b>{ticket?.stage === 'packed' ? `🚲 Packed! Hop on bike → ${deliveryDest.name}` : `${isPro ? '' : 'PRO · '}Bike delivery · +${DELIVERY_FEE} gold`}</b>
              <span>{ticket?.stage === 'accepted' ? `Brew for ${ticket.customer ?? 'Sora'} (${deliveryDest.name})` : ticket?.stage === 'packed' ? `3rd-person ride to ${ticket.customer ?? 'Sora'} · follow the golden arrow` : `${recipe.name} → Park delivery`}</span>
            </button>
            <button
              type="button"
              className="river-dispatch-dismiss"
              aria-label="Dismiss bike delivery banner"
              onClick={() => {
                setDismissedDeliveryNumber(ticket?.number ?? -1)
                if (ticket?.stage === 'accepted' || ticket?.stage === 'packed') {
                  useGameStore.getState().cancelDelivery()
                }
              }}
            >
              ×
            </button>
          </div>
        )}
        {ordering && (
          <div className="vs-cafe-order-bubble" role="dialog" aria-label={`${customer.name} orders ${recipe.name}`}>
            <img className="cafe-drink-art" src={drinkArt(recipe.name)} alt="" />
            <div className="vs-cafe-order-text">
              <small>{customer.name}{invitedGuest && <em className="vs-cafe-invited"> · met you in the park</em>}</small>
              <strong>{recipe.name}, please!</strong>
              <ol className="vs-cafe-order-steps">
                {recipe.steps.filter(s => s.action !== 'serve').map(s => <li key={s.id}>{s.label}</li>)}
              </ol>
              {orderMissing.length > 0 && (
                <span className="vs-cafe-stock-note is-missing">
                  Out of {orderMissing.map(m => m.name).join(', ')}
                </span>
              )}
              {orderLow.length > 0 && (
                <span className="vs-cafe-stock-note is-low">
                  Low stock: {orderLow[0].name} ({orderLow[0].count} left)
                </span>
              )}
            </div>
            {orderMissing.length > 0 ? (
              <UiButton variant="secondary" onClick={() => turnAwayGuest(orderMissing)}>
                <span>Sorry, we’re out</span>
              </UiButton>
            ) : (
              <UiButton variant="primary" onClick={startOrder}>
                <img src={leafPng} alt="" width={22} height={22} draggable={false} />
                <span>Brew</span>
              </UiButton>
            )}
          </div>
        )}

        {mode === 'prep' && step && (
          <>
            <div className="vs-cafe-prep-strip" aria-label={`${recipe.name}, step ${session.stepIndex + 1} of ${recipe.steps.length}`}>
              <span className="vs-cafe-prep-name">{step.label}</span>
              <ol>
                {recipe.steps.map((s, i) => (
                  <li key={s.id} className={i < session.stepIndex ? 'is-done' : i === session.stepIndex ? 'is-current' : ''} title={s.label} />
                ))}
              </ol>
              {playable && (
                <span className={`vs-cafe-patience${patienceLow ? ' is-low' : ''}`} aria-label={`Patience ${Math.round(session.patience * 100)}%`}>
                  <b style={{ transform: `scaleX(${session.patience})` }} />
                </span>
              )}
            </div>
            <PrepQte key={`${session.orderIndex}-${session.stepIndex}`} step={step} prep={prep} onComplete={completeStep} />
          </>
        )}

        {outcome && mode === 'stall' && (
          <ResultCard
            outcome={outcome}
            onNext={nextGuest}
            remaining={remaining}
            packedDeliveryLabel={playable && ticket?.stage === 'packed' ? deliveryDest.name : null}
          />
        )}

        {mode === 'stall' && (
          <button
            type="button"
            className="vs-cafe-camera-reset"
            onClick={() => setCameraReset(value => value + 1)}
            aria-label="Reset camera"
            title="Reset camera"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
