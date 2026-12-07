import { mkdirSync, writeFileSync } from 'node:fs'

/**
 * Synthesizes a 30.0s 44.1kHz stereo WAV soundtrack matching Cozy Matcha Cafe's
 * procedural Web Audio palette: warm pentatonic kalimba/rhodes chords, gentle breeze bed,
 * and timed game SFX (whisk/pour chimes, upgrade sparkle, garden harvest, cart pop, end chord).
 */
const SAMPLE_RATE = 44100
const DURATION = 30.0
const NUM_SAMPLES = Math.floor(SAMPLE_RATE * DURATION)
const left = new Float32Array(NUM_SAMPLES)
const right = new Float32Array(NUM_SAMPLES)

function addTone(startSec, durSec, freq, amp, pan = 0, type = 'sine', attack = 0.015, decay = 0.25) {
  const start = Math.max(0, Math.floor(startSec * SAMPLE_RATE))
  const end = Math.min(NUM_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE))
  const gL = Math.cos(((pan + 1) * Math.PI) / 4)
  const gR = Math.sin(((pan + 1) * Math.PI) / 4)
  for (let i = start; i < end; i++) {
    const t = (i - start) / SAMPLE_RATE
    const env =
      t < attack
        ? t / attack
        : Math.exp(-((t - attack) / Math.max(0.02, decay))) * Math.max(0, 1 - (t / durSec) ** 4)
    let s = 0
    if (type === 'sine') {
      s = Math.sin(2 * Math.PI * freq * t) + 0.22 * Math.sin(4 * Math.PI * freq * t)
    } else if (type === 'triangle') {
      const p = (freq * t) % 1
      s = 4 * Math.abs(p - 0.5) - 1
    } else if (type === 'bell') {
      s =
        Math.sin(2 * Math.PI * freq * t) * 0.7 +
        Math.sin(2 * Math.PI * freq * 2.0 * t) * 0.25 +
        Math.sin(2 * Math.PI * freq * 3.0 * t) * 0.1
    }
    const v = s * env * amp
    left[i] += v * gL
    right[i] += v * gR
  }
}

function addNoiseBurst(startSec, durSec, amp, pan = 0) {
  const start = Math.max(0, Math.floor(startSec * SAMPLE_RATE))
  const end = Math.min(NUM_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE))
  let lp = 0
  const gL = Math.cos(((pan + 1) * Math.PI) / 4)
  const gR = Math.sin(((pan + 1) * Math.PI) / 4)
  for (let i = start; i < end; i++) {
    const t = (i - start) / SAMPLE_RATE
    const env = Math.sin((t / durSec) * Math.PI)
    const n = (Math.random() * 2 - 1) * 0.5
    lp = lp * 0.92 + n * 0.08
    const v = lp * env * amp
    left[i] += v * gL
    right[i] += v * gR
  }
}

// Cozy C-major pentatonic / maj7 progression (C4, D4, E4, G4, A4, B4, C5, D5, E5, G5)
const CHORDS = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 392.0],  // G6
]
const MELODY = [523.25, 659.25, 587.33, 493.88, 523.25, 783.99, 659.25, 587.33]

// Warm background chords every 2.0s
for (let bar = 0; bar < 15; bar++) {
  const t0 = bar * 2.0
  const chord = CHORDS[bar % CHORDS.length]
  const isEnd = bar >= 13
  const vol = isEnd ? 0.095 : 0.08
  chord.forEach((f, idx) => {
    addTone(t0 + idx * 0.04, 2.2, f, vol, (idx - 1.5) * 0.35, 'sine', 0.08, 1.4)
  })
  // Gentle kalimba arpeggio melody
  for (let step = 0; step < 4; step++) {
    const mt = t0 + step * 0.5
    if (mt > 28.5) break
    const note = MELODY[(bar * 2 + step) % MELODY.length]
    addTone(mt, 0.7, note, 0.065, step % 2 === 0 ? -0.3 : 0.3, 'bell', 0.008, 0.35)
  }
}

// Segment 1 (0:00–0:08): Matcha whisking + pour + order complete chime
addNoiseBurst(1.2, 1.4, 0.14, -0.2) // whisking swish
addNoiseBurst(3.4, 1.2, 0.12, 0.2)  // milk/tea pour
addTone(6.2, 0.6, 587.33, 0.12, -0.1, 'bell', 0.005, 0.3)
addTone(6.35, 0.7, 783.99, 0.13, 0.1, 'bell', 0.005, 0.4)
addTone(6.5, 0.9, 1046.5, 0.14, 0.0, 'bell', 0.005, 0.55)

// Segment 2 (0:08–0:15): Upgrade purchase sparkle + garden watering/harvest
addTone(8.4, 0.5, 659.25, 0.11, -0.2, 'bell', 0.005, 0.25)
addTone(8.55, 0.6, 880.0, 0.12, 0.2, 'bell', 0.005, 0.35)
addNoiseBurst(11.4, 0.9, 0.1, 0.15) // watering
addTone(13.2, 0.55, 523.25, 0.11, -0.15, 'bell', 0.005, 0.3)
addTone(13.38, 0.7, 783.99, 0.12, 0.15, 'bell', 0.005, 0.4)

// Segment 3 (0:15–0:21): Grocer cart pops + warm NPC conversation chime
addTone(16.0, 0.25, 523.25, 0.1, -0.25, 'triangle', 0.004, 0.12)
addTone(16.3, 0.25, 659.25, 0.1, 0.25, 'triangle', 0.004, 0.12)
addTone(18.6, 0.6, 440.0, 0.1, -0.1, 'bell', 0.01, 0.35)
addTone(18.8, 0.7, 659.25, 0.11, 0.1, 'bell', 0.01, 0.45)

// Segment 4 (0:21–0:26): Gentle park breeze
addNoiseBurst(21.5, 3.8, 0.06, 0.0)

// Segment 5 (0:26–0:30): End card resolving Cmaj9 chime
;[261.63, 329.63, 392.0, 493.88, 587.33, 1046.5].forEach((f, idx) => {
  addTone(26.2 + idx * 0.06, 3.5, f, 0.09, (idx - 2.5) * 0.25, 'bell', 0.02, 1.8)
})

// Master fade-in (0.4s), fade-out (1.2s), and soft limiter
for (let i = 0; i < NUM_SAMPLES; i++) {
  const t = i / SAMPLE_RATE
  const fadeIn = Math.min(1, t / 0.4)
  const fadeOut = Math.min(1, Math.max(0, (DURATION - t) / 1.2))
  const g = fadeIn * fadeOut
  left[i] = Math.tanh(left[i] * g * 1.1)
  right[i] = Math.tanh(right[i] * g * 1.1)
}

// Write 16-bit PCM WAV
const dataSize = NUM_SAMPLES * 4
const buf = Buffer.alloc(44 + dataSize)
buf.write('RIFF', 0)
buf.writeUInt32LE(36 + dataSize, 4)
buf.write('WAVE', 8)
buf.write('fmt ', 12)
buf.writeUInt32LE(16, 16)
buf.writeUInt16LE(1, 20) // PCM
buf.writeUInt16LE(2, 22) // stereo
buf.writeUInt32LE(SAMPLE_RATE, 24)
buf.writeUInt32LE(SAMPLE_RATE * 4, 28)
buf.writeUInt16LE(4, 32)
buf.writeUInt16LE(16, 34)
buf.write('data', 36)
buf.writeUInt32LE(dataSize, 40)

let offset = 44
for (let i = 0; i < NUM_SAMPLES; i++) {
  buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(left[i] * 32767))), offset)
  buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(right[i] * 32767))), offset + 2)
  offset += 4
}

mkdirSync('/tmp/promo-work', { recursive: true })
writeFileSync('/tmp/promo-work/soundtrack.wav', buf)
console.log('Wrote /tmp/promo-work/soundtrack.wav (30.0s, 44.1kHz stereo)')
