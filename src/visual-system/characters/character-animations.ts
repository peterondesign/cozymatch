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
 * Create animation clips for character movements.
 * Uses bone/armature-less animations via group position and rotation.
 */
export function createCharacterAnimationClips() {
  const clips: THREE.AnimationClip[] = []

  // Idle animation - subtle sway
  clips.push(
    new THREE.AnimationClip('idle', 3, [
      new THREE.NumberKeyframeTrack(
        '.position[y]',
        [0, 1.5, 3],
        [0, 0.03, 0],
        THREE.InterpolateSmooth
      ),
      new THREE.QuaternionKeyframeTrack(
        '.quaternion',
        [0, 1.5, 3],
        [0, 0, 0, 1, 0, 0.05, 0, 0.9988, 0, 0, 0, 1],
        THREE.InterpolateSmooth
      ),
    ])
  )

  // Walk cycle animations for 8 directions
  const directions = [
    { name: 'walk-n', angle: 0, label: 'north' },
    { name: 'walk-ne', angle: Math.PI / 4, label: 'northeast' },
    { name: 'walk-e', angle: Math.PI / 2, label: 'east' },
    { name: 'walk-se', angle: (3 * Math.PI) / 4, label: 'southeast' },
    { name: 'walk-s', angle: Math.PI, label: 'south' },
    { name: 'walk-sw', angle: (5 * Math.PI) / 4, label: 'southwest' },
    { name: 'walk-w', angle: (3 * Math.PI) / 2, label: 'west' },
    { name: 'walk-nw', angle: (7 * Math.PI) / 4, label: 'northwest' },
  ]

  directions.forEach(dir => {
    const duration = 1.2
    const stepDistance = 0.8
    const times = [0, 0.3, 0.6, 1.2]
    
    // Calculate position along walk direction
    const positions = [
      Math.sin(dir.angle) * stepDistance * 0,
      0,
      Math.cos(dir.angle) * stepDistance * 0,
      
      Math.sin(dir.angle) * stepDistance * 0.33,
      0.08, // slight bob
      Math.cos(dir.angle) * stepDistance * 0.33,
      
      Math.sin(dir.angle) * stepDistance * 0.66,
      0,
      Math.cos(dir.angle) * stepDistance * 0.66,
      
      Math.sin(dir.angle) * stepDistance * 1.0,
      0,
      Math.cos(dir.angle) * stepDistance * 1.0,
    ]
    
    // Create quaternions for smooth rotation
    const q0 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dir.angle)
    const qArray = [
      q0.x, q0.y, q0.z, q0.w,
      q0.x, q0.y, q0.z, q0.w,
      q0.x, q0.y, q0.z, q0.w,
      q0.x, q0.y, q0.z, q0.w,
    ]
    
    clips.push(
      new THREE.AnimationClip(dir.name as any, duration, [
        new THREE.VectorKeyframeTrack(
          '.position',
          times,
          positions,
          THREE.InterpolateSmooth
        ),
        new THREE.QuaternionKeyframeTrack(
          '.quaternion',
          times,
          qArray,
          THREE.InterpolateLinear
        ),
      ])
    )
  })

  // Wave animation - hand goes up and down
  clips.push(
    new THREE.AnimationClip('wave', 1.2, [
      // For now, wave is just the character's idle state with no position change
      // The actual wave would be implemented via bone animations in the full rig
      new THREE.NumberKeyframeTrack(
        '.position[y]',
        [0, 0.3, 0.6, 0.9, 1.2],
        [0, 0, 0, 0, 0],
        THREE.InterpolateSmooth
      ),
      new THREE.NumberKeyframeTrack(
        '.quaternion[x]',
        [0, 0.3, 0.6, 0.9, 1.2],
        [0, 0.2, 0.3, 0.2, 0],
        THREE.InterpolateSmooth
      ),
    ])
  )

  // Sit animation - crouch down
  clips.push(
    new THREE.AnimationClip('sit', 1.5, [
      new THREE.VectorKeyframeTrack(
        '.position',
        [0, 1.5],
        [0, 0, 0, 0, -0.4, 0],
        THREE.InterpolateSmooth
      ),
      new THREE.QuaternionKeyframeTrack(
        '.quaternion',
        [0, 1.5],
        [0, 0, 0, 1, 0.3, 0, 0, 0.9553],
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
    transitionDuration: 0.4,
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
