import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import {
  createApronGeometries,
  createBackpackGeometries,
  createBunHairGeometries,
  createCollarGeometry,
  createCrossbodyBagGeometries,
  createCrossbodyStrapGeometry,
  createEarGeometry,
  createEyebrowGeometry,
  createGlassesGeometries,
  createHandGeometry,
  createHoodieBangsGeometry,
  createHoodieDetailsGeometries,
  createHoodieHoodGeometry,
  createNeckGeometry,
  createNoseGeometry,
  createOpenJacketPanelGeometry,
  createPelvisGeometry,
  createSculptedBeardGeometry,
  createSculptedHeadGeometry,
  createShortTousledHairGeometry,
  createSleeveSegmentGeometry,
  createSmileGeometry,
  createSneakerGeometries,
  createSweaterTorsoGeometry,
  createTrouserSegmentGeometry,
  createWavyBobHairGeometry,
  type CharacterProfile,
} from './character-geometry'
import { CharacterIdContext, Mat } from './character-look'
import {
  evaluateCharacterPose,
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
  wavyBob: THREE.BufferGeometry
  shortTousled: THREE.BufferGeometry
  shortFuller: THREE.BufferGeometry
  hoodieHood: THREE.BufferGeometry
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
  const shirtPatch = new THREE.CylinderGeometry(0.088, 0.082, 0.44, 18, 1, true, -0.58, 1.16)
  shirtPatch.translate(0, 0.27, 0.082)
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
    wavyBob: createWavyBobHairGeometry(),
    shortTousled: createShortTousledHairGeometry(false),
    shortFuller: createShortTousledHairGeometry(true),
    hoodieHood: createHoodieHoodGeometry(),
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

  useFrame(({ clock }, dt) => {
    const target = evaluateCharacterPose(animationState, clock.elapsedTime, direction, staticPose)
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
  })

  const headS = profile.headScale
  const bodyS = profile.bodyScale

  return (
    <CharacterIdContext.Provider value={profile.id}>
      <group ref={rootRef} position={position} rotation={[0, rotationY, 0]} scale={scale}>
        {/* Pelvis root (y = 0.605 when standing) */}
        <group ref={pelvisRef} position={[0, 0.605, 0]} scale={[bodyS, 1, bodyS]}>
          {/* Continuous sculpted pelvis / upper trousers */}
          <mesh geometry={geom.pelvis} castShadow receiveShadow>
            <Mat role="bottom" />
          </mesh>

          {/* Left Leg (+X) */}
          <group ref={leftHipRef} position={[0.104, -0.095, 0]}>
            <mesh geometry={geom.thigh} castShadow receiveShadow>
              <Mat role="bottom" />
            </mesh>
            <group ref={leftKneeRef} position={[0, -0.205, 0]}>
              <mesh geometry={geom.shin} castShadow receiveShadow>
                <Mat role="bottom" />
              </mesh>
              <mesh geometry={geom.ankleBridge} position={[0, -0.21, -0.004]} castShadow receiveShadow>
                <Mat role="shoes" />
              </mesh>
              <group ref={leftAnkleRef} position={[0, -0.305, 0.006]} rotation={[0, 0.07, 0]}>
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

          {/* Right Leg (-X) */}
          <group ref={rightHipRef} position={[-0.104, -0.095, 0]}>
            <mesh geometry={geom.thigh} castShadow receiveShadow>
              <Mat role="bottom" />
            </mesh>
            <group ref={rightKneeRef} position={[0, -0.205, 0]}>
              <mesh geometry={geom.shin} castShadow receiveShadow>
                <Mat role="bottom" />
              </mesh>
              <mesh geometry={geom.ankleBridge} position={[0, -0.21, -0.004]} castShadow receiveShadow>
                <Mat role="shoes" />
              </mesh>
              <group ref={rightAnkleRef} position={[0, -0.305, 0.006]} rotation={[0, -0.07, 0]}>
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

          {/* Upper Torso (sweater) */}
          <group ref={torsoRef} position={[0, -0.095, 0]}>
            <mesh geometry={geom.torso} castShadow receiveShadow>
              <Mat role="top" />
            </mesh>
            {/* Subtle crewneck collar */}
            <mesh geometry={geom.collar} position={[0, 0.518, 0.004]} castShadow receiveShadow>
              <Mat role="topAccent" />
            </mesh>
            {/* Connected neck */}
            <mesh geometry={geom.neck} position={[0, 0.500, 0.002]} castShadow receiveShadow>
              <Mat role="skin" />
            </mesh>

            {/* Crossbody bag & continuous strap (Character 1) */}
            {profile.accessories === 'crossbody-bag' && (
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

            {/* Backpack & shoulder straps (Character 2) */}
            {profile.accessories === 'glasses-backpack' && (
              <group>
                <group position={[0, 0.285, -0.195]}>
                  <mesh geometry={geom.backpack.body} castShadow receiveShadow>
                    <Mat role="accessory" />
                  </mesh>
                  <mesh geometry={geom.backpack.pocket} castShadow receiveShadow>
                    <Mat role="accessory" />
                  </mesh>
                </group>
                {geom.backpack.straps.map((s, idx) => (
                  <mesh key={idx} geometry={s} castShadow receiveShadow>
                    <Mat role="accessory" />
                  </mesh>
                ))}
              </group>
            )}

            {/* Hoodie kangaroo pocket & drawstrings (Character 3) */}
            {profile.accessories === 'hoodie-strings' && (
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

            {/* Open jacket lapels & cream undershirt panel (Character 4) */}
            {profile.outfitType === 'open-jacket' && (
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
              </group>
            )}

            {/* Cozy apron with back bow (Character 5) */}
            {profile.accessories === 'apron' && (
              <group>
                <mesh geometry={geom.apron.bibAndSkirt} castShadow receiveShadow>
                  <Mat role="accessory" side={THREE.DoubleSide} />
                </mesh>
                <mesh geometry={geom.apron.waistBand} castShadow receiveShadow>
                  <Mat role="accessory" />
                </mesh>
                <mesh geometry={geom.apron.neckLoop} castShadow receiveShadow>
                  <Mat role="accessory" />
                </mesh>
                {geom.apron.bowLoops.map((b, idx) => (
                  <mesh key={idx} geometry={b} castShadow receiveShadow>
                    <Mat role="accessory" />
                  </mesh>
                ))}
              </group>
            )}

            {/* Left Arm (+X) */}
            <group ref={leftShoulderRef} position={[0.168, 0.415, -0.004]} rotation={[0.02, 0, 0.38]}>
              <mesh geometry={geom.upperSleeve} castShadow receiveShadow>
                <Mat role="top" />
              </mesh>
              <group ref={leftElbowRef} position={[0, -0.205, 0]} rotation={[-0.05, 0, -0.08]}>
                <mesh
                  geometry={profile.outfitType === 'tee-apron' ? geom.bareForearm : geom.forearmSleeve}
                  castShadow
                  receiveShadow
                >
                  <Mat role={profile.outfitType === 'tee-apron' ? 'skin' : 'top'} />
                </mesh>
                {/* Connected Left Hand */}
                <group position={[0, -0.186, 0.002]} scale={1.15}>
                  <mesh geometry={geom.handL.palm} castShadow receiveShadow>
                    <Mat role="skin" />
                  </mesh>
                  <mesh geometry={geom.handL.thumb} castShadow receiveShadow>
                    <Mat role="skin" />
                  </mesh>
                </group>
              </group>
            </group>

            {/* Right Arm (-X) */}
            <group ref={rightShoulderRef} position={[-0.168, 0.415, -0.004]} rotation={[0.02, 0, -0.38]}>
              <mesh geometry={geom.upperSleeve} castShadow receiveShadow>
                <Mat role="top" />
              </mesh>
              <group ref={rightElbowRef} position={[0, -0.205, 0]} rotation={[-0.05, 0, 0.08]}>
                <mesh
                  geometry={profile.outfitType === 'tee-apron' ? geom.bareForearm : geom.forearmSleeve}
                  castShadow
                  receiveShadow
                >
                  <Mat role={profile.outfitType === 'tee-apron' ? 'skin' : 'top'} />
                </mesh>
                {/* Connected Right Hand */}
                <group position={[0, -0.186, 0.002]} scale={1.15}>
                  <mesh geometry={geom.handR.palm} castShadow receiveShadow>
                    <Mat role="skin" />
                  </mesh>
                  <mesh geometry={geom.handR.thumb} castShadow receiveShadow>
                    <Mat role="skin" />
                  </mesh>
                </group>
              </group>
            </group>

            {/* Head & Facial Features */}
            <group ref={headRef} position={[0, 0.728, 0.004]} scale={headS / bodyS}>
              <mesh geometry={geom.head} castShadow receiveShadow>
                <Mat role="skin" />
              </mesh>

              {/* Sculpted ears (tucked inside hood for Character 3) */}
              {profile.hairType !== 'hoodie' && (
                <>
                  <mesh geometry={geom.earL} position={[0.180, -0.018, -0.002]} scale={1.15} castShadow receiveShadow>
                    <Mat role="skin" />
                  </mesh>
                  <mesh geometry={geom.earR} position={[-0.180, -0.018, -0.002]} scale={1.15} castShadow receiveShadow>
                    <Mat role="skin" />
                  </mesh>
                </>
              )}

              {/* Sculpted button nose */}
              <mesh geometry={geom.nose} position={[0, -0.022, 0.184]} scale={[0.72, 0.76, 0.85]} castShadow receiveShadow>
                <Mat role="skin" />
              </mesh>

              {/* Glossy inset eyes */}
              <mesh geometry={geom.eye} position={[0.056, -0.002, 0.169]} scale={[0.92, 1.05, 0.75]}>
                <Mat role="eyes" />
              </mesh>
              <mesh geometry={geom.eye} position={[-0.056, -0.002, 0.169]} scale={[0.92, 1.05, 0.75]}>
                <Mat role="eyes" />
              </mesh>

              {/* Sculpted eyebrows */}
              <mesh geometry={geom.browL} position={[0, 0.044, 0.165]}>
                <Mat role="eyebrows" />
              </mesh>
              <mesh geometry={geom.browR} position={[0, 0.044, 0.165]}>
                <Mat role="eyebrows" />
              </mesh>

              {/* Gentle sculpted smile */}
              <mesh geometry={geom.smile} position={[0, -0.060, 0.174]} scale={[0.88, 0.92, 0.92]}>
                <Mat role="mouth" />
              </mesh>

              {/* Character-specific Hairstyle */}
              {profile.hairType === 'wavy-bob' && (
                <mesh geometry={geom.wavyBob} castShadow receiveShadow>
                  <Mat role="hair" />
                </mesh>
              )}
              {profile.hairType === 'short-tousled' && (
                <mesh geometry={geom.shortTousled} castShadow receiveShadow>
                  <Mat role="hair" />
                </mesh>
              )}
              {profile.hairType === 'hoodie' && (
                <group>
                  <mesh geometry={geom.hoodieHood} castShadow receiveShadow>
                    <Mat role="top" />
                  </mesh>
                  <mesh geometry={geom.hoodieBangs} castShadow receiveShadow>
                    <Mat role="hair" />
                  </mesh>
                </group>
              )}
              {profile.hairType === 'short-beard' && (
                <group>
                  <mesh geometry={geom.shortFuller} castShadow receiveShadow>
                    <Mat role="hair" />
                  </mesh>
                  <mesh geometry={geom.beard.chinBeard} castShadow receiveShadow>
                    <Mat role="hair" />
                  </mesh>
                  <mesh geometry={geom.beard.mustache} castShadow receiveShadow>
                    <Mat role="hair" />
                  </mesh>
                  <mesh geometry={geom.beard.sideburnL} castShadow receiveShadow>
                    <Mat role="hair" />
                  </mesh>
                  <mesh geometry={geom.beard.sideburnR} castShadow receiveShadow>
                    <Mat role="hair" />
                  </mesh>
                </group>
              )}
              {profile.hairType === 'high-bun' && (
                <group>
                  <mesh geometry={geom.bunHair.cap} castShadow receiveShadow>
                    <Mat role="hair" />
                  </mesh>
                  <mesh geometry={geom.bunHair.bun} castShadow receiveShadow>
                    <Mat role="hair" />
                  </mesh>
                  <mesh geometry={geom.bunHair.tie} castShadow receiveShadow>
                    <Mat role="topAccent" />
                  </mesh>
                </group>
              )}

              {/* Eyewear */}
              {profile.accessories === 'glasses-backpack' && (
                <group>
                  {geom.glasses.frames.map((f, idx) => (
                    <mesh key={idx} geometry={f} castShadow>
                      <Mat role="accessoryDark" />
                    </mesh>
                  ))}
                </group>
              )}
              {profile.accessories === 'beard-sunglasses' && (
                <group>
                  {geom.sunglasses.frames.map((f, idx) => (
                    <mesh key={idx} geometry={f} castShadow>
                      <Mat role="accessory" />
                    </mesh>
                  ))}
                  {geom.sunglasses.lenses.map((l, idx) => (
                    <mesh key={idx} geometry={l}>
                      <Mat role="accessoryDark" />
                    </mesh>
                  ))}
                </group>
              )}
            </group>
          </group>
        </group>
      </group>
    </CharacterIdContext.Provider>
  )
}
