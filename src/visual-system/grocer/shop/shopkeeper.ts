import * as THREE from 'three'
import {
  CHARACTER_PROFILES,
  createApronGeometries,
  createCollarGeometry,
  createEarGeometry,
  createEyebrowGeometry,
  createGlassesGeometries,
  createHandGeometry,
  createHemBandGeometry,
  createNeckGeometry,
  createNoseGeometry,
  createPelvisGeometry,
  createSculptedHeadGeometry,
  createSleeveSegmentGeometry,
  createSmileGeometry,
  createSneakerGeometries,
  createSweaterTorsoGeometry,
  createTrouserSegmentGeometry,
} from '../../characters/character-geometry'
import { hairShell } from '../../characters/character-hair'
import {
  evaluateCharacterPose,
  getRestPose,
  lerpPose,
  type AnimationState,
  type CharacterPose,
} from '../../characters/character-animations'

export interface GrocerShopkeeperRig {
  group: THREE.Group
  triggerReaction: (state: AnimationState, durationSeconds: number) => void
  update: (
    dt: number,
    elapsed: number,
    options: {
      playerPos: THREE.Vector3
      nearCounter: boolean
      confirming: boolean
      lookingAtClerk: boolean
    },
  ) => void
}

function makeMat(color: string, roughness = 0.78, metalness = 0.04) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

function makeMesh(geo: THREE.BufferGeometry, mat: THREE.Material, pos?: [number, number, number]) {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = true
  m.receiveShadow = true
  if (pos) m.position.set(pos[0], pos[1], pos[2])
  return m
}

/**
 * Builds an articulated 3D visual-system character (Leo with grocer apron) for the
 * imperative Grocer scene, driven by `evaluateCharacterPose` and reactive behaviors.
 */
export function buildGrocerShopkeeper(): GrocerShopkeeperRig {
  // Use Leo (round glasses, tousled brown hair, olive sweater) with a grocer apron
  const profile = CHARACTER_PROFILES.find(p => p.id === 'man-glasses') ?? CHARACTER_PROFILES[1]
  const pal = profile.palette

  const skinMat = makeMat(pal.skin, 0.65, 0.02)
  const hairMat = makeMat(pal.hair, 0.72, 0.05)
  const browMat = makeMat(pal.eyebrows, 0.75, 0.02)
  // Crisp store clerk outfit: cream collared shirt, forest-green grocer apron, khaki trousers
  const topMat = makeMat('#fbf5e8', 0.82, 0.02)
  const accentMat = makeMat('#e9dfc9', 0.82, 0.02)
  const bottomMat = makeMat('#8d7355', 0.85, 0.02)
  const shoeMat = makeMat(pal.shoes, 0.7, 0.04)
  const soleMat = makeMat(pal.shoeSole, 0.85, 0.02)
  const apronMat = makeMat('#3d6b35', 0.84, 0.02)
  const apronDarkMat = makeMat('#2e5227', 0.84, 0.02)
  const badgeMat = makeMat('#f2c85b', 0.35, 0.45)
  const frameMat = makeMat(pal.accessoryDark, 0.35, 0.35)
  const eyeMat = makeMat('#241812', 0.2, 0.08)
  const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  const mouthMat = makeMat(pal.mouth ?? '#b85c54', 0.55, 0.02)
  const blushMat = new THREE.MeshBasicMaterial({ color: '#f29a86', transparent: true, opacity: 0.45, depthWrite: false })

  const group = new THREE.Group()
  group.name = 'Shopkeeper (Leo)'

  const pelvis = new THREE.Group()
  pelvis.position.set(0, 0.605, 0)
  pelvis.scale.set(profile.bodyScale, 1, profile.bodyScale)
  pelvis.add(makeMesh(createPelvisGeometry(), bottomMat))
  group.add(pelvis)

  // Legs
  const thighGeo = createTrouserSegmentGeometry(0.185, 0.095, 0.088, 0.08, 0.075)
  const shinGeo = createTrouserSegmentGeometry(0.295, 0.078, 0.074, 0.068, 0.064)
  const sneaker = createSneakerGeometries()
  for (const side of [1, -1] as const) {
    const hip = new THREE.Group()
    hip.position.set(side * 0.108, -0.095, 0)
    hip.add(makeMesh(thighGeo, bottomMat))
    const knee = new THREE.Group()
    knee.position.set(0, -0.205, 0)
    knee.add(makeMesh(shinGeo, bottomMat))
    const ankle = new THREE.Group()
    ankle.position.set(0, -0.305, 0.006)
    ankle.rotation.set(0, side * 0.07, 0)
    ankle.add(
      makeMesh(sneaker.sole, soleMat),
      makeMesh(sneaker.upper, shoeMat),
      makeMesh(sneaker.collar, shoeMat),
      makeMesh(sneaker.laces, soleMat),
    )
    knee.add(ankle)
    hip.add(knee)
    pelvis.add(hip)
  }

  // Torso
  const torso = new THREE.Group()
  torso.position.set(0, -0.095, 0)
  torso.add(
    makeMesh(createSweaterTorsoGeometry(), topMat),
    makeMesh(createHemBandGeometry(), topMat),
    makeMesh(createCollarGeometry(), accentMat, [0, 0.518, 0.004]),
    makeMesh(createNeckGeometry(), skinMat, [0, 0.500, 0.002]),
  )

  // Grocer apron + clerk name badge
  const apron = createApronGeometries()
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.036, 0.012), badgeMat)
  badge.position.set(0.08, 0.34, 0.145)
  torso.add(
    makeMesh(apron.bibAndSkirt, apronMat),
    makeMesh(apron.waistBand, apronDarkMat),
    makeMesh(apron.neckLoop, apronDarkMat),
    ...apron.bowLoops.map(geo => makeMesh(geo, apronDarkMat)),
    badge,
  )

  // Arms (topR, botR, length)
  const upperSleeveGeo = createSleeveSegmentGeometry(0.068, 0.056, 0.205, { shoulderDome: true })
  const forearmSleeveGeo = createSleeveSegmentGeometry(0.054, 0.044, 0.185, { elbowBottomDome: true, wristCuff: true })
  const buildArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group()
    shoulder.position.set(side * 0.168, 0.415, -0.004)
    shoulder.add(makeMesh(upperSleeveGeo, topMat))
    const elbow = new THREE.Group()
    elbow.position.set(0, -0.205, 0)
    elbow.add(makeMesh(forearmSleeveGeo, topMat))
    const hand = createHandGeometry(side)
    const handGroup = new THREE.Group()
    handGroup.position.set(0, -0.186, 0.002)
    handGroup.scale.setScalar(1.15)
    handGroup.add(makeMesh(hand.palm, skinMat), makeMesh(hand.thumb, skinMat))
    elbow.add(handGroup)
    shoulder.add(elbow)
    torso.add(shoulder)
    return { shoulder, elbow }
  }
  const leftArm = buildArm(1)
  const rightArm = buildArm(-1)

  // Head
  const head = new THREE.Group()
  head.position.set(0, 0.625, 0.008)
  head.scale.setScalar(profile.headScale)
  head.add(
    makeMesh(createSculptedHeadGeometry(), skinMat),
    makeMesh(createNoseGeometry(), skinMat, [0, -0.012, 0.182]),
    makeMesh(createEarGeometry(1), skinMat, [0.182, -0.015, 0.0]),
    makeMesh(createEarGeometry(-1), skinMat, [-0.182, -0.015, 0.0]),
    makeMesh(hairShell(profile.hair), hairMat),
    makeMesh(createEyebrowGeometry(1), browMat, [0.064, 0.048, 0.168]),
    makeMesh(createEyebrowGeometry(-1), browMat, [-0.064, 0.048, 0.168]),
  )

  // Eyes, highlights, cheeks, smile
  const eyeGeo = new THREE.SphereGeometry(0.017, 12, 10)
  const hlGeo = new THREE.SphereGeometry(0.0055, 8, 6)
  const cheekGeo = new THREE.SphereGeometry(0.026, 10, 8)
  for (const side of [1, -1] as const) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat)
    eye.scale.set(0.95, 1.15, 0.55)
    eye.position.set(side * 0.064, 0.008, 0.173)
    const hl = new THREE.Mesh(hlGeo, whiteMat)
    hl.position.set(side * 0.064 - 0.005, 0.014, 0.183)
    const cheek = new THREE.Mesh(cheekGeo, blushMat)
    cheek.scale.set(1.2, 0.72, 0.3)
    cheek.position.set(side * 0.105, -0.032, 0.156)
    head.add(eye, hl, cheek)
  }
  const smile = makeMesh(createSmileGeometry(), mouthMat, [0, -0.056, 0.172])
  head.add(smile)

  // Round glasses
  const glasses = createGlassesGeometries(false)
  const glassesGroup = new THREE.Group()
  glassesGroup.position.set(0, 0.008, 0.012)
  glassesGroup.add(...glasses.frames.map(geo => makeMesh(geo, frameMat)))
  head.add(glassesGroup)

  torso.add(head)
  pelvis.add(torso)

  // Animation & reactive behavior state
  const currentPose: CharacterPose = getRestPose()
  let reactionState: AnimationState | null = null
  let reactionRemaining = 0
  let waveCooldown = 0
  let wasNearCounter = false
  const clerkWorld = new THREE.Vector3()

  const triggerReaction = (state: AnimationState, durationSeconds: number) => {
    reactionState = state
    reactionRemaining = Math.max(reactionRemaining, durationSeconds)
  }

  const update: GrocerShopkeeperRig['update'] = (dt, elapsed, { playerPos, nearCounter, confirming, lookingAtClerk }) => {
    if (waveCooldown > 0) waveCooldown = Math.max(0, waveCooldown - dt)
    if (reactionRemaining > 0) {
      reactionRemaining -= dt
      if (reactionRemaining <= 0) reactionState = null
    }

    // Greet the player with a warm wave when they walk up to the counter or look at the shopkeeper
    if (nearCounter && !wasNearCounter && !reactionState) {
      triggerReaction('wave', 2.4)
      waveCooldown = 6
    } else if (lookingAtClerk && waveCooldown <= 0 && !reactionState && !confirming) {
      triggerReaction('wave', 2.2)
      waveCooldown = 8
    }
    wasNearCounter = nearCounter

    const activeState: AnimationState = reactionState ?? (confirming ? 'talk' : 'idle')
    const target = evaluateCharacterPose(activeState, elapsed, 's')

    // Subtle head tracking toward the player so the shopkeeper feels alive and attentive
    group.getWorldPosition(clerkWorld)
    const dx = playerPos.x - clerkWorld.x
    const dz = playerPos.z - clerkWorld.z
    const lookYaw = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.5, dz)), -0.65, 0.65)
    target.headYaw += lookYaw * 0.65

    const alpha = 1 - Math.exp(-8.5 * Math.min(dt, 0.05))
    lerpPose(currentPose, target, alpha)

    pelvis.position.y = 0.605 + currentPose.rootY
    pelvis.rotation.x = currentPose.pelvisPitch
    torso.rotation.set(currentPose.torsoPitch, currentPose.torsoYaw, currentPose.torsoRoll)
    head.rotation.set(currentPose.headPitch, currentPose.headYaw, currentPose.headRoll)
    leftArm.shoulder.rotation.set(currentPose.leftShoulderX, 0, currentPose.leftShoulderZ)
    leftArm.elbow.rotation.set(currentPose.leftElbowX, 0, currentPose.leftElbowZ)
    rightArm.shoulder.rotation.set(currentPose.rightShoulderX, 0, currentPose.rightShoulderZ)
    rightArm.elbow.rotation.set(currentPose.rightElbowX, 0, currentPose.rightElbowZ)
  }

  return { group, triggerReaction, update }
}
