import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import {
  createApronGeometries,
  createBackpackGeometries,
  createBunHairGeometries,
  createCardiganButtonPositions,
  createHemBandGeometry,
  createToteGeometries,
  createCollarGeometry,
  createCrossbodyBagGeometries,
  createCrossbodyStrapGeometry,
  createEarGeometry,
  createEyebrowGeometry,
  createGlassesGeometries,
  createHandGeometry,
  createHoodieBangsGeometry,
  createHoodieDetailsGeometries,
  createNeckGeometry,
  createNoseGeometry,
  createOpenJacketPanelGeometry,
  createPelvisGeometry,
  createSculptedBeardGeometry,
  createSculptedHeadGeometry,
  createSleeveSegmentGeometry,
  createSmileGeometry,
  createSneakerGeometries,
  createSweaterTorsoGeometry,
  createTrouserSegmentGeometry,
  type CharacterProfile,
} from './character-geometry'
import { CharacterPaletteContext, knitTexture, Mat, useCharacterLook } from './character-look'
import { createFrontLockGeometry, createHairFallGeometry, createHairShellGeometry, hairShell } from './character-hair'
import {
  evaluateCharacterPose,
  expressionFor,
  getRestPose,
  lerpPose,
  type AnimationState,
  type Direction8,
} from './character-animations'

export interface CharacterProps {
  profile: CharacterProfile
  position?: [number, number, number]
  rotationY?: number
  animationState?: AnimationState
  direction?: Direction8
  staticPose?: boolean
  scale?: number
  /** Walk cadence multiplier for faster movers */
  pace?: number
  drinkGrip?: { left: React.RefObject<THREE.Group | null>; right: React.RefObject<THREE.Group | null>; reach: number; lift: number }
}

// Memoized shared geometry cache so multiple characters/turnaround views reuse GPU buffers
let sharedGeomCache: {
  head: THREE.BufferGeometry
  nose: THREE.BufferGeometry
  earL: THREE.BufferGeometry
  earR: THREE.BufferGeometry
  browL: THREE.BufferGeometry
  browR: THREE.BufferGeometry
  smile: THREE.BufferGeometry
  neck: THREE.BufferGeometry
  torso: THREE.BufferGeometry
  collar: THREE.BufferGeometry
  pelvis: THREE.BufferGeometry
  thigh: THREE.BufferGeometry
  shin: THREE.BufferGeometry
  upperSleeve: THREE.BufferGeometry
  forearmSleeve: THREE.BufferGeometry
  bareForearm: THREE.BufferGeometry
  handL: { palm: THREE.BufferGeometry; thumb: THREE.BufferGeometry }
  handR: { palm: THREE.BufferGeometry; thumb: THREE.BufferGeometry }
  sneaker: { sole: THREE.BufferGeometry; upper: THREE.BufferGeometry; collar: THREE.BufferGeometry; laces: THREE.BufferGeometry }
  hood: THREE.BufferGeometry
  hemBand: THREE.BufferGeometry
  tote: { body: THREE.BufferGeometry; strap: THREE.BufferGeometry }
  buttons: THREE.Vector3[]
  button: THREE.BufferGeometry
  hairFall: Map<number, THREE.BufferGeometry>
  frontLocks: Map<number, [THREE.BufferGeometry, THREE.BufferGeometry]>
  blush: THREE.BufferGeometry
  catchlight: THREE.BufferGeometry
  hoodieBangs: THREE.BufferGeometry
  hoodieDetails: { pocket: THREE.BufferGeometry; stringL: THREE.BufferGeometry; stringR: THREE.BufferGeometry }
  beard: { chinBeard: THREE.BufferGeometry; mustache: THREE.BufferGeometry; sideburnL: THREE.BufferGeometry; sideburnR: THREE.BufferGeometry }
  jacketPanelL: THREE.BufferGeometry
  jacketPanelR: THREE.BufferGeometry
  jacketShirtPatch: THREE.BufferGeometry
  bunHair: { cap: THREE.BufferGeometry; bun: THREE.BufferGeometry; tie: THREE.BufferGeometry }
  apron: { bibAndSkirt: THREE.BufferGeometry; waistBand: THREE.BufferGeometry; neckLoop: THREE.BufferGeometry; bowLoops: THREE.BufferGeometry[] }
  crossbodyBag: { body: THREE.BufferGeometry; flap: THREE.BufferGeometry }
  crossbodyStrap: THREE.BufferGeometry
  glasses: { frames: THREE.BufferGeometry[]; lenses: THREE.BufferGeometry[] }
  sunglasses: { frames: THREE.BufferGeometry[]; lenses: THREE.BufferGeometry[] }
  backpack: { body: THREE.BufferGeometry; pocket: THREE.BufferGeometry; straps: THREE.BufferGeometry[] }
  eye: THREE.BufferGeometry
  ankleBridge: THREE.BufferGeometry
} | null = null

function getSharedGeometries() {
  if (sharedGeomCache) return sharedGeomCache
  // Undershirt visible between open fronts; stops above the hem so it never pokes out below
  const shirtPatch = new THREE.CylinderGeometry(0.088, 0.084, 0.36, 18, 1, true, -0.58, 1.16)
  shirtPatch.translate(0, 0.31, 0.082)
  sharedGeomCache = {
    head: createSculptedHeadGeometry(),
    nose: createNoseGeometry(),
    earL: createEarGeometry(1),
    earR: createEarGeometry(-1),
    browL: createEyebrowGeometry(1),
    browR: createEyebrowGeometry(-1),
    smile: createSmileGeometry(0.044, 0.010),
    neck: createNeckGeometry(0.125),
    torso: createSweaterTorsoGeometry({ height: 0.525 }),
    collar: createCollarGeometry(0.086, 0.014),
    pelvis: createPelvisGeometry(0.194, 0.132, 0.155),
    thigh: createTrouserSegmentGeometry(0.094, 0.104, 0.088, 0.094, 0.205, { isUpper: true }),
    shin: createTrouserSegmentGeometry(0.088, 0.094, 0.082, 0.088, 0.218, { hasCuff: true }),
    upperSleeve: createSleeveSegmentGeometry(0.066, 0.061, 0.205, { shoulderDome: true, elbowBottomDome: true }),
    forearmSleeve: createSleeveSegmentGeometry(0.061, 0.054, 0.200, { wristCuff: true }),
    bareForearm: createSleeveSegmentGeometry(0.050, 0.040, 0.200, {}),
    handL: createHandGeometry(1),
    handR: createHandGeometry(-1),
    sneaker: createSneakerGeometries(),
    // A soft hood shell: the hair shell maths with a face-shaped opening and a thick rolled edge
    hood: createHairShellGeometry({ front: 0.6, side: -0.98, back: -1, thickness: 0.03, crown: 0.01, sides: 0.012, drape: 0.06, rim: 0.022 }),
    hemBand: createHemBandGeometry(),
    tote: createToteGeometries(),
    buttons: createCardiganButtonPositions(),
    button: new THREE.SphereGeometry(0.012, 12, 8).scale(1, 1, 0.5),
    hairFall: new Map(),
    frontLocks: new Map(),
    blush: new THREE.SphereGeometry(0.028, 16, 10).scale(1.25, 0.7, 0.25),
    catchlight: new THREE.SphereGeometry(0.0055, 10, 8),
    hoodieBangs: createHoodieBangsGeometry(),
    hoodieDetails: createHoodieDetailsGeometries(),
    beard: createSculptedBeardGeometry(),
    jacketPanelL: createOpenJacketPanelGeometry(1),
    jacketPanelR: createOpenJacketPanelGeometry(-1),
    jacketShirtPatch: shirtPatch,
    bunHair: createBunHairGeometries(),
    apron: createApronGeometries(),
    crossbodyBag: createCrossbodyBagGeometries(),
    crossbodyStrap: createCrossbodyStrapGeometry(),
    glasses: createGlassesGeometries(false),
    sunglasses: createGlassesGeometries(true),
    backpack: createBackpackGeometries(),
    eye: new THREE.SphereGeometry(0.0175, 18, 14),
    ankleBridge: new THREE.CylinderGeometry(0.048, 0.052, 0.08, 20),
  }
  return sharedGeomCache
}

export function Character({
  profile,
  position = [0, 0, 0],
  rotationY = 0,
  animationState = 'idle',
  direction = 's',
  staticPose = false,
  scale = 1,
  pace = 1,
  drinkGrip,
}: CharacterProps) {
  const geom = useMemo(() => getSharedGeometries(), [])

  const rootRef = useRef<THREE.Group>(null)
  const pelvisRef = useRef<THREE.Group>(null)
  const torsoRef = useRef<THREE.Group>(null)
  const headRef = useRef<THREE.Group>(null)
  const leftShoulderRef = useRef<THREE.Group>(null)
  const leftElbowRef = useRef<THREE.Group>(null)
  const rightShoulderRef = useRef<THREE.Group>(null)
  const rightElbowRef = useRef<THREE.Group>(null)
  const leftHipRef = useRef<THREE.Group>(null)
  const leftKneeRef = useRef<THREE.Group>(null)
  const leftAnkleRef = useRef<THREE.Group>(null)
  const rightHipRef = useRef<THREE.Group>(null)
  const rightKneeRef = useRef<THREE.Group>(null)
  const rightAnkleRef = useRef<THREE.Group>(null)

  const currentPoseRef = useRef(getRestPose())

  const elder = profile.age === 'elder'

  useFrame(({ clock }, dt) => {
    // Elders move at a gentler pace and carry a slight forward lean
    const target = evaluateCharacterPose(animationState, clock.elapsedTime * (elder ? 0.82 : 1), direction, staticPose, pace)
    if (elder) {
      target.torsoPitch += 0.07
      target.headPitch -= 0.05
    }
    if (drinkGrip && drinkGrip.reach > 0) {
      const { reach, lift } = drinkGrip
      target.torsoPitch += reach * (0.22 - lift * 0.19)
      target.headPitch += reach * (0.18 - lift * 0.26)
      target.headRoll += Math.sin(lift * Math.PI) * 0.08
      for (const side of ['left', 'right'] as const) {
        const sign = side === 'left' ? 1 : -1
        const blend = (from: number, to: number) => THREE.MathUtils.lerp(from, to, reach)
        target[`${side}ShoulderX`] = blend(target[`${side}ShoulderX`], -1.29 + lift * 0.48)
        target[`${side}ShoulderZ`] = blend(target[`${side}ShoulderZ`], -sign * 0.025)
        target[`${side}ElbowX`] = blend(target[`${side}ElbowX`], -0.38 - lift * 1.23)
        target[`${side}ElbowZ`] = blend(target[`${side}ElbowZ`], -sign * 0.045)
      }
    }
    const alpha = staticPose ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 12)
    lerpPose(currentPoseRef.current, target, alpha)
    const p = currentPoseRef.current

    if (rootRef.current) {
      rootRef.current.rotation.y = rotationY + p.rootYaw
    }
    if (pelvisRef.current) {
      pelvisRef.current.position.y = 0.605 + p.rootY
      pelvisRef.current.rotation.x = p.pelvisPitch
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.set(p.torsoPitch, p.torsoYaw, p.torsoRoll)
    }
    if (headRef.current) {
      headRef.current.rotation.set(p.headPitch, p.headYaw, p.headRoll)
    }
    if (leftShoulderRef.current) {
      leftShoulderRef.current.rotation.set(p.leftShoulderX, 0, p.leftShoulderZ)
    }
    if (leftElbowRef.current) {
      leftElbowRef.current.rotation.set(p.leftElbowX, 0, p.leftElbowZ)
    }
    if (rightShoulderRef.current) {
      rightShoulderRef.current.rotation.set(p.rightShoulderX, 0, p.rightShoulderZ)
    }
    if (rightElbowRef.current) {
      rightElbowRef.current.rotation.set(p.rightElbowX, 0, p.rightElbowZ)
    }
    if (leftHipRef.current) {
      leftHipRef.current.rotation.x = p.leftHipX
    }
    if (leftKneeRef.current) {
      leftKneeRef.current.rotation.x = p.leftKneeX
    }
    if (leftAnkleRef.current) {
      leftAnkleRef.current.rotation.x = p.leftAnkleX
    }
    if (rightHipRef.current) {
      rightHipRef.current.rotation.x = p.rightHipX
    }
    if (rightKneeRef.current) {
      rightKneeRef.current.rotation.x = p.rightKneeX
    }
    if (rightAnkleRef.current) {
      rightAnkleRef.current.rotation.x = p.rightAnkleX
    }
  }, drinkGrip ? -1 : 0)

  const expression = expressionFor(animationState)
  const browLift = expression === 'beam' ? 0.056 : expression === 'puzzled' ? 0.058 : 0.048
  const headS = profile.headScale
  const bodyS = profile.bodyScale
  const look = useCharacterLook()
  const pal = profile.palette
  const top = profile.top
  const bareArms = top === 'tee'
  const openFront = top === 'open-jacket' || top === 'cardigan'
  const knitMap = top === 'knit' && look === 'colour' ? knitTexture(pal.top, pal.topAccent) : null

  let hairFall: THREE.BufferGeometry | null = null
  let frontLocks: [THREE.BufferGeometry, THREE.BufferGeometry] | null = null
  if (profile.longHair) {
    const length = profile.longHair
    hairFall = geom.hairFall.get(length) ?? createHairFallGeometry(length)
    geom.hairFall.set(length, hairFall)
    frontLocks = geom.frontLocks.get(length) ?? [createFrontLockGeometry(1, length * 0.7), createFrontLockGeometry(-1, length * 0.7)]
    geom.frontLocks.set(length, frontLocks)
  }

  const leg = (side: 1 | -1, hipRef: typeof leftHipRef, kneeRef: typeof leftKneeRef, ankleRef: typeof leftAnkleRef) => (
    <group ref={hipRef} position={[side * 0.108, -0.095, 0]}>
      <mesh geometry={geom.thigh} castShadow receiveShadow>
        <Mat role="bottom" />
      </mesh>
      <group ref={kneeRef} position={[0, -0.205, 0]}>
        <mesh geometry={geom.shin} castShadow receiveShadow>
          <Mat role="bottom" />
        </mesh>
        <mesh geometry={geom.ankleBridge} position={[0, -0.21, -0.004]} castShadow receiveShadow>
          <Mat role="shoes" />
        </mesh>
        <group ref={ankleRef} position={[0, -0.305, 0.006]} rotation={[0, side * 0.07, 0]}>
          <mesh geometry={geom.sneaker.sole} castShadow receiveShadow>
            <Mat role="shoeSole" />
          </mesh>
          <mesh geometry={geom.sneaker.upper} castShadow receiveShadow>
            <Mat role="shoes" />
          </mesh>
          <mesh geometry={geom.sneaker.collar} castShadow receiveShadow>
            <Mat role="shoes" />
          </mesh>
          <mesh geometry={geom.sneaker.laces} castShadow receiveShadow>
            <Mat role="shoeSole" />
          </mesh>
        </group>
      </group>
    </group>
  )

  const arm = (side: 1 | -1, shoulderRef: typeof leftShoulderRef, elbowRef: typeof leftElbowRef) => {
    const hand = side > 0 ? geom.handL : geom.handR
    return (
      <group ref={shoulderRef} position={[side * 0.168, 0.415, -0.004]} rotation={[0.02, 0, side * 0.38]}>
        <mesh geometry={geom.upperSleeve} castShadow receiveShadow>
          <Mat role="top" />
        </mesh>
        <group ref={elbowRef} position={[0, -0.205, 0]} rotation={[-0.05, 0, -side * 0.08]}>
          <mesh geometry={bareArms ? geom.bareForearm : geom.forearmSleeve} castShadow receiveShadow>
            <Mat role={bareArms ? 'skin' : 'top'} />
          </mesh>
          <group ref={side === -1 ? drinkGrip?.right : drinkGrip?.left} position={[0, -0.186, 0.002]} scale={1.15}>
            <mesh geometry={hand.palm} castShadow receiveShadow>
              <Mat role="skin" />
            </mesh>
            <mesh geometry={hand.thumb} castShadow receiveShadow>
              <Mat role="skin" />
            </mesh>
          </group>
        </group>
      </group>
    )
  }

  if (new URLSearchParams(location.search).has('nochars')) return null
  return (
    <CharacterPaletteContext.Provider value={pal}>
      <group ref={rootRef} position={position} rotation={[0, rotationY, 0]} scale={scale * (profile.height ?? 1)}>
        <group ref={pelvisRef} position={[0, 0.605, 0]} scale={[bodyS, 1, bodyS]}>
          <mesh geometry={geom.pelvis} castShadow receiveShadow>
            <Mat role="bottom" />
          </mesh>
          {leg(1, leftHipRef, leftKneeRef, leftAnkleRef)}
          {leg(-1, rightHipRef, rightKneeRef, rightAnkleRef)}

          <group ref={torsoRef} position={[0, -0.095, 0]}>
            <mesh geometry={geom.torso} castShadow receiveShadow>
              {knitMap ? <Mat role="top" map={knitMap} color="#ffffff" /> : <Mat role="top" />}
            </mesh>
            {(top === 'sweater' || top === 'hoodie' || top === 'knit') && (
              <mesh geometry={geom.hemBand} castShadow receiveShadow>
                <Mat role={top === 'knit' ? 'topAccent' : 'top'} />
              </mesh>
            )}
            <mesh geometry={geom.collar} position={[0, 0.518, 0.004]} castShadow receiveShadow>
              <Mat role="topAccent" />
            </mesh>
            <mesh geometry={geom.neck} position={[0, 0.500, 0.002]} castShadow receiveShadow>
              <Mat role="skin" />
            </mesh>

            {profile.bag === 'crossbody' && (
              <group>
                <mesh geometry={geom.crossbodyStrap} castShadow receiveShadow>
                  <Mat role="accessory" />
                </mesh>
                <group position={[-0.214, 0.058, 0.034]} rotation={[0.04, -0.78, -0.08]}>
                  <mesh geometry={geom.crossbodyBag.body} castShadow receiveShadow>
                    <Mat role="accessory" />
                  </mesh>
                  <mesh geometry={geom.crossbodyBag.flap} castShadow receiveShadow>
                    <Mat role="accessoryDark" />
                  </mesh>
                </group>
              </group>
            )}

            {profile.bag === 'backpack' && (
              <group>
                <group position={[0, 0.285, -0.195]}>
                  <mesh geometry={geom.backpack.body} castShadow receiveShadow>
                    <Mat role="accessory" />
                  </mesh>
                  <mesh geometry={geom.backpack.pocket} castShadow receiveShadow>
                    <Mat role="accessoryDark" />
                  </mesh>
                </group>
                {/* Straps sit a little proud of the softer sweater so they never sink into it */}
                {geom.backpack.straps.map((strap, idx) => (
                  <mesh key={idx} geometry={strap} scale={[1.07, 1, 1.12]} castShadow receiveShadow>
                    <Mat role="accessory" />
                  </mesh>
                ))}
              </group>
            )}

            {profile.bag === 'tote' && (
              <group>
                <mesh geometry={geom.tote.strap} castShadow>
                  <Mat role="accessoryDark" />
                </mesh>
                <mesh geometry={geom.tote.body} position={[0.235, 0.02, 0]} rotation={[0, Math.PI / 2 - 0.15, 0.05]} castShadow receiveShadow>
                  <Mat role="accessory" />
                </mesh>
              </group>
            )}

            {top === 'hoodie' && (
              <group>
                <mesh geometry={geom.hoodieDetails.pocket} position={[0, 0.135, 0.160]} castShadow receiveShadow>
                  <Mat role="top" />
                </mesh>
                <mesh geometry={geom.hoodieDetails.stringL} castShadow>
                  <Mat role="topAccent" />
                </mesh>
                <mesh geometry={geom.hoodieDetails.stringR} castShadow>
                  <Mat role="topAccent" />
                </mesh>
              </group>
            )}

            {openFront && (
              <group>
                <mesh geometry={geom.jacketShirtPatch} castShadow receiveShadow>
                  <Mat role="topAccent" side={THREE.DoubleSide} />
                </mesh>
                <mesh geometry={geom.jacketPanelL} castShadow receiveShadow>
                  <Mat role="top" />
                </mesh>
                <mesh geometry={geom.jacketPanelR} castShadow receiveShadow>
                  <Mat role="top" />
                </mesh>
                {top === 'cardigan' && geom.buttons.map((at, idx) => (
                  <mesh key={idx} geometry={geom.button} position={at} rotation={[0, 1.2 - Math.PI / 2, 0]}>
                    <Mat role="accessory" />
                  </mesh>
                ))}
              </group>
            )}

            {profile.apron && (
              <group>
                <mesh geometry={geom.apron.bibAndSkirt} castShadow receiveShadow>
                  <Mat role="accessory" side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} />
                </mesh>
                <mesh geometry={geom.apron.waistBand} castShadow receiveShadow>
                  <Mat role="accessory" />
                </mesh>
                <mesh geometry={geom.apron.neckLoop} castShadow receiveShadow>
                  <Mat role="accessory" />
                </mesh>
                {geom.apron.bowLoops.map((loop, idx) => (
                  <mesh key={idx} geometry={loop} castShadow receiveShadow>
                    <Mat role="accessory" />
                  </mesh>
                ))}
              </group>
            )}

            {hairFall && (
              <mesh geometry={hairFall} position={[0, 0.728, 0.004]} castShadow receiveShadow>
                <Mat role="hair" />
              </mesh>
            )}

            {arm(1, leftShoulderRef, leftElbowRef)}
            {arm(-1, rightShoulderRef, rightElbowRef)}

            <group ref={headRef} position={[0, 0.728, 0.004]} scale={headS / bodyS}>
              <mesh geometry={geom.head} castShadow receiveShadow>
                <Mat role="skin" />
              </mesh>

              {!profile.hood && (
                <>
                  <mesh geometry={geom.earL} position={[0.180, -0.018, -0.002]} scale={1.15} castShadow receiveShadow>
                    <Mat role="skin" />
                  </mesh>
                  <mesh geometry={geom.earR} position={[-0.180, -0.018, -0.002]} scale={1.15} castShadow receiveShadow>
                    <Mat role="skin" />
                  </mesh>
                </>
              )}

              <mesh geometry={geom.nose} position={[0, -0.022, 0.184]} scale={[0.72, 0.76, 0.85]} castShadow receiveShadow>
                <Mat role="skin" />
              </mesh>

              {/* Eyes with a tiny catchlight, which is most of what makes a figurine look alive */}
              {[1, -1].map(side => (
                <group key={side} position={[side * 0.057, -0.002, 0.169]}>
                  <mesh geometry={geom.eye} scale={[0.98, 1.14, 0.75]}>
                    <Mat role="eyes" />
                  </mesh>
                  <mesh geometry={geom.catchlight} position={[side * 0.004 + 0.004, 0.007, 0.012]}>
                    <Mat role="highlight" emissive="#ffffff" emissiveIntensity={0.6} />
                  </mesh>
                </group>
              ))}

              {[1, -1].map(side => (
                <mesh key={side} geometry={geom.blush} position={[side * 0.098, -0.046, 0.154]} rotation={[0, side * 0.55, 0]}>
                  <Mat role="blush" transparent opacity={look === 'colour' ? 0.42 : 0} depthWrite={false} />
                </mesh>
              ))}

              <mesh geometry={geom.browL} position={[0, browLift, 0.165]} rotation={[0, 0, expression === 'frown' ? -0.18 : expression === 'puzzled' ? 0.12 : 0]} scale={[1, elder ? 1.25 : 1.1, 1]}>
                <Mat role="eyebrows" />
              </mesh>
              <mesh geometry={geom.browR} position={[0, expression === 'puzzled' ? 0.048 : browLift, 0.165]} rotation={[0, 0, expression === 'frown' ? 0.18 : 0]} scale={[1, elder ? 1.25 : 1.1, 1]}>
                <Mat role="eyebrows" />
              </mesh>

              {/* The mouth flips into a frown or rounds into a puzzled "o" with the expression */}
              <mesh
                geometry={expression === 'puzzled' ? geom.eye : geom.smile}
                position={[0, expression === 'frown' ? -0.068 : -0.060, expression === 'puzzled' ? 0.168 : 0.174]}
                rotation={[0, 0, expression === 'frown' ? Math.PI : 0]}
                scale={expression === 'puzzled' ? [0.6, 0.75, 0.5] : expression === 'beam' ? [1.12, 1.35, 1] : [0.88, 0.92, 0.92]}
              >
                <Mat role={expression === 'puzzled' ? 'eyes' : 'mouth'} />
              </mesh>

              {profile.hood ? (
                <group>
                  <mesh geometry={geom.hood} castShadow receiveShadow>
                    <Mat role="top" />
                  </mesh>
                  {/* Where the hood gathers into the neckline */}
                  <mesh geometry={geom.collar} position={[0, -0.21, -0.02]} scale={[1.75, 2.2, 1.7]} castShadow receiveShadow>
                    <Mat role="top" />
                  </mesh>
                  <mesh geometry={geom.hoodieBangs} castShadow receiveShadow>
                    <Mat role="hair" />
                  </mesh>
                </group>
              ) : (
                <mesh geometry={hairShell(profile.hair)} castShadow receiveShadow>
                  <Mat role="hair" />
                </mesh>
              )}
              {frontLocks?.map((lock, idx) => (
                <mesh key={idx} geometry={lock} castShadow receiveShadow>
                  <Mat role="hair" />
                </mesh>
              ))}
              {profile.bun && (
                <group rotation={profile.bun === 'side' ? [0.2, 0, -0.95] : [0, 0, 0]}>
                  <mesh geometry={geom.bunHair.bun} castShadow receiveShadow>
                    <Mat role="hair" />
                  </mesh>
                  <mesh geometry={geom.bunHair.tie} castShadow receiveShadow>
                    <Mat role="topAccent" />
                  </mesh>
                </group>
              )}
              {profile.beard && (
                <group>
                  {[geom.beard.chinBeard, geom.beard.mustache, geom.beard.sideburnL, geom.beard.sideburnR].map((g, idx) => (
                    <mesh key={idx} geometry={g} castShadow receiveShadow>
                      <Mat role="hair" />
                    </mesh>
                  ))}
                </group>
              )}

              {profile.glasses === 'round' && geom.glasses.frames.map((frame, idx) => (
                <mesh key={idx} geometry={frame} castShadow>
                  <Mat role="accessoryDark" />
                </mesh>
              ))}
              {profile.glasses === 'sun' && (
                <group>
                  {geom.sunglasses.frames.map((frame, idx) => (
                    <mesh key={idx} geometry={frame} castShadow>
                      <Mat role="accessory" />
                    </mesh>
                  ))}
                  {geom.sunglasses.lenses.map((lens, idx) => (
                    <mesh key={idx} geometry={lens}>
                      <Mat role="accessoryDark" />
                    </mesh>
                  ))}
                </group>
              )}
            </group>
          </group>
        </group>
      </group>
    </CharacterPaletteContext.Provider>
  )
}
