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
  | 'footstepGrass'
  | 'footstepBridge'
  | 'footstepRoad'
  | 'portalEnter'
  | 'uiClick'
  | 'menuHover'
  | 'menuSelect'
  | 'menuOpen'
  | 'menuClose'
  | 'menuBack'
  | 'purchase'
  | 'levelUp'
  | 'copy'
  | 'coinShower'

let ctx: AudioContext | null = null
let lastFootstep = 0
let lastHover = 0
let sfxVolume = 0.85

export function setSfxVolume(level01: number) {
  sfxVolume = Math.max(0, Math.min(1, level01))
}

function getCtx(): AudioContext | null {
  if (sfxVolume <= 0.001) return null
  try {
    if (!ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      ctx = new AudioCtx()
    }
    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      void ctx.resume().catch(() => {})
    }
    return ctx
  } catch {
    return null
  }
}

export function unlockSfxAudio() {
  const c = getCtx()
  if (!c) return
  if (c.state === 'suspended' || (c.state as string) === 'interrupted') {
    void c.resume().catch(() => {})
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
  const scaledGain = gainPeak * sfxVolume
  if (scaledGain <= 0.0002) return
  const t0 = c.currentTime + startOffset
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(scaledGain, t0 + 0.012)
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
    case 'footstep':
    case 'footstepGrass': {
      const now = performance.now()
      if (now - lastFootstep < 270) return
      lastFootstep = now
      // Soft muffled brush on grass
      const pitch = 115 + Math.random() * 30
      tone(c, pitch, pitch * 0.6, 0, 0.06, 0.028, 'sine')
      break
    }
    case 'footstepBridge': {
      const now = performance.now()
      if (now - lastFootstep < 260) return
      lastFootstep = now
      // Warm hollow wooden plank knock
      const pitch = 215 + Math.random() * 40
      tone(c, pitch, pitch * 0.58, 0, 0.075, 0.055, 'triangle')
      tone(c, pitch * 1.9, pitch * 1.4, 0, 0.035, 0.02, 'sine')
      break
    }
    case 'footstepRoad': {
      const now = performance.now()
      if (now - lastFootstep < 260) return
      lastFootstep = now
      // Crisp light dirt/gravel tap
      const pitch = 310 + Math.random() * 75
      tone(c, pitch, pitch * 0.72, 0, 0.045, 0.035, 'triangle')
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
    case 'menuHover': {
      const now = performance.now()
      if (now - lastHover < 45) return
      lastHover = now
      // Warm bamboo marimba brush tick
      const pitch = 690 + Math.random() * 45
      tone(c, pitch, pitch * 1.08, 0, 0.036, 0.024, 'sine')
      break
    }
    case 'menuSelect':
      // Tactile wooden button pop + crisp sparkle
      tone(c, 520, 740, 0, 0.065, 0.065, 'triangle')
      tone(c, 988, 1174, 0.028, 0.09, 0.04, 'sine')
      break
    case 'menuOpen':
      // Cozy upward tea-cup chime
      tone(c, 440, 523, 0, 0.09, 0.055, 'sine')
      tone(c, 659, 784, 0.05, 0.14, 0.055, 'triangle')
      break
    case 'menuClose':
      // Gentle downward wooden settle
      tone(c, 620, 440, 0, 0.08, 0.05, 'sine')
      tone(c, 440, 330, 0.045, 0.1, 0.04, 'triangle')
      break
    case 'menuBack':
      // Soft wooden back-step tap
      tone(c, 540, 390, 0, 0.07, 0.05, 'triangle')
      break
    case 'purchase':
      // Warm register chime + coin sparkle
      ;[587, 784, 988, 1175].forEach((f, i) => tone(c, f, f * 1.01, i * 0.06, 0.18, 0.075, 'triangle'))
      break
    case 'levelUp':
      // Celebratory matcha fanfare arpeggio
      ;[523, 659, 784, 1046, 1318].forEach((f, i) => tone(c, f, f, i * 0.07, 0.24, 0.08, 'triangle'))
      break
    case 'copy':
      // Clean double-chime confirmation
      tone(c, 880, 988, 0, 0.06, 0.05, 'sine')
      tone(c, 1175, 1318, 0.055, 0.1, 0.05, 'sine')
      break
    case 'coinShower':
      // Loud celebratory cascading gold coins clinking into the purse!
      ;[988, 1175, 1318, 1568, 1760, 2093, 2349].forEach((f, i) => {
        tone(c, f, f * 1.03, i * 0.055, 0.19, 0.125, 'triangle')
        tone(c, f * 1.5, f * 1.52, i * 0.055 + 0.012, 0.11, 0.055, 'sine')
      })
      break
  }
}
