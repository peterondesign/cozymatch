/**
 * Procedural Web Audio API SFX engine for Cozy Matcha.
 * Zero external audio files required; unlocks lazily on first user gesture.
 */

export type SfxName =
  | 'addToCart'
  | 'removeFromCart'
  | 'checkout'
  | 'hoverItem'
  | 'wave'
  | 'sitBench'
  | 'standUp'
  | 'footstep'
  | 'portalEnter'
  | 'uiClick'

let ctx: AudioContext | null = null
let lastFootstep = 0

function getCtx(): AudioContext | null {
  try {
    if (!ctx) ctx = new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(
  c: AudioContext,
  freq: number,
  endFreq: number,
  startOffset: number,
  dur: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
) {
  const t0 = c.currentTime + startOffset
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g).connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

export function playSfx(name: SfxName) {
  const c = getCtx()
  if (!c) return

  switch (name) {
    case 'addToCart':
      // Bright wooden pop + warm chime
      tone(c, 520, 780, 0, 0.09, 0.09, 'sine')
      tone(c, 1040, 1180, 0.04, 0.14, 0.06, 'triangle')
      break
    case 'removeFromCart':
      // Soft downward wooden pluck
      tone(c, 480, 260, 0, 0.11, 0.07, 'sine')
      break
    case 'checkout':
      // Cozy coin cascade arpeggio
      ;[659, 880, 1046, 1318].forEach((f, i) => tone(c, f, f, i * 0.075, 0.22, 0.08, 'triangle'))
      break
    case 'hoverItem':
      // Subtle marimba tick
      tone(c, 740, 740, 0, 0.045, 0.025, 'sine')
      break
    case 'wave':
      // Cheerful two-note greeting chime
      tone(c, 587, 659, 0, 0.11, 0.07, 'sine')
      tone(c, 784, 880, 0.09, 0.16, 0.07, 'triangle')
      break
    case 'sitBench':
      // Soft wooden settle thud
      tone(c, 190, 115, 0, 0.13, 0.08, 'triangle')
      tone(c, 320, 240, 0.03, 0.09, 0.04, 'sine')
      break
    case 'standUp':
      // Light upward cloth whoosh
      tone(c, 220, 390, 0, 0.12, 0.06, 'sine')
      break
    case 'footstep': {
      const now = performance.now()
      if (now - lastFootstep < 260) return
      lastFootstep = now
      const pitch = 140 + Math.random() * 45
      tone(c, pitch, pitch * 0.65, 0, 0.055, 0.035, 'triangle')
      break
    }
    case 'portalEnter':
      // Warm shop door windbell
      ;[523, 659, 784].forEach((f, i) => tone(c, f, f * 1.02, i * 0.06, 0.28, 0.065, 'sine'))
      break
    case 'uiClick':
      // Crisp tactile click
      tone(c, 680, 520, 0, 0.04, 0.045, 'triangle')
      break
  }
}
