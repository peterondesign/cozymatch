/**
 * Subtle procedural cozy background music (pentatonic kalimba/rhodes chords)
 * and warm ambient breeze/chime loop driven by the user's audio settings.
 */

let ctx: AudioContext | null = null
let musicGain: GainNode | null = null
let ambientGain: GainNode | null = null
let ambientSource: AudioBufferSourceNode | null = null
let chordTimer: number | null = null
let stepIdx = 0
let started = false

const VARIANTS: { chords: number[][]; type: OscillatorType; stagger: number; melody: number[] }[] = [
  // Variant A: Original warm Cmaj7 kalimba/Rhodes progression
  {
    type: 'sine',
    stagger: 0.14,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
    ],
    melody: [523.25, 659.25, 587.33, 523.25],
  },
  // Variant B: Airy Fmaj9 / Dm9 garden breeze voicings with delicate bell top-note
  {
    type: 'sine',
    stagger: 0.18,
    chords: [
      [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
      [196.0, 246.94, 293.66, 329.63],        // G6
      [164.81, 196.0, 246.94, 329.63],        // Em7
      [220.0, 261.63, 329.63, 440.0],         // Am7(add8)
    ],
    melody: [659.25, 587.33, 493.88, 523.25],
  },
  // Variant C: Soft lo-fi Rhodes triangle-warmth progression with gentle descending counter-note
  {
    type: 'triangle',
    stagger: 0.11,
    chords: [
      [293.66, 349.23, 440.0, 523.25], // Dm7
      [196.0, 246.94, 329.63, 392.0],  // G6
      [261.63, 293.66, 392.0, 493.88], // Cmaj9
      [220.0, 246.94, 329.63, 392.0],  // Am9
    ],
    melody: [587.33, 493.88, 523.25, 440.0],
  },
]

function ensureNodes() {
  if (typeof window === 'undefined') return false
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return false
    ctx = new AudioCtx()
    musicGain = ctx.createGain()
    musicGain.gain.value = 0
    musicGain.connect(ctx.destination)

    ambientGain = ctx.createGain()
    ambientGain.gain.value = 0
    ambientGain.connect(ctx.destination)
  }
  if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
    void ctx.resume().catch(() => {})
  }
  return true
}

export function resumeCozyAudioIfActive() {
  if (!ctx || !started) return
  if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
    void ctx.resume().catch(() => {})
  }
}

export function suspendCozyAudio() {
  if (!ctx || ctx.state !== 'running') return
  void ctx.suspend().catch(() => {})
}

function playSoftChord() {
  if (!ctx || !musicGain || musicGain.gain.value < 0.002) return
  // Rotate smoothly through all 3 cozy variants every 8 chords (2 full phrases each)
  const variant = VARIANTS[Math.floor(stepIdx / 8) % VARIANTS.length]
  const bar = stepIdx % variant.chords.length
  const chord = variant.chords[bar]
  const melodyFreq = variant.melody[bar]
  stepIdx += 1
  const now = ctx.currentTime
  const peak = variant.type === 'triangle' ? 0.022 : 0.032

  chord.forEach((freq, i) => {
    if (!ctx || !musicGain) return
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = variant.type
    osc.frequency.setValueAtTime(freq, now + i * variant.stagger)
    g.gain.setValueAtTime(0.0001, now + i * variant.stagger)
    g.gain.linearRampToValueAtTime(peak, now + i * variant.stagger + 0.18)
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * variant.stagger + 2.8)
    osc.connect(g).connect(musicGain)
    osc.start(now + i * variant.stagger)
    osc.stop(now + i * variant.stagger + 2.9)
  })

  // Gentle delayed pentatonic bell accent on every second phrase for organic variety
  if (stepIdx % 2 === 0 && melodyFreq) {
    const mOsc = ctx.createOscillator()
    const mGain = ctx.createGain()
    mOsc.type = 'sine'
    const t0 = now + 1.15
    mOsc.frequency.setValueAtTime(melodyFreq, t0)
    mGain.gain.setValueAtTime(0.0001, t0)
    mGain.gain.linearRampToValueAtTime(0.018, t0 + 0.08)
    mGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.8)
    mOsc.connect(mGain).connect(musicGain)
    mOsc.start(t0)
    mOsc.stop(t0 + 1.9)
  }
}

function startAmbientBreeze() {
  if (!ctx || !ambientGain || ambientSource) return
  const length = ctx.sampleRate * 3
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    last = (last + 0.02 * white) / 1.02
    data[i] = last * 1.4
  }
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = true

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 420

  src.connect(filter).connect(ambientGain)
  src.start()
  ambientSource = src
}

export function startCozyAudio(musicPct: number, ambientPct: number) {
  if (!ensureNodes()) return
  updateCozyAudioLevels(musicPct, ambientPct)
  if (started) return
  started = true
  startAmbientBreeze()
  playSoftChord()
  chordTimer = window.setInterval(playSoftChord, 3400)
}

export function updateCozyAudioLevels(musicPct: number, ambientPct: number) {
  if (!ctx || !musicGain || !ambientGain) return
  const now = ctx.currentTime
  musicGain.gain.setTargetAtTime(Math.max(0, Math.min(1, musicPct / 100)) * 0.45, now, 0.08)
  ambientGain.gain.setTargetAtTime(Math.max(0, Math.min(1, ambientPct / 100)) * 0.09, now, 0.08)
}

export function stopCozyAudio() {
  if (chordTimer !== null) {
    window.clearInterval(chordTimer)
    chordTimer = null
  }
  if (ambientSource) {
    try { ambientSource.stop() } catch { /* ignore */ }
    ambientSource = null
  }
  started = false
}
