export type Direction8 = 's' | 'sw' | 'w' | 'nw' | 'n' | 'ne' | 'e' | 'se'

export type AnimationState =
  | 'idle'
  | 'walk'
  | 'walk-n'
  | 'walk-ne'
  | 'walk-e'
  | 'walk-se'
  | 'walk-s'
  | 'walk-sw'
  | 'walk-w'
  | 'walk-nw'
  | 'wave'
  | 'sit'
  | 'cycle'
  // Conversation
  | 'listen'
  | 'talk'
  | 'nod'
  | 'happy'
  | 'confused'
  | 'disappointed'
  | 'goodbye'

/** The face that goes with a state; conversations read mostly through these. */
export type Expression = 'smile' | 'neutral' | 'frown' | 'puzzled' | 'beam'

export function expressionFor(state: AnimationState): Expression {
  switch (state) {
    case 'happy':
      return 'beam'
    case 'wave':
    case 'goodbye':
    case 'nod':
    case 'talk':
    case 'listen':
      return 'smile'
    case 'confused':
      return 'puzzled'
    case 'disappointed':
      return 'frown'
    default:
      return 'smile'
  }
}

export const DIRECTION_YAW: Record<Direction8, number> = {
  s: 0,
  se: Math.PI / 4,
  e: Math.PI / 2,
  ne: (3 * Math.PI) / 4,
  n: Math.PI,
  nw: (-3 * Math.PI) / 4,
  w: -Math.PI / 2,
  sw: -Math.PI / 4,
}

export interface CharacterPose {
  rootY: number
  rootYaw: number
  pelvisPitch: number
  torsoPitch: number
  torsoYaw: number
  torsoRoll: number
  headPitch: number
  headYaw: number
  headRoll: number
  leftShoulderX: number
  leftShoulderZ: number
  leftElbowX: number
  leftElbowZ: number
  rightShoulderX: number
  rightShoulderZ: number
  rightElbowX: number
  rightElbowZ: number
  leftHipX: number
  leftKneeX: number
  leftAnkleX: number
  rightHipX: number
  rightKneeX: number
  rightAnkleX: number
}

/** Relaxed standing reference pose matching the turnaround sheet. */
export function getRestPose(): CharacterPose {
  return {
    rootY: 0,
    rootYaw: 0,
    pelvisPitch: 0,
    torsoPitch: 0,
    torsoYaw: 0,
    torsoRoll: 0,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    // Gentle relaxed outward upper-arm hang + soft forearm follow matching turnaround
    leftShoulderX: 0.02,
    leftShoulderZ: 0.38,
    leftElbowX: -0.05,
    leftElbowZ: -0.08,
    rightShoulderX: 0.02,
    rightShoulderZ: -0.38,
    rightElbowX: -0.05,
    rightElbowZ: 0.08,
    leftHipX: 0,
    leftKneeX: 0,
    leftAnkleX: 0,
    rightHipX: 0,
    rightKneeX: 0,
    rightAnkleX: 0,
  }
}

export function getDirectionFromState(state: AnimationState, fallbackDir: Direction8 = 's'): Direction8 {
  if (state.startsWith('walk-')) {
    return state.slice(5) as Direction8
  }
  return fallbackDir
}

/**
 * Compute target articulated pose for a given animation state, compass direction, and elapsed time.
 */
export function evaluateCharacterPose(
  state: AnimationState,
  time: number,
  direction: Direction8 = 's',
  staticPose = false,
  /** Walk cadence multiplier, so faster movers take quicker, longer steps instead of sliding */
  pace = 1,
): CharacterPose {
  const pose = getRestPose()
  const activeDir = getDirectionFromState(state, direction)
  pose.rootYaw = staticPose ? 0 : DIRECTION_YAW[activeDir]

  if (staticPose) {
    return pose
  }

  if (state === 'idle') {
    const breath = Math.sin(time * 2.1)
    pose.rootY = breath * 0.006
    pose.torsoPitch = breath * 0.015
    pose.headPitch = -breath * 0.012
    pose.headRoll = Math.sin(time * 0.85) * 0.025
    pose.leftShoulderZ = 0.16 + breath * 0.015
    pose.rightShoulderZ = -0.16 - breath * 0.015
    return pose
  }

  if (state === 'walk' || state.startsWith('walk-')) {
    const freq = 5.4 * Math.sqrt(pace)
    const reach = Math.min(1.35, Math.sqrt(pace))
    const phase = time * freq
    const s = Math.sin(phase)
    const c = Math.cos(phase)

    // Bouncy cozy stride bob (double frequency)
    pose.rootY = Math.abs(s) * 0.038 * reach
    pose.torsoPitch = 0.06 + Math.abs(c) * 0.02
    pose.torsoYaw = -s * 0.11
    pose.torsoRoll = s * 0.03
    pose.headPitch = -0.03 + Math.abs(s) * 0.02
    pose.headYaw = s * 0.06

    // Legs swing opposite each other with knee bend on lift
    const strideAmp = 0.52 * reach
    pose.leftHipX = s * strideAmp
    pose.rightHipX = -s * strideAmp

    // Knee bends when leg swings forward/through
    pose.leftKneeX = Math.max(0, -c) * 0.58 + 0.06
    pose.rightKneeX = Math.max(0, c) * 0.58 + 0.06

    pose.leftAnkleX = -pose.leftKneeX * 0.35
    pose.rightAnkleX = -pose.rightKneeX * 0.35

    // Arms swing opposite to legs
    const armAmp = 0.44 * reach
    pose.leftShoulderX = -s * armAmp
    pose.rightShoulderX = s * armAmp
    pose.leftShoulderZ = 0.14
    pose.rightShoulderZ = -0.14
    pose.leftElbowX = -0.22 - Math.max(0, s) * 0.28
    pose.rightElbowX = -0.22 - Math.max(0, -s) * 0.28
    return pose
  }

  if (state === 'wave') {
    const wave = Math.sin(time * 7.2)
    const breath = Math.sin(time * 2.2)
    pose.rootY = breath * 0.008
    pose.torsoRoll = -0.05
    pose.torsoYaw = 0.06
    pose.headRoll = 0.08 + wave * 0.03
    pose.headPitch = -0.03
    // Left arm relaxed
    pose.leftShoulderZ = 0.18
    pose.leftElbowX = -0.12
    // Right arm raised high and waving cheerily
    pose.rightShoulderX = -0.25
    pose.rightShoulderZ = -2.42 + wave * 0.16
    pose.rightElbowX = -0.35
    pose.rightElbowZ = -0.32 + wave * 0.38
    return pose
  }

  if (state === 'cycle') {
    const pedal = Math.sin(time * 6 * Math.sqrt(pace))
    pose.rootY = 0.15
    pose.torsoPitch = 0.21
    pose.leftHipX = -0.83 + pedal * 0.42
    pose.rightHipX = -0.83 - pedal * 0.42
    pose.leftKneeX = 1 - pedal * 0.6
    pose.rightKneeX = 1 + pedal * 0.6
    pose.leftShoulderX = pose.rightShoulderX = -1.02
    pose.headPitch = -0.12
    return pose
  }
  if (state === 'sit') {
    const breath = Math.sin(time * 1.9)
    // Lower pelvis to seated height
    pose.rootY = -0.255 + breath * 0.004
    pose.pelvisPitch = -0.06
    pose.torsoPitch = 0.05 + breath * 0.012
    pose.headPitch = -0.02
    pose.headRoll = Math.sin(time * 0.7) * 0.02
    // Thighs forward ~85deg, knees bent down ~88deg
    pose.leftHipX = -1.46
    pose.rightHipX = -1.46
    pose.leftKneeX = 1.48
    pose.rightKneeX = 1.48
    pose.leftAnkleX = 0.05
    pose.rightAnkleX = 0.05
    // Arms resting comfortably forward toward lap
    pose.leftShoulderX = -0.45
    pose.leftShoulderZ = 0.14
    pose.leftElbowX = -0.58
    pose.rightShoulderX = -0.45
    pose.rightShoulderZ = -0.14
    pose.rightElbowX = -0.58
    return pose
  }

  // ── Conversation ──
  const breath = Math.sin(time * 2.0)
  pose.rootY = breath * 0.006
  pose.torsoPitch = breath * 0.012
  pose.leftShoulderZ = 0.16
  pose.rightShoulderZ = -0.16

  if (state === 'listen') {
    // Attentive: a slight lean in and a gently tilted head
    pose.torsoPitch += 0.04
    pose.headRoll = 0.09 + Math.sin(time * 0.8) * 0.03
    pose.headPitch = 0.03
    pose.leftShoulderX = -0.12
    pose.rightShoulderX = -0.12
    pose.leftElbowX = -0.5
    pose.rightElbowX = -0.5
    return pose
  }

  if (state === 'talk') {
    // Open-palm gestures that rise and fall with the phrasing
    const a = Math.sin(time * 3.1)
    const b = Math.sin(time * 2.3 + 1.4)
    pose.headYaw = Math.sin(time * 1.3) * 0.08
    pose.headPitch = -0.02 + Math.sin(time * 4.2) * 0.03
    pose.torsoYaw = a * 0.05
    pose.leftShoulderX = -0.35 - Math.max(0, a) * 0.35
    pose.leftShoulderZ = 0.3
    pose.leftElbowX = -0.9 - Math.max(0, a) * 0.3
    pose.rightShoulderX = -0.3 - Math.max(0, b) * 0.3
    pose.rightShoulderZ = -0.32
    pose.rightElbowX = -0.85 - Math.max(0, b) * 0.35
    return pose
  }

  if (state === 'nod') {
    pose.headPitch = 0.12 + Math.max(0, Math.sin(time * 6.5)) * 0.16
    pose.torsoPitch += 0.03
    pose.leftShoulderX = -0.1
    pose.rightShoulderX = -0.1
    pose.leftElbowX = -0.45
    pose.rightElbowX = -0.45
    return pose
  }

  if (state === 'happy') {
    // A delighted little bounce with hands clasped in front
    const hop = Math.max(0, Math.sin(time * 7))
    pose.rootY = hop * 0.035
    pose.headRoll = Math.sin(time * 3.5) * 0.08
    pose.headPitch = -0.08
    pose.leftShoulderX = -0.75
    pose.leftShoulderZ = -0.05
    pose.leftElbowX = -1.25
    pose.rightShoulderX = -0.75
    pose.rightShoulderZ = 0.05
    pose.rightElbowX = -1.25
    return pose
  }

  if (state === 'confused') {
    // Head tilt and a small shrug
    const shrug = (Math.sin(time * 2.4) + 1) / 2
    pose.headRoll = -0.2
    pose.headYaw = 0.1
    pose.rootY = shrug * 0.01
    pose.leftShoulderZ = 0.42 + shrug * 0.12
    pose.rightShoulderZ = -0.42 - shrug * 0.12
    pose.leftElbowX = -0.9
    pose.rightElbowX = -0.9
    pose.leftElbowZ = -0.3
    pose.rightElbowZ = 0.3
    return pose
  }

  if (state === 'disappointed') {
    // Shoulders drop, head bows, arms hang heavy
    pose.rootY = -0.012
    pose.torsoPitch = 0.14
    pose.headPitch = 0.28
    pose.headYaw = Math.sin(time * 0.9) * 0.05
    pose.leftShoulderZ = 0.06
    pose.rightShoulderZ = -0.06
    pose.leftElbowX = 0
    pose.rightElbowX = 0
    return pose
  }

  if (state === 'goodbye') {
    // A small, friendly wave at shoulder height
    const wave = Math.sin(time * 8)
    pose.headRoll = 0.06
    pose.rightShoulderX = -0.4
    pose.rightShoulderZ = -1.45 + wave * 0.1
    pose.rightElbowX = -1.1
    pose.rightElbowZ = wave * 0.35
    pose.leftShoulderZ = 0.18
    return pose
  }

  return pose
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  return a + diff * t
}

export function lerpPose(current: CharacterPose, target: CharacterPose, alpha: number): void {
  const k = Math.min(1, alpha)
  current.rootY += (target.rootY - current.rootY) * k
  current.rootYaw = lerpAngle(current.rootYaw, target.rootYaw, k)
  current.pelvisPitch += (target.pelvisPitch - current.pelvisPitch) * k
  current.torsoPitch += (target.torsoPitch - current.torsoPitch) * k
  current.torsoYaw += (target.torsoYaw - current.torsoYaw) * k
  current.torsoRoll += (target.torsoRoll - current.torsoRoll) * k
  current.headPitch += (target.headPitch - current.headPitch) * k
  current.headYaw += (target.headYaw - current.headYaw) * k
  current.headRoll += (target.headRoll - current.headRoll) * k
  current.leftShoulderX += (target.leftShoulderX - current.leftShoulderX) * k
  current.leftShoulderZ += (target.leftShoulderZ - current.leftShoulderZ) * k
  current.leftElbowX += (target.leftElbowX - current.leftElbowX) * k
  current.leftElbowZ += (target.leftElbowZ - current.leftElbowZ) * k
  current.rightShoulderX += (target.rightShoulderX - current.rightShoulderX) * k
  current.rightShoulderZ += (target.rightShoulderZ - current.rightShoulderZ) * k
  current.rightElbowX += (target.rightElbowX - current.rightElbowX) * k
  current.rightElbowZ += (target.rightElbowZ - current.rightElbowZ) * k
  current.leftHipX += (target.leftHipX - current.leftHipX) * k
  current.leftKneeX += (target.leftKneeX - current.leftKneeX) * k
  current.leftAnkleX += (target.leftAnkleX - current.leftAnkleX) * k
  current.rightHipX += (target.rightHipX - current.rightHipX) * k
  current.rightKneeX += (target.rightKneeX - current.rightKneeX) * k
  current.rightAnkleX += (target.rightAnkleX - current.rightAnkleX) * k
}
