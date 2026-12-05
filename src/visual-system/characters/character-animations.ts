import * as THREE from 'three'

export type AnimationState = 'idle' | 'walk-n' | 'walk-ne' | 'walk-e' | 'walk-se' | 'walk-s' | 'walk-sw' | 'walk-w' | 'walk-nw' | 'wave' | 'sit'

export interface CharacterAnimator {
  mixer: THREE.AnimationMixer
  actions: Map<AnimationState, THREE.AnimationAction>
  currentState: AnimationState
  nextState: AnimationState | null
  transitionDuration: number
}

/**
 * Create animation tracks for a character
 */
export function createCharacterAnimationClips() {
  const clips: THREE.AnimationClip[] = []

  // Idle animation (subtle sway)
  clips.push(
    new THREE.AnimationClip('idle', 3, [
      new THREE.NumberKeyframeTrack('.position[y]', [0, 1.5, 3], [0, 0.05, 0], THREE.InterpolateSmooth),
      new THREE.NumberKeyframeTrack('.quaternion[y]', [0, 1.5, 3], [0, 0.1, 0], THREE.InterpolateSmooth),
    ])
  )

  // Walk cycle (8 directions)
  const directions = [
    { name: 'walk-n', angle: 0 },
    { name: 'walk-ne', angle: Math.PI / 4 },
    { name: 'walk-e', angle: Math.PI / 2 },
    { name: 'walk-se', angle: (3 * Math.PI) / 4 },
    { name: 'walk-s', angle: Math.PI },
    { name: 'walk-sw', angle: (5 * Math.PI) / 4 },
    { name: 'walk-w', angle: (3 * Math.PI) / 2 },
    { name: 'walk-nw', angle: (7 * Math.PI) / 4 },
  ]

  directions.forEach(dir => {
    const duration = 1.2
    const times = [0, 0.3, 0.6, 1.2]
    const positions = [0, 0.3, 0, 0]
    clips.push(
      new THREE.AnimationClip(dir.name as any, duration, [
        new THREE.VectorKeyframeTrack(
          '.position',
          times,
          [
            Math.sin(dir.angle) * 0.5, 0, Math.cos(dir.angle) * 0.5,
            Math.sin(dir.angle) * 1.0, 0.1, Math.cos(dir.angle) * 1.0,
            Math.sin(dir.angle) * 1.5, 0, Math.cos(dir.angle) * 1.5,
            Math.sin(dir.angle) * 2.0, 0, Math.cos(dir.angle) * 2.0,
          ],
          THREE.InterpolateSmooth
        ),
        new THREE.NumberKeyframeTrack('.rotation[y]', [0, duration], [0, dir.angle], THREE.InterpolateLinear),
      ])
    )
  })

  // Wave animation (hand movement)
  clips.push(
    new THREE.AnimationClip('wave', 1, [
      new THREE.NumberKeyframeTrack(
        '.quaternion[x]',
        [0, 0.25, 0.5, 0.75, 1],
        [0, -0.4, 0, -0.4, 0],
        THREE.InterpolateSmooth
      ),
      new THREE.NumberKeyframeTrack(
        '.quaternion[z]',
        [0, 0.25, 0.5, 0.75, 1],
        [0, 0.3, 0.6, 0.3, 0],
        THREE.InterpolateSmooth
      ),
    ])
  )

  // Sit animation
  clips.push(
    new THREE.AnimationClip('sit', 1.5, [
      new THREE.VectorKeyframeTrack(
        '.position',
        [0, 1.5],
        [0, 0, 0, 0, -0.6, 0],
        THREE.InterpolateSmooth
      ),
      new THREE.NumberKeyframeTrack(
        '.quaternion[x]',
        [0, 1.5],
        [0, 0.3],
        THREE.InterpolateSmooth
      ),
    ])
  )

  return clips
}

/**
 * Initialize animator for a character skeleton
 */
export function initializeCharacterAnimator(skeleton: THREE.Object3D): CharacterAnimator {
  const mixer = new THREE.AnimationMixer(skeleton)
  const clips = createCharacterAnimationClips()
  const actions = new Map<AnimationState, THREE.AnimationAction>()

  clips.forEach(clip => {
    const action = mixer.clipAction(clip)
    action.clampWhenFinished = true
    actions.set(clip.name as AnimationState, action)
  })

  // Start with idle
  const idleAction = actions.get('idle')
  if (idleAction) {
    idleAction.play()
  }

  return {
    mixer,
    actions,
    currentState: 'idle',
    nextState: null,
    transitionDuration: 0.5,
  }
}

/**
 * Transition to a new animation state
 */
export function transitionToState(animator: CharacterAnimator, newState: AnimationState) {
  if (animator.currentState === newState) return

  const currentAction = animator.actions.get(animator.currentState)
  const nextAction = animator.actions.get(newState)

  if (!nextAction) return

  if (currentAction) {
    currentAction.fadeOut(animator.transitionDuration)
  }

  nextAction.reset()
  nextAction.fadeIn(animator.transitionDuration)
  nextAction.play()

  animator.currentState = newState
}

/**
 * Update animation mixer
 */
export function updateAnimator(animator: CharacterAnimator, deltaTime: number) {
  animator.mixer.update(deltaTime)
}
