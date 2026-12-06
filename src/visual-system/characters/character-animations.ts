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
    const freq = 5.4
    const phase = time * freq
    const s = Math.sin(phase)
    const c = Math.cos(phase)

    // Bouncy cozy stride bob (double frequency)
    pose.rootY = Math.abs(s) * 0.038
    pose.torsoPitch = 0.06 + Math.abs(c) * 0.02
    pose.torsoYaw = -s * 0.11
    pose.torsoRoll = s * 0.03
    pose.headPitch = -0.03 + Math.abs(s) * 0.02
    pose.headYaw = s * 0.06

    // Legs swing opposite each other with knee bend on lift
    const strideAmp = 0.52
    pose.leftHipX = s * strideAmp
    pose.rightHipX = -s * strideAmp

    // Knee bends when leg swings forward/through
    pose.leftKneeX = Math.max(0, -c) * 0.58 + 0.06
    pose.rightKneeX = Math.max(0, c) * 0.58 + 0.06

    pose.leftAnkleX = -pose.leftKneeX * 0.35
    pose.rightAnkleX = -pose.rightKneeX * 0.35

    // Arms swing opposite to legs
    const armAmp = 0.44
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
