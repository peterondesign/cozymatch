import { useEffect, useRef } from 'react'
import { MINIGAME_META, type RecipeStep } from './recipes'
import { cafeAudio } from './audio'

type MinigameProps = {
  step: RecipeStep
  stepNumber: number
  totalSteps: number
  onProgress: (progress: number, extra?: { cursorX?: number; cursorY?: number; bowlAngle?: number; pulse?: boolean }) => void
  onComplete: (score: number) => void
}

const TAU = Math.PI * 2
const W = 380
const H = 164

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}

function playStepSound(visual: RecipeStep['visual']) {
  if (visual === 'sift') cafeAudio.play('sift')
  else if (visual === 'hotWater' || visual === 'addMilk' || visual === 'pourMatcha') cafeAudio.play('pour')
  else if (visual === 'whisk' || visual === 'foam') cafeAudio.play('whisk')
  else if (visual === 'addIce') cafeAudio.play('ice')
  else cafeAudio.play('tap')
}

export function MinigameOverlay({ step, stepNumber, totalSteps, onProgress, onComplete }: MinigameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const meta = MINIGAME_META[step.minigame]

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = W * dpr
    canvas.height = H * dpr

    let done = false
    let raf = 0
    const start = performance.now()

    const finish = (rawScore: number) => {
      if (done) return
      done = true
      cancelAnimationFrame(raf)
      onComplete(clamp(Math.round(rawScore), 0, 100))
    }

    const kind = step.minigame

    // Shared mutable state per minigame
    let value = 0
    let holding = false
    let inGreenTime = 0
    let totalTime = 0
    let lastNow = start
    let lastTapAt = 0
    const timingTarget = Math.random() * TAU
    let orbAngle = timingTarget + Math.PI * 0.9
    let pointerX = W * 0.25
    let pointerY = H * 0.55
    const keys = new Set<string>()
    let followSamples = 0
    let followHits = 0

    // Dodge tap state
    let dodgeRound = 0
    const DODGE_ROUNDS = 4
    let dodgeRoundStart = start
    let dodgeSide: 'left' | 'right' = Math.random() < 0.5 ? 'left' : 'right'
    let dodgeAnswered = false
    let dodgeHits = 0
    let dodgeFlash: { side: 'left' | 'right'; good: boolean; at: number } | null = null

    // Spin align state
    const spinTarget = (Math.random() * 0.65 + 0.18) * Math.PI // 32°..150°
    let spinAngle = (spinTarget + Math.PI * 0.55) % Math.PI
    let draggingDial = false

    // Follow pulse state
    let pulsePhase = 0

    const triggerPulse = () => {
      playStepSound(step.visual)
      onProgress(clamp(value, 0, 1), { pulse: true })
    }

    const handleTapAction = (clientX?: number, clientY?: number) => {
      if (done) return
      const now = performance.now()

      if (kind === 'tapRush') {
        value = clamp(value + 0.13, 0, 1)
        lastTapAt = now
        triggerPulse()
      } else if (kind === 'timingTap') {
        // Randomized target green arc per step
        const diff = Math.abs(Math.atan2(Math.sin(orbAngle - timingTarget), Math.cos(orbAngle - timingTarget)))
        triggerPulse()
        if (diff <= 0.14) finish(100)
        else if (diff <= 0.42) finish(82 + (1 - diff / 0.42) * 16)
        else if (diff <= 0.78) finish(52 + (1 - (diff - 0.42) / 0.36) * 24)
        else finish(22)
      } else if (kind === 'tapFill') {
        value = clamp(value + 0.135, 0, 1.05)
        lastTapAt = now
        triggerPulse()
        if (value >= 1.0) {
          finish(24) // Overflow!
        }
      } else if (kind === 'dodgeTap') {
        if (dodgeAnswered) return
        let chosen: 'left' | 'right' = dodgeSide
        if (clientX !== undefined) {
          const rect = canvas.getBoundingClientRect()
          const relX = (clientX - rect.left) / rect.width
          chosen = relX < 0.5 ? 'left' : 'right'
        }
        dodgeAnswered = true
        const good = chosen === dodgeSide
        if (good) {
          dodgeHits += 1
          cafeAudio.play('ice')
          onProgress(dodgeHits / DODGE_ROUNDS, { pulse: true })
        } else {
          cafeAudio.play('messy')
        }
        dodgeFlash = { side: chosen, good, at: now }
      } else if (kind === 'spinAlign') {
        if (clientX !== undefined && clientY !== undefined) {
          const rect = canvas.getBoundingClientRect()
          const rx = ((clientX - rect.left) / rect.width) * W - W / 2
          const ry = ((clientY - rect.top) / rect.height) * H - (H * 0.54)
          if (Math.hypot(rx, ry) < 28) {
            // Center tap locks in!
            const gap = Math.min(Math.abs(spinAngle - spinTarget), Math.PI - Math.abs(spinAngle - spinTarget))
            triggerPulse()
            finish(gap < 0.22 ? 98 : gap < 0.45 ? 76 : Math.max(20, 95 - gap * 70))
            return
          }
        }
      } else if (kind === 'followPulse') {
        // pulsePhase 0..1 where 0.82 is exact bullseye overlap
        const dist = Math.abs(pulsePhase - 0.82)
        triggerPulse()
        if (dist <= 0.06) finish(100)
        else if (dist <= 0.15) finish(82 + (1 - dist / 0.15) * 16)
        else if (dist <= 0.28) finish(54 + (1 - (dist - 0.15) / 0.13) * 24)
        else finish(26)
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const x = ((e.clientX - rect.left) / rect.width) * W
      const y = ((e.clientY - rect.top) / rect.height) * H
      if (kind === 'holdRelease') {
        holding = true
        triggerPulse()
      } else if (kind === 'followBall') {
        pointerX = x
        pointerY = y
      } else if (kind === 'spinAlign') {
        const dx = x - W / 2
        const dy = y - H * 0.54
        if (Math.hypot(dx, dy) < 26) {
          handleTapAction(e.clientX, e.clientY)
        } else {
          draggingDial = true
          canvas.setPointerCapture(e.pointerId)
          spinAngle = (Math.atan2(dy, dx) + TAU) % Math.PI
          onProgress(0.5, { bowlAngle: spinAngle })
        }
      } else {
        handleTapAction(e.clientX, e.clientY)
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const x = ((e.clientX - rect.left) / rect.width) * W
      const y = ((e.clientY - rect.top) / rect.height) * H
      if (kind === 'followBall') {
        pointerX = clamp(x, 24, W - 24)
        pointerY = clamp(y, 24, H - 24)
      } else if (kind === 'spinAlign' && draggingDial) {
        const dx = x - W / 2
        const dy = y - H * 0.54
        spinAngle = (Math.atan2(dy, dx) + TAU) % Math.PI
        onProgress(0.6, { bowlAngle: spinAngle })
      }
    }

    const onPointerUp = () => {
      draggingDial = false
      if (kind === 'holdRelease' && holding) {
        holding = false
        // Green zone is 0.56..0.78, bullseye 0.67
        const dist = Math.abs(value - 0.67)
        if (dist <= 0.05) finish(100)
        else if (dist <= 0.13) finish(82 + (1 - dist / 0.13) * 16)
        else if (dist <= 0.25) finish(52 + (1 - (dist - 0.13) / 0.12) * 26)
        else finish(22)
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (done) return
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        if (kind === 'holdRelease') {
          if (!holding) { holding = true; triggerPulse() }
        } else if (kind === 'spinAlign') {
          const gap = Math.min(Math.abs(spinAngle - spinTarget), Math.PI - Math.abs(spinAngle - spinTarget))
          triggerPulse()
          finish(gap < 0.22 ? 98 : gap < 0.45 ? 76 : Math.max(20, 95 - gap * 70))
        } else if (!e.repeat) {
          handleTapAction()
        }
      } else if (kind === 'dodgeTap' && !dodgeAnswered && (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD')) {
        e.preventDefault()
        const chosen = (e.code === 'ArrowLeft' || e.code === 'KeyA') ? 'left' : 'right'
        dodgeAnswered = true
        const good = chosen === dodgeSide
        if (good) {
          dodgeHits += 1
          cafeAudio.play('ice')
          onProgress(dodgeHits / DODGE_ROUNDS, { pulse: true })
        } else {
          cafeAudio.play('messy')
        }
        dodgeFlash = { side: chosen, good, at: performance.now() }
      } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(e.code)) {
        e.preventDefault()
        keys.add(e.code)
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code)
      if ((e.code === 'Space' || e.code === 'Enter') && kind === 'holdRelease' && holding) {
        onPointerUp()
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)

    const tick = (now: number) => {
      if (done) return
      const dt = Math.min(0.05, (now - lastNow) * 0.001)
      lastNow = now
      const elapsed = (now - start) * 0.001

      ctx.save()
      ctx.scale(dpr, dpr)
      ctx.clearRect(0, 0, W, H)

      if (kind === 'tapRush') {
        value = clamp(value - dt * 0.34, 0, 1)
        const duration = 3.1
        totalTime += dt
        if (value >= 0.38 && value <= 0.72) inGreenTime += dt
        else if (value >= 0.24 && value <= 0.85) inGreenTime += dt * 0.55
        onProgress(clamp(elapsed / duration, 0, 1))

        // Draw tap hand hint
        drawHandHint(ctx, W / 2, 42, now - lastTapAt < 140)

        // Horizontal multi-zone bar
        const bx = 28; const by = 92; const bw = W - 56; const bh = 30
        ctx.save()
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 15); ctx.clip()
        const zones: [number, number, string][] = [
          [0, 0.24, '#d9534f'], [0.24, 0.38, '#f0b840'], [0.38, 0.72, '#6ec24b'], [0.72, 0.85, '#f0b840'], [0.85, 1, '#d9534f'],
        ]
        for (const [z0, z1, col] of zones) {
          ctx.fillStyle = col
          ctx.fillRect(bx + z0 * bw, by, (z1 - z0) * bw + 1, bh)
        }
        ctx.restore()
        ctx.strokeStyle = '#fff5dc'; ctx.lineWidth = 3
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 15); ctx.stroke()

        // Marker
        const mx = bx + value * bw
        ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = '#3b2c1e'; ctx.lineWidth = 3
        ctx.beginPath(); ctx.roundRect(mx - 7, by - 6, 14, bh + 12, 7); ctx.fill(); ctx.stroke()

        // Timer bar
        drawTimerBar(ctx, 1 - elapsed / duration)
        if (elapsed >= duration) {
          const ratio = inGreenTime / Math.max(0.01, totalTime)
          finish(25 + ratio * 75)
          ctx.restore()
          return
        }
      } else if (kind === 'timingTap') {
        orbAngle += dt * 3.1
        onProgress(clamp(elapsed / 5.5, 0, 1))
        const cx = W / 2; const cy = 84; const r = 52
        // Base ring (red)
        ctx.lineWidth = 18; ctx.lineCap = 'butt'
        ctx.strokeStyle = '#d9534f'
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke()
        // Yellow flank arcs
        ctx.strokeStyle = '#f0b840'
        ctx.beginPath(); ctx.arc(cx, cy, r, timingTarget - 0.78, timingTarget + 0.78); ctx.stroke()
        // Green sweet spot (randomized per step)
        ctx.strokeStyle = '#6ec24b'
        ctx.beginPath(); ctx.arc(cx, cy, r, timingTarget - 0.42, timingTarget + 0.42); ctx.stroke()
        // Gold bullseye notch
        ctx.strokeStyle = '#fff59e'
        ctx.beginPath(); ctx.arc(cx, cy, r, timingTarget - 0.1, timingTarget + 0.1); ctx.stroke()
        // Orbiting glowing orb
        const ox = cx + Math.cos(orbAngle) * r
        const oy = cy + Math.sin(orbAngle) * r
        ctx.fillStyle = '#fffef2'; ctx.strokeStyle = '#3a2d1e'; ctx.lineWidth = 3
        ctx.beginPath(); ctx.arc(ox, oy, 11, 0, TAU); ctx.fill(); ctx.stroke()
        drawHandHint(ctx, cx, cy, false)
        drawTimerBar(ctx, 1 - elapsed / 6.5)
        if (elapsed >= 6.5) { finish(20); ctx.restore(); return }
      } else if (kind === 'holdRelease') {
        if (holding) {
          value = clamp(value + dt * 0.58, 0, 1)
          onProgress(value, { pulse: true })
          if (value >= 1) { finish(20); ctx.restore(); return }
        }
        const cx = W / 2; const cy = 128; const r = 74
        ctx.lineWidth = 20; ctx.lineCap = 'round'
        // Arch from PI to 2*PI
        ctx.strokeStyle = '#d9534f'
        ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, TAU); ctx.stroke()
        ctx.strokeStyle = '#f0b840'
        ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI + Math.PI * 0.35, Math.PI + Math.PI * 0.88); ctx.stroke()
        ctx.strokeStyle = '#6ec24b'
        ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI + Math.PI * 0.56, Math.PI + Math.PI * 0.78); ctx.stroke()
        // Indicator orb
        const a = Math.PI + value * Math.PI
        ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = '#3b2b1d'; ctx.lineWidth = 3
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 11, 0, TAU); ctx.fill(); ctx.stroke()
        drawHandHint(ctx, cx, cy - 20, holding)
        if (elapsed >= 7.5) { finish(25); ctx.restore(); return }
      } else if (kind === 'tapFill') {
        value = clamp(value - dt * 0.08, 0, 1.05)
        onProgress(clamp(value / 0.8, 0, 1))
        const bx = 28; const by = 68; const bw = W - 56; const bh = 38
        ctx.fillStyle = '#3c3e35'
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 19); ctx.fill()
        // Fill gradient
        ctx.save()
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 19); ctx.clip()
        const fg = ctx.createLinearGradient(bx, 0, bx + bw, 0)
        fg.addColorStop(0, '#d9534f'); fg.addColorStop(0.35, '#f0b840'); fg.addColorStop(0.75, '#6ec24b'); fg.addColorStop(1, '#d9534f')
        ctx.fillStyle = fg
        ctx.fillRect(bx, by, clamp(value, 0, 1) * bw, bh)
        // Chevrons
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3
        for (let cx = bx + 26; cx < bx + clamp(value, 0, 1) * bw - 10; cx += 24) {
          ctx.beginPath(); ctx.moveTo(cx - 6, by + 10); ctx.lineTo(cx + 4, by + bh / 2); ctx.lineTo(cx - 6, by + bh - 10); ctx.stroke()
        }
        ctx.restore()
        ctx.strokeStyle = '#fff5dc'; ctx.lineWidth = 3
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 19); ctx.stroke()
        // Gold target line at 0.78
        const tx = bx + 0.78 * bw
        ctx.strokeStyle = '#ffe270'; ctx.lineWidth = 4
        ctx.beginPath(); ctx.moveTo(tx, by - 10); ctx.lineTo(tx, by + bh + 10); ctx.stroke()

        const settle = lastTapAt > 0 && now - lastTapAt > 820 && value >= 0.55
        drawTimerBar(ctx, 1 - elapsed / 4.4)
        if (settle || elapsed >= 4.4) {
          const dist = Math.abs(value - 0.78)
          if (dist <= 0.06) finish(100)
          else if (dist <= 0.14) finish(82 + (1 - dist / 0.14) * 16)
          else if (dist <= 0.28) finish(52 + (1 - (dist - 0.14) / 0.14) * 26)
          else finish(24)
          ctx.restore()
          return
        }
      } else if (kind === 'followBall') {
        const duration = 3.6
        const p = clamp(elapsed / duration, 0, 1)
        // Keyboard support for whisk reticle
        const speed = 240 * dt
        if (keys.has('ArrowLeft') || keys.has('KeyA')) pointerX -= speed
        if (keys.has('ArrowRight') || keys.has('KeyD')) pointerX += speed
        if (keys.has('ArrowUp') || keys.has('KeyW')) pointerY -= speed
        if (keys.has('ArrowDown') || keys.has('KeyS')) pointerY += speed
        pointerX = clamp(pointerX, 34, W - 34)
        pointerY = clamp(pointerY, 26, H - 30)

        // S-curve track
        const curveY = (u: number) => 82 + Math.sin(u * Math.PI * 2.2 - 0.4) * 34
        ctx.lineWidth = 22; ctx.lineCap = 'round'
        ctx.strokeStyle = '#474c3e'
        ctx.beginPath()
        for (let i = 0; i <= 40; i++) {
          const u = i / 40
          const x = 40 + u * (W - 80)
          const y = curveY(u)
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()

        // Target orb
        const bx = 40 + p * (W - 80)
        const by = curveY(p)
        const dist = Math.hypot(pointerX - bx, pointerY - by)
        followSamples += 1
        if (dist <= 44) followHits += 1
        else if (dist <= 68) followHits += 0.55

        onProgress(p, { cursorX: (pointerX / W) * 2 - 1, cursorY: (pointerY / H) * 2 - 1 })

        // Glowing target orb
        ctx.fillStyle = dist <= 44 ? '#9dff6b' : '#f2c249'
        ctx.beginPath(); ctx.arc(bx, by, 15, 0, TAU); ctx.fill()
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3
        ctx.stroke()

        // Player reticle
        ctx.strokeStyle = dist <= 44 ? '#e8ffb0' : '#ffd0a6'
        ctx.lineWidth = 3.5
        ctx.beginPath(); ctx.arc(pointerX, pointerY, 20, 0, TAU); ctx.stroke()
        ctx.fillStyle = 'rgba(255,255,255,0.28)'
        ctx.fill()

        drawTimerBar(ctx, 1 - p)
        if (elapsed >= duration) {
          finish(20 + (followHits / Math.max(1, followSamples)) * 80)
          ctx.restore()
          return
        }
      } else if (kind === 'dodgeTap') {
        const roundElapsed = (now - dodgeRoundStart) * 0.001
        const roundDur = 0.95
        if (roundElapsed >= roundDur) {
          dodgeRound += 1
          if (dodgeRound >= DODGE_ROUNDS) {
            finish(Math.round((dodgeHits / DODGE_ROUNDS) * 100))
            ctx.restore()
            return
          }
          dodgeRoundStart = now
          dodgeSide = Math.random() < 0.5 ? 'left' : 'right'
          dodgeAnswered = false
        }

        // Draw 4 slots: [Left Cue] [X] [X] [Right Cue]
        const slots = [76, 154, 226, 304]
        const cy = 78
        for (let i = 0; i < 4; i++) {
          const sx = slots[i]
          const isLeft = i === 0
          const isRight = i === 3
          const isCue = (isLeft && dodgeSide === 'left') || (isRight && dodgeSide === 'right')
          if (isCue && !dodgeAnswered) {
            ctx.fillStyle = '#6ec24b'
            ctx.strokeStyle = '#e7ffba'
            ctx.lineWidth = 4
            ctx.beginPath(); ctx.arc(sx, cy, 28, 0, TAU); ctx.fill(); ctx.stroke()
            ctx.fillStyle = '#fffdf4'; ctx.font = '800 24px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
            ctx.fillText(isLeft ? '◀' : '▶', sx, cy + 1)
          } else {
            ctx.fillStyle = 'rgba(217, 83, 79, 0.25)'
            ctx.strokeStyle = '#e05b57'
            ctx.lineWidth = 3
            ctx.beginPath(); ctx.arc(sx, cy, 24, 0, TAU); ctx.fill(); ctx.stroke()
            ctx.strokeStyle = '#ff6d68'; ctx.lineWidth = 4; ctx.lineCap = 'round'
            ctx.beginPath()
            ctx.moveTo(sx - 9, cy - 9); ctx.lineTo(sx + 9, cy + 9)
            ctx.moveTo(sx + 9, cy - 9); ctx.lineTo(sx - 9, cy + 9)
            ctx.stroke()
          }
        }
        if (dodgeFlash && now - dodgeFlash.at < 300) {
          const fx = dodgeFlash.side === 'left' ? 76 : 304
          ctx.strokeStyle = dodgeFlash.good ? '#d7ff8f' : '#ff6b6b'
          ctx.lineWidth = 5
          ctx.beginPath(); ctx.arc(fx, cy, 34, 0, TAU); ctx.stroke()
        }
        // Round progress dots
        for (let i = 0; i < DODGE_ROUNDS; i++) {
          ctx.fillStyle = i < dodgeHits ? '#8ee05e' : i < dodgeRound ? '#d9534f' : '#65695c'
          ctx.beginPath(); ctx.arc(W / 2 - 36 + i * 24, 134, 6, 0, TAU); ctx.fill()
        }
        drawTimerBar(ctx, 1 - (dodgeRound + roundElapsed / roundDur) / DODGE_ROUNDS)
      } else if (kind === 'spinAlign') {
        if (keys.has('ArrowLeft') || keys.has('KeyA')) {
          spinAngle = (spinAngle - dt * 2.1 + Math.PI) % Math.PI
          onProgress(0.6, { bowlAngle: spinAngle })
        }
        if (keys.has('ArrowRight') || keys.has('KeyD')) {
          spinAngle = (spinAngle + dt * 2.1) % Math.PI
          onProgress(0.6, { bowlAngle: spinAngle })
        }
        const cx = W / 2; const cy = H * 0.54; const r = 52
        // Outer ring
        ctx.lineWidth = 16; ctx.strokeStyle = '#d9534f'
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke()
        // Twin green target arcs (opposite sides)
        ctx.strokeStyle = '#6ec24b'
        ctx.beginPath(); ctx.arc(cx, cy, r, spinTarget - 0.28, spinTarget + 0.28); ctx.stroke()
        ctx.beginPath(); ctx.arc(cx, cy, r, spinTarget + Math.PI - 0.28, spinTarget + Math.PI + 0.28); ctx.stroke()

        // Rotatable pointer bar
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(spinAngle)
        ctx.strokeStyle = '#fff6dc'; ctx.lineWidth = 6; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(-r + 4, 0); ctx.lineTo(r - 4, 0); ctx.stroke()
        ctx.fillStyle = '#ffe57f'
        ctx.beginPath(); ctx.arc(r, 0, 9, 0, TAU); ctx.arc(-r, 0, 9, 0, TAU); ctx.fill()
        ctx.restore()

        // Center lock button
        ctx.fillStyle = '#536932'; ctx.strokeStyle = '#fff5dc'; ctx.lineWidth = 2.5
        ctx.beginPath(); ctx.arc(cx, cy, 22, 0, TAU); ctx.fill(); ctx.stroke()
        ctx.fillStyle = '#fff8e6'; ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText('LOCK', cx, cy + 1)

        drawTimerBar(ctx, 1 - elapsed / 4.8)
        if (elapsed >= 4.8) {
          const gap = Math.min(Math.abs(spinAngle - spinTarget), Math.PI - Math.abs(spinAngle - spinTarget))
          finish(gap < 0.24 ? 98 : gap < 0.45 ? 76 : Math.max(24, 95 - gap * 70))
          ctx.restore()
          return
        }
      } else if (kind === 'followPulse') {
        pulsePhase = (elapsed * 0.72) % 1
        onProgress(clamp(elapsed / 4.5, 0, 1))
        const cx = W / 2; const cy = 80
        // Concentric target rings
        ctx.strokeStyle = '#d9534f'; ctx.lineWidth = 8
        ctx.beginPath(); ctx.arc(cx, cy, 56, 0, TAU); ctx.stroke()
        ctx.strokeStyle = '#f0b840'; ctx.lineWidth = 8
        ctx.beginPath(); ctx.arc(cx, cy, 38, 0, TAU); ctx.stroke()
        ctx.fillStyle = '#6ec24b'; ctx.strokeStyle = '#e7ffba'; ctx.lineWidth = 4
        ctx.beginPath(); ctx.arc(cx, cy, 20, 0, TAU); ctx.fill(); ctx.stroke()
        // Contracting pulse ring (starts at r=64, hits r=20 at phase=0.82)
        const pr = Math.max(8, 64 - (pulsePhase / 0.82) * 44)
        ctx.strokeStyle = '#fffdf0'; ctx.lineWidth = 4.5
        ctx.beginPath(); ctx.arc(cx, cy, pr, 0, TAU); ctx.stroke()

        drawTimerBar(ctx, 1 - elapsed / 5.5)
        if (elapsed >= 5.5) { finish(28); ctx.restore(); return }
      }

      ctx.restore()
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => {
      done = true
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
    }
  }, [step, onProgress, onComplete])

  return (
    <div className="minigame-wrap" role="dialog" aria-label={`${step.label}: ${meta.title}`}>
      <div className="minigame-step-pill">
        <span>{stepNumber}/{totalSteps}</span>
        <strong>{step.label.toUpperCase()}</strong>
      </div>
      <div className="minigame-board">
        <div className="minigame-title">{meta.title}</div>
        <canvas ref={canvasRef} className="minigame-canvas" />
        <div className="minigame-hint">{meta.controls}</div>
      </div>
    </div>
  )
}

function drawHandHint(ctx: CanvasRenderingContext2D, x: number, y: number, active: boolean) {
  ctx.save()
  ctx.translate(x, y + (active ? 4 : 0))
  ctx.fillStyle = active ? '#ffe88a' : '#fff8e6'
  ctx.font = '700 22px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('👆', 0, 0)
  ctx.restore()
}

function drawTimerBar(ctx: CanvasRenderingContext2D, remaining: number) {
  const r = clamp(remaining, 0, 1)
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.beginPath(); ctx.roundRect(28, H - 14, W - 56, 6, 3); ctx.fill()
  ctx.fillStyle = r > 0.3 ? '#9cd95d' : '#ff7b6b'
  ctx.beginPath(); ctx.roundRect(28, H - 14, (W - 56) * r, 6, 3); ctx.fill()
}
