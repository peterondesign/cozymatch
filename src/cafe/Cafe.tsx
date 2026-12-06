import { useCallback, useEffect, useRef, useState } from 'react'
import { useGrocerStore } from '../store'
import { isNight, markSceneReady, saveNight } from '../sceneLifecycle'
import { getLevel } from '../levels/levelCatalog'
import { useProgressionStore } from '../levels/progressionStore'
import { GameHudBar } from '../game/GameHudBar'
import { UiButton, UiIconButton } from '../visual-system/ui/Button'
import { useGameStore } from '../game/gameStore'
import { recordCloudGoldEarning } from '../game/supabaseSync'
import { cafeAudio } from './audio'
import { DrinkBadgeSvg, StepIcon } from './CafeIcons'
import { MinigameOverlay } from './MinigameOverlay'
import {
  MAX_RUINED_STEPS,
  RUINED_STEP_THRESHOLD,
  averageQuality,
  evaluateOrderOutcome,
  gradeStep,
  pickOrder,
  type OrderOutcome,
} from './recipes'
import { Cafe3DScene } from './Cafe3DScene'
import type { CafeRenderState, CustomerMood } from './sceneRenderer'
import './cafe.css'

type Phase = 'entering' | 'ready' | 'playing' | 'serving' | 'leaving' | 'result'

export function Cafe() {
  const addCoins = useGrocerStore(state => state.addCoins)
  const consumePantry = useGrocerStore(state => state.consumePantry)
  const menuOpen = useGameStore(state => state.menuOpen)
  const onboarded = useGameStore(state => state.onboarded)

  const [night, setNight] = useState(isNight)
  const [muted, setMuted] = useState(false)
  const [loaderDone, setLoaderDone] = useState(() => typeof document === 'undefined' || !document.querySelector('.matcha-loader'))
  const [orderIndex, setOrderIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>('entering')
  const [stepIndex, setStepIndex] = useState(0)
  const [stepScores, setStepScores] = useState<number[]>([])
  const [pantryMatches, setPantryMatches] = useState(0)
  const [streak, setStreak] = useState(0)
  const [servedCount, setServedCount] = useState(0)
  const [patience, setPatience] = useState(1)
  const [outcome, setOutcome] = useState<OrderOutcome | null>(null)
  const [earnedPop, setEarnedPop] = useState<{ key: number; amount: number }>({ key: 0, amount: 0 })
  const [stockDismissed, setStockDismissed] = useState(false)
  const pantry = useGrocerStore(state => state.pantry)

  const { recipe, customer } = pickOrder(orderIndex)
  const missingIngredients = recipe.steps
    .map(s => s.ingredientId)
    .filter((id): id is string => typeof id === 'string' && (pantry[id] ?? 0) <= 1)
    .filter((id, i, arr) => arr.indexOf(id) === i)
  const outOfStockCount = recipe.steps
    .map(s => s.ingredientId)
    .filter((id): id is string => typeof id === 'string' && (pantry[id] ?? 0) <= 0).length
  const currentStep = recipe.steps[stepIndex] ?? null
  const quality = averageQuality(stepScores)
  const ruinedSteps = stepScores.filter(s => s < RUINED_STEP_THRESHOLD).length

  const renderStateRef = useRef<CafeRenderState>({
    night,
    recipe,
    customer,
    customerPresence: 0,
    customerWalking: true,
    customerMood: 'neutral',
    completedSteps: 0,
    activeStepVisual: null,
    actionProgress: 0,
    lastPulseAt: 0,
    cursorX: 0,
    cursorY: 0,
    bowlAngle: 0,
    serveSlide: 0,
    quality: 0,
    burstText: null,
    burstColor: '#ffe77a',
    burstAt: 0,
    messyCount: 0,
  })

  // Sync day/night automatically from the global 50x in-game clock
  useEffect(() => {
    const sync = () => {
      const n = isNight()
      setNight(n)
      renderStateRef.current.night = n
    }
    window.addEventListener('cozy-theme-change', sync)
    return () => window.removeEventListener('cozy-theme-change', sync)
  }, [])

  useEffect(() => {
    const s = renderStateRef.current
    s.recipe = recipe
    s.customer = customer
    s.completedSteps = stepIndex
    s.quality = quality
    s.messyCount = ruinedSteps
    s.activeStepVisual = phase === 'playing' && currentStep ? currentStep.visual : null
  }, [recipe, customer, stepIndex, quality, ruinedSteps, phase, currentStep])

  // Signal MatchaLoader that Café is ready immediately, and wait for loader to clear before starting walk-in
  useEffect(() => {
    markSceneReady()
    if (!document.querySelector('.matcha-loader')) {
      setLoaderDone(true)
      return
    }
    const onDone = () => setLoaderDone(true)
    window.addEventListener('cozy-loader-done', onDone)
    return () => window.removeEventListener('cozy-loader-done', onDone)
  }, [])

  const finishOrder = useCallback((finalScores: number[], finalPantry: number, patienceDepleted = false) => {
    const evaluated = evaluateOrderOutcome({
      recipe,
      stepScores: finalScores,
      streak,
      pantryMatches: finalPantry,
      patienceDepleted,
    })

    setOutcome(evaluated)
    const rs = renderStateRef.current
    if (evaluated.kind === 'excellent') {
      rs.customerMood = 'excited'
      cafeAudio.play('excellentWin')
      const netCoins = outOfStockCount > 0 ? Math.max(5, Math.round(evaluated.totalCoins * 0.7)) : evaluated.totalCoins
      addCoins(netCoins)
      useProgressionStore.getState().recordServe(evaluated.quality, netCoins)
      const gs = useGameStore.getState()
      gs.recordEvent('serve_customer', 1)
      gs.recordEvent('excellent_order', 1)
      gs.recordGoldEarned(netCoins, 'cafe_order')
      void recordCloudGoldEarning(gs.recoveryCode, netCoins, 'cafe_order')
      setEarnedPop(prev => ({ key: prev.key + 1, amount: netCoins }))
      setStreak(s => s + 1)
      setServedCount(c => c + 1)
    } else if (evaluated.kind === 'win') {
      rs.customerMood = 'happy'
      cafeAudio.play('win')
      const netCoins = outOfStockCount > 0 ? Math.max(5, Math.round(evaluated.totalCoins * 0.7)) : evaluated.totalCoins
      addCoins(netCoins)
      useProgressionStore.getState().recordServe(evaluated.quality, netCoins)
      const gs = useGameStore.getState()
      gs.recordEvent('serve_customer', 1)
      gs.recordGoldEarned(evaluated.totalCoins, 'cafe_order')
      void recordCloudGoldEarning(gs.recoveryCode, evaluated.totalCoins, 'cafe_order')
      setEarnedPop(prev => ({ key: prev.key + 1, amount: evaluated.totalCoins }))
      setStreak(s => s + 1)
      setServedCount(c => c + 1)
    } else {
      rs.customerMood = 'disappointed'
      cafeAudio.play('loss')
      setStreak(0)
    }

    setPhase('leaving')
  }, [recipe, streak, addCoins])

  // Customer walk-in animation
  useEffect(() => {
    if (!loaderDone || phase !== 'entering') return
    cafeAudio.play('bell')
    const rs = renderStateRef.current
    rs.customerPresence = 0
    rs.customerWalking = true
    rs.customerMood = 'neutral'
    rs.serveSlide = 0
    rs.bowlAngle = 0
    rs.actionProgress = 0

    const start = performance.now()
    const duration = 1150
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      rs.customerPresence = eased
      if (p < 1) {
        raf = requestAnimationFrame(tick)
      } else {
        rs.customerPresence = 1
        rs.customerWalking = false
        rs.customerMood = 'curious'
        setPhase('ready')
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [loaderDone, phase, orderIndex])

  // Serving slide & customer walk-out animation
  useEffect(() => {
    if (phase !== 'leaving') return
    const rs = renderStateRef.current
    const start = performance.now()
    const holdMs = 550
    const walkOutMs = 950
    let raf = 0
    const tick = (now: number) => {
      const elapsed = now - start
      if (elapsed < holdMs) {
        rs.serveSlide = Math.min(1, elapsed / 380)
        rs.customerWalking = false
      } else {
        const p = Math.min(1, (elapsed - holdMs) / walkOutMs)
        rs.customerWalking = true
        rs.customerPresence = Math.max(0, 1 - p * p)
        if (p >= 1) {
          rs.customerWalking = false
          setPhase('result')
          return
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  // Gentle patience countdown during active preparation (paused while menu/onboarding is open)
  useEffect(() => {
    if (!loaderDone || menuOpen || !onboarded || (phase !== 'ready' && phase !== 'playing')) return
    let last = performance.now()
    const interval = window.setInterval(() => {
      const now = performance.now()
      const dt = document.hidden ? 0 : Math.min(0.25, (now - last) * 0.001)
      last = now
      if (dt <= 0) return
      const patienceScale = getLevel(useProgressionStore.getState().currentLevel).patienceMultiplier
      setPatience(prev => {
        const next = Math.max(0, prev - dt / (recipe.patienceSec * patienceScale))
        if (next < 0.28 && renderStateRef.current.customerMood === 'curious') {
          renderStateRef.current.customerMood = 'worried'
        }
        return next
      })
    }, 150)
    return () => clearInterval(interval)
  }, [loaderDone, menuOpen, onboarded, phase, recipe.patienceSec])

  // Trigger patience loss when meter hits 0
  useEffect(() => {
    if (patience <= 0 && (phase === 'ready' || phase === 'playing')) {
      finishOrder(stepScores, pantryMatches, true)
    }
  }, [patience, phase, stepScores, pantryMatches, finishOrder])

  const startStep = useCallback(() => {
    if (phase !== 'ready' || !currentStep) return
    renderStateRef.current.actionProgress = 0
    renderStateRef.current.customerMood = 'curious'
    setPhase('playing')
  }, [phase, currentStep])

  // Keyboard shortcut: Space / Enter starts the current step when ready
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const gs = useGameStore.getState()
      if (gs.menuOpen || !gs.onboarded) return
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return
      if (phase === 'ready' && (e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault()
        startStep()
      } else if (import.meta.env.DEV && e.key.toLowerCase() === 'n' && !e.repeat) {
        setNight(n => !n)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, startStep])

  const handleProgress = useCallback((progress: number, extra?: { cursorX?: number; cursorY?: number; bowlAngle?: number; pulse?: boolean }) => {
    const rs = renderStateRef.current
    rs.actionProgress = progress
    if (extra?.cursorX !== undefined) rs.cursorX = extra.cursorX
    if (extra?.cursorY !== undefined) rs.cursorY = extra.cursorY
    if (extra?.bowlAngle !== undefined) rs.bowlAngle = extra.bowlAngle
    if (extra?.pulse) rs.lastPulseAt = performance.now()
  }, [])

  const handleStepComplete = useCallback((score: number) => {
    const grade = gradeStep(score)
    const rs = renderStateRef.current
    const now = performance.now()

    let mood: CustomerMood = 'curious'
    if (grade === 'excellent') {
      rs.burstText = `EXCELLENT! ${score}%`
      rs.burstColor = '#ffe56e'
      mood = 'happy'
      cafeAudio.play('excellent')
    } else if (grade === 'good') {
      rs.burstText = `GOOD! ${score}%`
      rs.burstColor = '#b8f078'
      mood = 'happy'
      cafeAudio.play('good')
    } else if (grade === 'okay') {
      rs.burstText = `OKAY ${score}%`
      rs.burstColor = '#ffd080'
      mood = 'neutral'
      cafeAudio.play('tap')
    } else {
      rs.burstText = `MESSY! ${score}%`
      rs.burstColor = '#ff857a'
      mood = 'worried'
      cafeAudio.play('messy')
    }
    rs.burstAt = now
    rs.customerMood = mood
    rs.actionProgress = 1

    let nextPantry = pantryMatches
    if (currentStep?.ingredientId && consumePantry(currentStep.ingredientId)) {
      nextPantry += 1
      setPantryMatches(nextPantry)
    }

    const nextScores = [...stepScores, score]
    setStepScores(nextScores)

    const nextRuined = nextScores.filter(s => s < RUINED_STEP_THRESHOLD).length
    if (nextRuined >= MAX_RUINED_STEPS) {
      setStepIndex(stepIndex + 1)
      finishOrder(nextScores, nextPantry, false)
      return
    }

    if (stepIndex + 1 >= recipe.steps.length) {
      setStepIndex(recipe.steps.length)
      finishOrder(nextScores, nextPantry, false)
      return
    }

    setStepIndex(stepIndex + 1)
    setPhase('ready')
  }, [pantryMatches, currentStep, consumePantry, stepScores, stepIndex, recipe.steps.length, finishOrder])

  const resetForOrder = useCallback((nextIndex: number) => {
    setOrderIndex(nextIndex)
    setStepIndex(0)
    setStepScores([])
    setPantryMatches(0)
    setPatience(1)
    setOutcome(null)
    setPhase('entering')
  }, [])

  const toggleMute = () => {
    const next = !muted
    cafeAudio.muted = next
    setMuted(next)
  }

  const qualityClass = quality >= 90 ? 'excellent' : quality >= 60 ? 'good' : 'low'

  return (
    <main className="cafe-app">
      <Cafe3DScene stateRef={renderStateRef} night={night} customerId={customer.id} />

      {/* Clean cozymatch-style top bar with unified HUD */}
      <div className="topbar cafe-topbar">
        <div className="title-pill">
          <span>🍵</span> Matcha Café
          {streak > 0 && <em className="cafe-streak" title="Win streak">🔥 {streak}</em>}
        </div>
        <GameHudBar
          earnedPop={earnedPop}
          extraLeft={
            <>
              <UiIconButton label={muted ? 'Unmute audio' : 'Mute audio'} className="cafe-icon-btn" onClick={toggleMute}>
                {muted ? '🔇' : '🔊'}
              </UiIconButton>
              <a className="leave-button" href="/park">← Exit to Park</a>
            </>
          }
        />
      </div>

      {/* Parchment Order Card (top-left, matching Counter 2.webp) */}
      <aside className={`order-parchment${phase === 'leaving' || phase === 'result' ? ' order-leaving' : ''}`} aria-live="polite">
        <div className="order-top">
          <div className="order-copy">
            <h2>{recipe.name}</h2>
            <p className="order-guest">for {customer.name} · #{servedCount + 1}</p>
          </div>
          <DrinkBadgeSvg recipe={recipe} />
        </div>
        <div className="order-meter-row">
          <span>Recipe progress</span>
          <strong>{Math.min(stepIndex, recipe.steps.length)} / {recipe.steps.length}</strong>
        </div>
        <div className="order-bar">
          <span style={{ width: `${(Math.min(stepIndex, recipe.steps.length) / recipe.steps.length) * 100}%` }} />
        </div>
        <div className="order-meter-row">
          <span>Order quality</span>
          <strong className={`quality-num quality-${qualityClass}`}>{quality} / 100</strong>
        </div>
        <div className="order-bar">
          <span className={`quality-fill-${qualityClass}`} style={{ width: `${quality}%` }} />
        </div>
        <div className="order-meter-row patience-row">
          <span>Guest patience</span>
          <strong>{Math.round(patience * 100)}%</strong>
        </div>
        <div className="order-bar patience-bar">
          <span className={patience < 0.28 ? 'patience-low' : ''} style={{ width: `${patience * 100}%` }} />
        </div>
        {ruinedSteps > 0 && (
          <div className="order-warn">⚠ {ruinedSteps}/{MAX_RUINED_STEPS} messy steps — stay steady!</div>
        )}
        {phase === 'ready' && currentStep && (
          <div className="order-hint" role="status">Next: {currentStep.hint}</div>
        )}
      </aside>

      {/* Active Minigame Overlay */}
      {phase === 'playing' && currentStep && (
        <MinigameOverlay
          step={currentStep}
          stepNumber={stepIndex + 1}
          totalSteps={recipe.steps.length}
          onProgress={handleProgress}
          onComplete={handleStepComplete}
        />
      )}

      {/* Bottom Step Pills on the Counter Apron (matching Counter 2.webp) */}
      <nav className="step-tray" aria-label="Drink preparation steps">
        {recipe.steps.map((step, index) => {
          const isDone = index < stepIndex
          const isCurrent = index === stepIndex && (phase === 'ready' || phase === 'playing')
          const score = stepScores[index]
          return (
            <UiButton
              key={step.id}
              variant={isCurrent ? 'primary' : 'tertiary'}
              className={`step-pill${isCurrent ? ' is-current' : ''}${isDone ? ' is-done' : ''}${!isCurrent && !isDone ? ' is-locked' : ''}`}
              disabled={!isCurrent || phase !== 'ready'}
              onClick={startStep}
            >
              <span className="step-pill-icon"><StepIcon kind={step.icon} /></span>
              <span className="step-pill-label">{index + 1} {step.label}</span>
              {isDone && score !== undefined && (
                <em className={`step-score-tag ${score >= 90 ? 'tag-excellent' : score < RUINED_STEP_THRESHOLD ? 'tag-messy' : 'tag-good'}`}>
                  {score}%
                </em>
              )}
            </UiButton>
          )
        })}
      </nav>

      {/* Result Modal: Win with Excellent Quality / Win / Loss */}
      {phase === 'result' && outcome && (
        <div className="result-backdrop" role="dialog" aria-modal="true" aria-label={outcome.title}>
          <div className={`result-card result-${outcome.kind}`}>
            <div className="result-stars" aria-label={`${outcome.stars} out of 3 stars`}>
              {outcome.stars === 3 ? '★★★' : outcome.stars === 2 ? '★★☆' : '☆☆☆'}
            </div>
            <span className="result-badge">
              {outcome.kind === 'excellent' ? 'EXCELLENT ORDER QUALITY' : outcome.kind === 'win' ? 'ORDER COMPLETE' : 'ORDER FAILED'}
            </span>
            <h2>{outcome.title}</h2>
            <p className="result-quote">
              “{outcome.kind === 'excellent' ? customer.excellentLine : outcome.kind === 'win' ? customer.goodLine : customer.lossLine}”
              <cite> — {customer.name}</cite>
            </p>
            <p className="result-sub">{outcome.subtitle}</p>

            <div className="result-stats">
              <div><small>Order Quality</small><strong>{outcome.quality}%</strong></div>
              <div><small>Drink</small><strong>{recipe.name}</strong></div>
              <div><small>Payout</small><strong>✦ +{outcome.totalCoins}</strong></div>
            </div>

            {outcome.totalCoins > 0 && (
              <div className="result-breakdown">
                Base +{outcome.baseCoins} · Tip +{outcome.tipCoins}
                {outcome.pantryBonus > 0 && ` · Fresh Pantry +${outcome.pantryBonus}`}
                {outcome.streakBonus > 0 && ` · Streak +${outcome.streakBonus}`}
              </div>
            )}

            <div className="result-actions">
              {outcome.kind === 'loss' && (
                <UiButton variant="secondary" className="result-btn-secondary" onClick={() => resetForOrder(orderIndex)}>
                  ↻ Remake Drink
                </UiButton>
              )}
              <UiButton variant="primary" className="result-btn-primary" onClick={() => resetForOrder(orderIndex + 1)}>
                Welcome Next Guest →
              </UiButton>
            </div>
          </div>
        </div>
      )}
      {missingIngredients.length > 0 && !stockDismissed && (
        <div className="cafe-restock-toast" role="status">
          <span>⚠ Restock soon: {missingIngredients.join(', ')}</span>
          <a href="/grocer">Grocer</a>
          <UiIconButton
            aria-label="Dismiss restock warning"
            label="Dismiss restock warning"
            onClick={() => setStockDismissed(true)}
            className="cafe-restock-dismiss"
          >
            ×
          </UiIconButton>
        </div>
      )}
    </main>
  )
}
