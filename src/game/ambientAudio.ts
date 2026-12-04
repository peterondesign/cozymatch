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

const CHORDS = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 392.0],  // G6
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
  if (ctx.state === 'suspended') void ctx.resume()
  return true
}

function playSoftChord() {
  if (!ctx || !musicGain || musicGain.gain.value < 0.002) return
  const chord = CHORDS[stepIdx % CHORDS.length]
  stepIdx += 1
  const now = ctx.currentTime
  chord.forEach((freq, i) => {
    if (!ctx || !musicGain) return
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now + i * 0.14)
    g.gain.setValueAtTime(0.0001, now + i * 0.14)
    g.gain.linearRampToValueAtTime(0.032, now + i * 0.14 + 0.18)
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 2.8)
    osc.connect(g).connect(musicGain)
    osc.start(now + i * 0.14)
    osc.stop(now + i * 0.14 + 2.9)
  })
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
