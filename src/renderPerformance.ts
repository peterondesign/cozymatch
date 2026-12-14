import type { WebGLRenderer } from 'three'

export class ResolutionBudget {
  readonly maximum: number
  ratio: number
  readonly floor: number
  private average = 16.67
  private elapsed = 0
  private slow = 0
  private fast = 0
  private cooldown = 2

  constructor(deviceRatio: number, floor = 0.6) {
    this.maximum = deviceRatio
    this.ratio = this.maximum
    this.floor = floor
  }

  sample(milliseconds: number) {
    const dt = Math.min(milliseconds, 100) / 1000
    this.elapsed += dt
    this.average += (Math.min(milliseconds, 100) - this.average) * 0.08
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (this.elapsed < 2 || this.cooldown > 0) return false
    this.slow = this.average > 17.4 ? this.slow + dt : 0
    this.fast = this.average < 14.5 ? this.fast + dt : 0
    const next = this.slow > 0.7 ? Math.max(this.floor, this.ratio - 0.15)
      : this.fast > 6 ? Math.min(this.maximum, this.ratio + 0.1) : this.ratio
    if (Math.abs(next - this.ratio) < 0.001) return false
    this.ratio = next
    this.slow = this.fast = 0
    this.cooldown = 1.5
    return true
  }
}

export type FrameReport = { scene: string; fps: number; p95: number; calls: number; triangles: number; dpr: number }
declare global {
  interface Window { __cozyPerformance?: FrameReport }
}

export function frameReporter(scene: string, renderer: WebGLRenderer) {
  let elapsed = 0
  const samples: number[] = []
  return (milliseconds: number) => {
    if (!import.meta.env.DEV) return
    elapsed += milliseconds
    samples.push(milliseconds)
    if (elapsed < 1000) return
    samples.sort((a, b) => a - b)
    window.__cozyPerformance = {
      scene, fps: 1000 * samples.length / elapsed, p95: samples[Math.floor(samples.length * 0.95)],
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, dpr: renderer.getPixelRatio(),
    }
    samples.length = 0
    elapsed = 0
  }
}
