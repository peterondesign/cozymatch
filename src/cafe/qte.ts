/** Scoring for the preparation quick-time events. All return 0..100. */

/** Angular distance (radians) between the orb and the centre of the target arc. */
export function scoreTiming(diff: number): number {
  const d = Math.abs(diff)
  if (d <= 0.14) return 100
  if (d <= 0.45) return Math.round(100 - ((d - 0.14) / 0.31) * 25)
  if (d <= 0.9) return Math.round(75 - ((d - 0.45) / 0.45) * 30)
  return 30
}

/** Released level vs the target line, both 0..1 of the gauge. */
export function scoreLevel(value: number, target: number, tolerance = 0.045): number {
  const d = Math.abs(value - target)
  if (d <= tolerance) return 100
  if (d <= tolerance + 0.08) return Math.round(100 - ((d - tolerance) / 0.08) * 25)
  if (d <= tolerance + 0.21) return Math.round(75 - ((d - tolerance - 0.08) / 0.13) * 30)
  return 30
}

/** Horizontal offset of the tongs from the vessel centre, -1..1 of the track. */
export function scoreDrop(offset: number): number {
  const d = Math.abs(offset)
  if (d <= 0.14) return 100
  if (d <= 0.32) return 72
  return 35
}

/** Seconds between a tap and the beat it was aimed at. */
export function scoreBeat(error: number): number {
  const d = Math.abs(error)
  if (d <= 0.08) return 100
  if (d <= 0.16) return 82
  if (d <= 0.26) return 58
  return 30
}

/** Horizontal offset of the knife from the fruit's cut guide, -1..1 of the board. */
export function scoreChop(offset: number): number {
  const d = Math.abs(offset)
  if (d <= 0.16) return 100
  if (d <= 0.34) return 80
  if (d <= 0.52) return 52
  return 25
}

/** How late a beat can be hit before it counts as missed. */
export const BEAT_WINDOW = 0.32

export function gradeLabel(score: number): string {
  if (score >= 95) return 'Perfect!'
  if (score >= 75) return 'Good'
  if (score >= 50) return 'Okay'
  return 'Miss'
}
