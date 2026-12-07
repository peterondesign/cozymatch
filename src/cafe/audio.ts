type SoundKind =
  | 'tap'
  | 'sift'
  | 'pour'
  | 'whisk'
  | 'ice'
  | 'chop'
  | 'chopMiss'
  | 'good'
  | 'excellent'
  | 'messy'
  | 'win'
  | 'excellentWin'
  | 'loss'
  | 'bell'

class CafeAudio {
  private ctx: AudioContext | null = null
  public muted = false
  public volume = 0.85

  private ensure(): AudioContext | null {
    if (this.muted || this.volume <= 0.001) return null
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        this.ctx = new Ctx()
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return this.ctx
    } catch {
      return null
    }
  }

  private tone(freq: number, delay: number, duration: number, type: OscillatorType, gainPeak: number, endFreq?: number) {
    const ctx = this.ensure()
    if (!ctx) return
    const now = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(gainPeak * this.volume, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + duration + 0.02)
  }

  private noise(delay: number, duration: number, freq: number, gainPeak: number) {
    const ctx = this.ensure()
    if (!ctx) return
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration))
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < sampleCount; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = 1.4
    const gain = ctx.createGain()
    const now = ctx.currentTime + delay
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(gainPeak * this.volume, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    src.connect(filter).connect(gain).connect(ctx.destination)
    src.start(now)
  }

  play(kind: SoundKind) {
    if (this.muted) return
    switch (kind) {
      case 'tap':
        this.tone(520, 0, 0.06, 'sine', 0.055, 660)
        break
      case 'sift':
        this.noise(0, 0.08, 3200, 0.04)
        this.tone(420, 0, 0.05, 'triangle', 0.03, 520)
        break
      case 'pour':
        this.noise(0, 0.14, 1100, 0.045)
        this.tone(360, 0, 0.12, 'sine', 0.035, 510)
        break
      case 'whisk':
        this.noise(0, 0.1, 1800, 0.04)
        break
      case 'ice':
        this.tone(1680, 0, 0.08, 'sine', 0.055, 1180)
        this.tone(2240, 0.03, 0.07, 'triangle', 0.035, 1740)
        break
      case 'chop':
        // Crisp ASMR knife slice: wet fruit swish + resonant wooden cutting-board knock + subtle steel sheen
        this.noise(0, 0.045, 2900, 0.055)
        this.tone(185, 0.022, 0.065, 'triangle', 0.095, 92)
        this.noise(0.022, 0.035, 950, 0.06)
        this.tone(1420, 0.01, 0.03, 'sine', 0.018, 980)
        break
      case 'chopMiss':
        // Dull off-mark clank on the board
        this.tone(140, 0, 0.11, 'sawtooth', 0.05, 88)
        this.noise(0, 0.05, 620, 0.04)
        break
      case 'good':
        this.tone(587.33, 0, 0.14, 'triangle', 0.07)
        this.tone(880, 0.08, 0.2, 'triangle', 0.07)
        break
      case 'excellent':
        this.tone(659.25, 0, 0.12, 'triangle', 0.075)
        this.tone(880, 0.07, 0.14, 'triangle', 0.075)
        this.tone(1318.5, 0.14, 0.26, 'sine', 0.08)
        break
      case 'messy':
        this.tone(240, 0, 0.16, 'sawtooth', 0.045, 145)
        this.tone(185, 0.09, 0.18, 'triangle', 0.05, 120)
        break
      case 'win':
        this.tone(523.25, 0, 0.14, 'triangle', 0.07)
        this.tone(659.25, 0.1, 0.14, 'triangle', 0.07)
        this.tone(783.99, 0.2, 0.28, 'triangle', 0.075)
        break
      case 'excellentWin':
        this.tone(523.25, 0, 0.12, 'triangle', 0.075)
        this.tone(659.25, 0.08, 0.12, 'triangle', 0.075)
        this.tone(783.99, 0.16, 0.14, 'triangle', 0.08)
        this.tone(1046.5, 0.24, 0.34, 'sine', 0.09)
        this.tone(1318.5, 0.32, 0.34, 'sine', 0.065)
        break
      case 'loss':
        this.tone(392, 0, 0.18, 'triangle', 0.06, 349)
        this.tone(329.63, 0.15, 0.2, 'triangle', 0.06, 293.66)
        this.tone(261.63, 0.32, 0.32, 'sine', 0.055, 220)
        break
      case 'bell':
        this.tone(1174.66, 0, 0.18, 'sine', 0.055)
        this.tone(1567.98, 0.07, 0.28, 'sine', 0.045)
        break
    }
  }
}

export const cafeAudio = new CafeAudio()
