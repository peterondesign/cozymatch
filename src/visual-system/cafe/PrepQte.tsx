import { useEffect, useMemo, useRef, useState } from 'react'
import { ACTION_QTE, type PrepActionKind, type RecipeStep } from '../../cafe/recipes'
import { cafeAudio } from '../../cafe/audio'
import { BEAT_WINDOW, gradeLabel, scoreBeat, scoreChop, scoreDrop, scoreLevel, scoreTiming } from '../../cafe/qte'
import { hapticImpact } from '../../native/iosBridge'
import { nowSeconds, type PrepState } from './stall/prepState'

type Props = {
  step: RecipeStep
  prep: PrepState
  onComplete: (score: number) => void
}

const TAU = Math.PI * 2
const W = 220
const H = 120
const CX = W / 2
const CY = 56

/** Where the release line sits on the pour gauge; the drink reaches the recipe's level exactly there. */
const HOLD_TARGET = 0.72
const HOLD_RATE: Partial<Record<PrepActionKind, number>> = { pour: 0.66, honey: 0.46, steep: 0.55 }
const HOLD_TOLERANCE: Partial<Record<PrepActionKind, number>> = { honey: 0.035 }
const BEATS = 4
const BEAT_LEAD = 0.75
const BEAT_GAP: Partial<Record<PrepActionKind, number>> = { whisk: 0.46, muddle: 0.58, foam: 0.5 }
const PRESENT_CYCLE = 1.15

const COLORS = {
  track: 'rgba(255, 248, 234, 0.9)',
  trackEdge: 'rgba(74, 51, 34, 0.25)',
  good: '#7fb24a',
  perfect: '#f2c14e',
  ink: '#4a3322',
  cream: '#fffaf0',
}

const ACTION_VERB: Record<PrepActionKind, string> = {
  sift: 'Tap',
  pour: 'Hold',
  steep: 'Hold',
  honey: 'Hold',
  ice: 'Tap',
  fruit: 'Chop!',
  muddle: 'Tap ×4',
  whisk: 'Tap ×4',
  foam: 'Tap ×4',
  serve: 'Tap',
}

function arc(r: number, a0: number, a1: number) {
  const x0 = CX + Math.cos(a0) * r
  const y0 = CY + Math.sin(a0) * r
  const x1 = CX + Math.cos(a1) * r
  const y1 = CY + Math.sin(a1) * r
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`
}

const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0)

function playFor(action: PrepActionKind) {
  if (action === 'sift') cafeAudio.play('sift')
  else if (action === 'pour' || action === 'honey' || action === 'steep') cafeAudio.play('pour')
  else if (action === 'whisk' || action === 'foam' || action === 'muddle') cafeAudio.play('whisk')
  else if (action === 'fruit') cafeAudio.play('chop')
  else if (action === 'ice') cafeAudio.play('ice')
  else cafeAudio.play('tap')
}

/**
 * One short, contextual interaction for a preparation step. It writes into `prep` so the 3D
 * drink reacts immediately, and reports the step score when done. Pointer anywhere or Space.
 */
export function PrepQte({ step, prep, onComplete }: Props) {
  const kind = ACTION_QTE[step.action]
  const completeRef = useRef(onComplete)
  completeRef.current = onComplete

  const orb = useRef<SVGCircleElement>(null)
  const ring = useRef<SVGCircleElement>(null)
  const fill = useRef<SVGRectElement>(null)
  const marker = useRef<SVGGElement>(null)
  const knife = useRef<SVGGElement>(null)
  const splash = useRef<SVGGElement>(null)
  const dots = useRef<(SVGCircleElement | null)[]>([])
  const press = useRef<(swipe?: boolean) => void>(() => {})
  const stroke = useRef<{ id: number; x: number; y: number } | null>(null)
  const release = useRef<() => void>(() => {})
  const [flash, setFlash] = useState<{ text: string; key: number } | null>(null)
  const [chopMisses, setChopMisses] = useState(0)

  const target = useMemo(() => -Math.PI / 2 + (Math.random() - 0.5) * 2.4, [step])
  const count = kind === 'drop' || kind === 'chop' ? step.count ?? 3 : BEATS
  const tolerance = HOLD_TOLERANCE[step.action] ?? 0.045

  useEffect(() => {
    const start = nowSeconds()
    let last = start
    let raf = 0
    let finished = false
    let cancelled = false
    const scores: number[] = []
    const timers: number[] = []

    prep.progress = 0
    prep.flow = 0
    prep.aim = 0
    setChopMisses(0)

    const show = (score: number, customLabel?: string) => {
      setFlash({ text: customLabel ?? gradeLabel(score), key: nowSeconds() })
      cafeAudio.play(score >= 95 ? 'excellent' : score >= 50 ? 'good' : 'messy')
    }
    const finish = (delay: number) => {
      if (finished) return
      finished = true
      prep.flow = 0
      timers.push(window.setTimeout(() => {
        if (!cancelled) completeRef.current(Math.round(average(scores)))
      }, delay * 1000))
    }

    // ── Per-mechanic state ──
    let orbAngle = target + Math.PI
    let animStart = -1
    let level = 0
    let holding = false
    let touched = false
    let dropped = 0
    let misses = 0
    let lastChopAt = -10
    let resolved = 0
    const gap = BEAT_GAP[step.action] ?? 0.5
    const rate = HOLD_RATE[step.action] ?? 0.6

    const releaseHold = () => {
      if (!holding) return
      holding = false
      prep.flow = 0
      // A brief accidental tap does not end the pour
      if (level < 0.06) return
      const score = scoreLevel(level, HOLD_TARGET, tolerance)
      scores.push(score)
      show(score)
      finish(0.45)
    }

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    press.current = (swipe = false) => {
      if (finished) return
      const now = nowSeconds()
      const t = now - start
      if (kind === 'tap' && animStart < 0) {
        const diff = Math.atan2(Math.sin(orbAngle - target), Math.cos(orbAngle - target))
        const score = scoreTiming(diff)
        scores.push(score)
        show(score)
        animStart = now
        prep.flow = 1
        playFor(step.action)
      } else if (kind === 'hold') {
        holding = true
        touched = true
        prep.flow = 1
        playFor(step.action)
      } else if (kind === 'drop' && dropped < count) {
        const score = scoreDrop(prep.aim)
        scores.push(score)
        show(score)
        dropped += 1
        prep.beat = now
        if (score < 50) prep.miss = now
        prep.progress = dropped / count
        playFor(step.action)
        if (dropped >= count) finish(0.6)
      } else if (kind === 'chop' && dropped < count) {
        if (now - lastChopAt < 0.24) return
        const score = scoreChop(swipe ? 0 : prep.aim)
        lastChopAt = now
        if (score < 50) {
          misses += 1
          prep.missedCut = true
          setChopMisses(misses)
          scores.push(25)
          prep.miss = now
          cafeAudio.play('chopMiss')
          void hapticImpact('heavy')
          show(25, 'Try a swipe!')
        } else {
          scores.push(score)
          dropped += 1
          prep.beat = now
          timers.push(window.setTimeout(() => {
            prep.progress = dropped / count
            cafeAudio.play('chop')
            void hapticImpact(score >= 95 ? 'medium' : 'light')
            show(score, score >= 95 ? 'Crisp Slice!' : 'Clean Cut')
            if (dropped >= count) finish(0.6)
          }, 95))
        }
      } else if (kind === 'rhythm' && resolved < BEATS) {
        const error = t - (BEAT_LEAD + resolved * gap)
        // Taps far ahead of the next beat are ignored rather than punished
        if (error < -BEAT_WINDOW) return
        const score = scoreBeat(error)
        scores.push(score)
        show(score)
        resolved += 1
        prep.beat = now
        prep.progress = resolved / BEATS
        playFor(step.action)
        if (resolved >= BEATS) finish(0.4)
      } else if (kind === 'present' && animStart < 0) {
        const phase = t % PRESENT_CYCLE
        const error = Math.min(phase, PRESENT_CYCLE - phase)
        const score = t < PRESENT_CYCLE * 0.5 ? 60 : scoreBeat(error * 0.7)
        scores.push(score)
        show(score)
        animStart = now
        cafeAudio.play('bell')
      }
    }
    release.current = () => {
      if (kind === 'hold') releaseHold()
    }

    const tick = () => {
      if (cancelled) return
      const now = nowSeconds()
      const dt = Math.min(0.05, now - last)
      last = now
      const t = now - start

      if (kind === 'tap') {
        if (animStart < 0) {
          orbAngle += dt * 4.4
          if (t > 3.4) press.current()
        } else {
          prep.progress = Math.min(1, (now - animStart) / 0.8)
          if (prep.progress >= 1) {
            prep.flow = 0
            finish(0.15)
          }
        }
        orb.current?.setAttribute('cx', String(CX + Math.cos(orbAngle) * 38))
        orb.current?.setAttribute('cy', String(CY + Math.sin(orbAngle) * 38))
      } else if (kind === 'hold') {
        if (holding && !finished) {
          level = Math.min(1, level + rate * dt)
          prep.progress = level / HOLD_TARGET
          if (level >= 1) releaseHold()
        }
        // Left alone, the step still resolves: a pour that was started is scored where it stopped
        if (!finished && !holding && t > (touched ? 6 : 4.5)) {
          const score = level >= 0.06 ? scoreLevel(level, HOLD_TARGET, tolerance) : 30
          scores.push(score)
          show(score)
          if (level < 0.06) prep.progress = 1
          finish(0.4)
        }
        fill.current?.setAttribute('y', String(108 - level * 96))
        fill.current?.setAttribute('height', String(level * 96))
      } else if (kind === 'drop') {
        prep.aim = Math.sin(t * 3.3)
        marker.current?.setAttribute('transform', `translate(${CX + prep.aim * 84} 0)`)
        dots.current.forEach((dot, i) => dot?.setAttribute('fill', i < dropped ? COLORS.good : COLORS.track))
        if (!finished && t > 1.4 + count * 1.1) {
          while (dropped < count) {
            scores.push(35)
            dropped += 1
          }
          prep.progress = 1
          finish(0.4)
        }
      } else if (kind === 'chop') {
        const tempo = step.fruit === 'banana' ? 3.8 : step.fruit === 'mango' ? 2.6 : 3.1
        prep.aim = reduced || now - lastChopAt < 0.18 ? 0 : Math.sin(t * tempo) * (misses ? 0.58 : 0.85)
        const chopAnim = Math.max(0, 1 - (now - lastChopAt) / 0.18)
        const chopDropY = Math.sin(chopAnim * Math.PI) * 28
        const knifeX = CX + prep.aim * 64
        knife.current?.setAttribute('transform', `translate(${knifeX} ${chopDropY}) rotate(${-8 + chopAnim * 16})`)
        if (splash.current) {
          const splashAlpha = chopAnim > 0.15 ? chopAnim : 0
          splash.current.setAttribute('opacity', String(splashAlpha))
          splash.current.setAttribute('transform', `translate(${knifeX} 74) scale(${0.6 + (1 - chopAnim) * 0.8})`)
        }
        dots.current.forEach((dot, i) => dot?.setAttribute('fill', i < dropped ? COLORS.good : COLORS.track))
      } else if (kind === 'rhythm') {
        while (!finished && resolved < BEATS && t > BEAT_LEAD + resolved * gap + BEAT_WINDOW) {
          // A missed beat still strokes the whisk, just sloppily
          scores.push(30)
          show(30)
          resolved += 1
          prep.beat = now
          prep.miss = now
          prep.progress = resolved / BEATS
          if (resolved >= BEATS) finish(0.4)
        }
        const until = BEAT_LEAD + resolved * gap - t
        const r = 16 + Math.max(0, Math.min(1, until / gap)) * 34
        ring.current?.setAttribute('r', String(r))
        dots.current.forEach((dot, i) => dot?.setAttribute('fill', i < resolved ? COLORS.good : COLORS.track))
      } else if (kind === 'present') {
        if (animStart < 0) {
          const phase = (t % PRESENT_CYCLE) / PRESENT_CYCLE
          ring.current?.setAttribute('r', String(16 + (1 - phase) * 34))
          if (t > PRESENT_CYCLE * 3.3) press.current()
        } else {
          prep.progress = Math.min(1, (now - animStart) / 0.8)
          if (prep.progress >= 1) finish(0.1)
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' && event.code !== 'Enter') return
      event.preventDefault()
      if (!event.repeat) press.current()
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.code === 'Enter') release.current()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('pointerup', release.current)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      timers.forEach(id => window.clearTimeout(id))
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('pointerup', release.current)
      prep.flow = 0
    }
  }, [step, prep, kind, target, count, tolerance])

  return (
    <div
      className="vs-prep-qte"
      onPointerDown={event => {
        if (event.button !== 0 || !event.isPrimary) return
        if (kind !== 'chop') return press.current()
        event.currentTarget.setPointerCapture(event.pointerId)
        stroke.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
      }}
      onPointerCancel={() => { stroke.current = null }}
      onPointerUp={event => {
        const start = stroke.current
        if (!start || start.id !== event.pointerId) return
        stroke.current = null
        const rect = event.currentTarget.getBoundingClientRect()
        const length = Math.hypot(event.clientX - start.x, event.clientY - start.y)
        const mx = (start.x + event.clientX) / 2 - rect.left
        const my = (start.y + event.clientY) / 2 - rect.top
        if (length < 16) press.current()
        else if (Math.abs(mx / rect.width - 0.46) < 0.24 && Math.abs(my / rect.height - 0.5) < 0.24) press.current(true)
        else setFlash({ text: 'Swipe across the fruit', key: performance.now() })
      }}
      role="application"
      aria-label={`${step.label}. ${step.hint}`}
    >
      <div className="vs-prep-qte-widget">
        <p className="vs-prep-qte-instruction">
          <kbd>{ACTION_VERB[step.action]}</kbd>
          <span>{step.hint}</span>
        </p>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden>
          {kind === 'tap' && (
            <>
              <circle cx={CX} cy={CY} r={38} fill="none" stroke={COLORS.track} strokeWidth={13} />
              <path d={arc(38, target - 0.45, target + 0.45)} fill="none" stroke={COLORS.good} strokeWidth={13} />
              <path d={arc(38, target - 0.14, target + 0.14)} fill="none" stroke={COLORS.perfect} strokeWidth={13} />
              <circle ref={orb} cx={CX} cy={CY} r={9} fill={COLORS.cream} stroke={COLORS.ink} strokeWidth={3} />
            </>
          )}
          {kind === 'hold' && (
            <>
              <rect x={CX - 15} y={12} width={30} height={96} rx={15} fill={COLORS.track} stroke={COLORS.trackEdge} strokeWidth={2} />
              <rect ref={fill} x={CX - 15} y={108} width={30} height={0} rx={8} fill={step.color ?? '#9cc8e0'} opacity={0.92} />
              <rect
                x={CX - 22}
                y={108 - (HOLD_TARGET + tolerance) * 96}
                width={44}
                height={tolerance * 2 * 96}
                rx={3}
                fill="none"
                stroke={COLORS.perfect}
                strokeWidth={3}
              />
              <text x={CX + 30} y={112 - HOLD_TARGET * 96} className="vs-prep-qte-label">stop</text>
            </>
          )}
          {kind === 'drop' && (
            <>
              <line x1={CX - 92} y1={86} x2={CX + 92} y2={86} stroke={COLORS.track} strokeWidth={10} strokeLinecap="round" />
              <rect x={CX - 0.14 * 84} y={78} width={0.28 * 84} height={16} rx={8} fill={COLORS.perfect} />
              <rect x={CX - 0.32 * 84} y={81} width={0.64 * 84} height={10} rx={5} fill={COLORS.good} opacity={0.55} />
              <g ref={marker}>
                <rect x={-9} y={40} width={18} height={18} rx={5} fill={step.action === 'ice' ? '#e4f4ff' : step.color ?? '#e04a5c'} stroke={COLORS.ink} strokeWidth={2.5} />
                <path d="M -6 20 L -4 40 M 6 20 L 4 40" stroke={COLORS.ink} strokeWidth={3} strokeLinecap="round" />
                <path d="M 0 64 L -6 72 L 6 72 Z" fill={COLORS.ink} />
              </g>
              {Array.from({ length: count }, (_, i) => (
                <circle key={i} ref={el => { dots.current[i] = el }} cx={CX - (count - 1) * 9 + i * 18} cy={110} r={5} fill={COLORS.track} />
              ))}
            </>
          )}
          {kind === 'chop' && (
            <>
              {/* Clean minimal timing bar (hands, knife & chopping board animate in the 3D scene) */}
              <line x1={CX - 90} y1={58} x2={CX + 90} y2={58} stroke={COLORS.track} strokeWidth={12} strokeLinecap="round" />
              <rect x={CX - 0.34 * 64} y={52} width={0.68 * 64} height={12} rx={6} fill={COLORS.good} opacity={0.6} />
              <rect x={CX - 0.16 * 64} y={50} width={0.32 * 64} height={16} rx={6} fill={COLORS.perfect} />
              <g ref={knife} transform={`translate(${CX} 0)`}>
                <circle cx={0} cy={58} r={9} fill={COLORS.cream} stroke={COLORS.ink} strokeWidth={3} />
                <line x1={0} y1={42} x2={0} y2={74} stroke={COLORS.ink} strokeWidth={2.5} strokeLinecap="round" />
              </g>
              <g ref={splash} opacity={0}>
                <circle cx={-10} cy={-10} r={3} fill={step.color ?? '#e04a5c'} />
                <circle cx={10} cy={-12} r={2.5} fill={step.color ?? '#e04a5c'} />
              </g>
              {Array.from({ length: count }, (_, i) => (
                <circle key={i} ref={el => { dots.current[i] = el }} cx={CX - (count - 1) * 9 + i * 18} cy={96} r={5} fill={COLORS.track} />
              ))}
              <text x={18} y={99} className="vs-prep-qte-label" style={{ fontSize: 11, fill: chopMisses > 0 ? '#c43e33' : '#6b4d35' }}>
                {chopMisses ? 'Swipe!' : 'Slice'}
              </text>
            </>
          )}
          {(kind === 'rhythm' || kind === 'present') && (
            <>
              <circle cx={CX} cy={CY} r={16} fill={kind === 'present' ? COLORS.perfect : COLORS.good} stroke={COLORS.cream} strokeWidth={4} />
              <circle ref={ring} cx={CX} cy={CY} r={50} fill="none" stroke={COLORS.cream} strokeWidth={5} />
              {kind === 'rhythm' && Array.from({ length: BEATS }, (_, i) => (
                <circle key={i} ref={el => { dots.current[i] = el }} cx={CX - 27 + i * 18} cy={110} r={5} fill={COLORS.track} />
              ))}
            </>
          )}
        </svg>
        {flash && (
          <span key={flash.key} className={`vs-prep-qte-flash is-${flash.text === 'Perfect!' ? 'perfect' : flash.text === 'Miss' ? 'miss' : 'good'}`}>
            {flash.text}
          </span>
        )}
      </div>
    </div>
  )
}
