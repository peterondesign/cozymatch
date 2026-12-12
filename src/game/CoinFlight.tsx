import { useEffect, useRef, useState } from 'react'
import { playSfx } from '../sfx'

export interface CoinFlightRequest {
  amount: number
  /** Viewport X (0..1 fraction of window width); defaults to 0.5 (center interaction). */
  originX?: number
  /** Viewport Y (0..1 fraction of window height); defaults to 0.56 (serving counter / handoff). */
  originY?: number
  label?: string
}

interface BurstState {
  id: number
  amount: number
  label?: string
  startX: number
  startY: number
  targetX: number
  targetY: number
  startedAt: number
  coins: {
    delay: number
    duration: number
    spreadX: number
    spreadY: number
    arcX: number
    arcY: number
    spinSpeed: number
    scale: number
    landed: boolean
  }[]
}

const EVENT_NAME = 'cozy-coin-flight'

/** Launch a loud, celebratory shower of spinning gold coins flying straight into the HUD Gold counter. */
export function triggerCoinFlight(req: CoinFlightRequest): void {
  if (typeof window === 'undefined' || req.amount <= 0) return
  window.dispatchEvent(new CustomEvent<CoinFlightRequest>(EVENT_NAME, { detail: req }))
}

function pulseGoldTarget() {
  const el = document.querySelector<HTMLElement>('[data-coin-target="true"]')
  if (!el) return
  el.classList.remove('cozy-coin-target-hit')
  void el.offsetWidth
  el.classList.add('cozy-coin-target-hit')
}

export function CoinFlight() {
  const [bursts, setBursts] = useState<BurstState[]>([])
  const coinNodesRef = useRef<Map<string, HTMLDivElement>>(new Map())
  const nextIdRef = useRef(1)

  useEffect(() => {
    const onFlight = (e: Event) => {
      const detail = (e as CustomEvent<CoinFlightRequest>).detail
      if (!detail || detail.amount <= 0) return
      const w = window.innerWidth
      const h = window.innerHeight
      const startX = (detail.originX ?? 0.5) * w
      const startY = (detail.originY ?? 0.56) * h

      const targetEl = document.querySelector<HTMLElement>('[data-coin-target="true"]')
      const rect = targetEl?.getBoundingClientRect()
      const targetX = rect ? rect.left + rect.width * 0.5 : w - 120
      const targetY = rect ? rect.top + rect.height * 0.5 : 34

      const coinCount = Math.min(20, Math.max(10, Math.round(detail.amount / 4) + 6))
      const coins = Array.from({ length: coinCount }, (_, i) => {
        const angle = (i / coinCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45
        const radius = 56 + Math.random() * 88
        return {
          delay: i * 32,
          duration: 640 + Math.random() * 240,
          spreadX: Math.cos(angle) * radius,
          spreadY: Math.sin(angle) * radius * 0.72 - 36,
          arcX: (Math.random() - 0.5) * 160,
          arcY: -90 - Math.random() * 110,
          spinSpeed: 8 + Math.random() * 8,
          scale: 0.92 + Math.random() * 0.34,
          landed: false,
        }
      })

      playSfx('coinShower')
      const id = nextIdRef.current++
      setBursts(prev => [...prev.slice(-3), {
        id,
        amount: detail.amount,
        label: detail.label,
        startX,
        startY,
        targetX,
        targetY,
        startedAt: performance.now(),
        coins,
      }])
    }

    window.addEventListener(EVENT_NAME, onFlight)
    return () => window.removeEventListener(EVENT_NAME, onFlight)
  }, [])

  useEffect(() => {
    if (!bursts.length) return
    let rafId = 0

    const tick = (now: number) => {
      let anyAlive = false
      const finishedIds = new Set<number>()

      for (const burst of bursts) {
        let burstAlive = false
        const elapsed = now - burst.startedAt
        if (elapsed < 1250) burstAlive = true

        burst.coins.forEach((c, idx) => {
          const el = coinNodesRef.current.get(`${burst.id}-${idx}`)
          if (!el) return
          const tRaw = (elapsed - c.delay) / c.duration
          if (tRaw <= 0) {
            el.style.opacity = '0'
            burstAlive = true
            return
          }
          if (tRaw >= 1) {
            el.style.opacity = '0'
            if (!c.landed) {
              c.landed = true
              pulseGoldTarget()
            }
            return
          }

          burstAlive = true
          // Two-phase energetic flight: punchy burst pop (0..0.28) then fast curved sweep into HUD pill (0.28..1)
          let x: number
          let y: number
          let scale: number
          if (tRaw < 0.28) {
            const p = tRaw / 0.28
            const easeOut = 1 - (1 - p) * (1 - p)
            x = burst.startX + c.spreadX * easeOut
            y = burst.startY + c.spreadY * easeOut
            scale = c.scale * (0.4 + 0.85 * easeOut)
          } else {
            const p = (tRaw - 0.28) / 0.72
            const easeInOut = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
            const p0x = burst.startX + c.spreadX
            const p0y = burst.startY + c.spreadY
            const ctrlX = (p0x + burst.targetX) * 0.5 + c.arcX
            const ctrlY = Math.min(p0y, burst.targetY) + c.arcY
            const inv = 1 - easeInOut
            x = inv * inv * p0x + 2 * inv * easeInOut * ctrlX + easeInOut * easeInOut * burst.targetX
            y = inv * inv * p0y + 2 * inv * easeInOut * ctrlY + easeInOut * easeInOut * burst.targetY
            scale = c.scale * (1.25 - 0.55 * easeInOut)
          }

          const spinX = Math.cos(tRaw * c.spinSpeed * Math.PI)
          const rotZ = (tRaw * 240 + idx * 35) % 360
          el.style.opacity = tRaw > 0.9 ? String((1 - tRaw) * 10) : '1'
          el.style.transform = `translate3d(${x - 16}px, ${y - 16}px, 0) scale(${scale * (0.35 + 0.65 * Math.abs(spinX))}, ${scale}) rotate(${rotZ}deg)`
        })

        if (burstAlive) anyAlive = true
        else finishedIds.add(burst.id)
      }

      if (finishedIds.size > 0) {
        setBursts(prev => prev.filter(b => !finishedIds.has(b.id)))
      } else if (anyAlive) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [bursts])

  if (!bursts.length) return null

  return (
    <div className="cozy-coin-flight-layer" aria-hidden="true">
      {bursts.map(burst => (
        <div key={burst.id}>
          <div
            className="cozy-coin-burst-ring"
            style={{ left: `${burst.startX}px`, top: `${burst.startY}px` }}
          />
          <div
            className="cozy-coin-burst-banner"
            style={{ left: `${burst.startX}px`, top: `${burst.startY}px` }}
          >
            <strong>+{burst.amount} GOLD!</strong>
            {burst.label && <span>{burst.label}</span>}
          </div>
          {burst.coins.map((_, idx) => (
            <div
              key={idx}
              ref={node => {
                const key = `${burst.id}-${idx}`
                if (node) coinNodesRef.current.set(key, node)
                else coinNodesRef.current.delete(key)
              }}
              className="cozy-flying-coin"
            >
              <span>✦</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
