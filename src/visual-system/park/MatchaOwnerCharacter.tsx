import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import {
  evaluateCharacterPose,
  getRestPose,
  lerpPose,
  type AnimationState,
} from '../characters/character-animations'
import {
  buildParametricLoft,
  buildVariableTube,
  createCollarGeometry,
  createEarGeometry,
  createEyebrowGeometry,
  createHandGeometry,
  createNeckGeometry,
  createNoseGeometry,
  createPelvisGeometry,
  createSculptedHeadGeometry,
  createSleeveSegmentGeometry,
  createSmileGeometry,
  createSneakerGeometries,
  createSweaterTorsoGeometry,
  createTrouserSegmentGeometry,
} from '../characters/character-geometry'
import { useParkLook } from './park-look'

// ═══════════════════════════════════════════════════════════════════════════════
// Playable Matcha Owner Character (sculpted from matcha_owner.png)
// Chestnut hair + side bun, cream cuffed shirt, sage-olive apron with twin-leaf
// logo, waist bow, pockets holding bamboo whisk + matcha tin + tea towel,
// caramel cuffed pants, blush sneakers, and floating 3D gold star halo.
// ═══════════════════════════════════════════════════════════════════════════════

let ownerGeomCache: {
  head: THREE.BufferGeometry
  nose: THREE.BufferGeometry
  earL: THREE.BufferGeometry
  earR: THREE.BufferGeometry
  browL: THREE.BufferGeometry
  browR: THREE.BufferGeometry
  smile: THREE.BufferGeometry
  eye: THREE.BufferGeometry
  neck: THREE.BufferGeometry
  torso: THREE.BufferGeometry
  collar: THREE.BufferGeometry
  pelvis: THREE.BufferGeometry
  thigh: THREE.BufferGeometry
  shin: THREE.BufferGeometry
  pantCuff: THREE.BufferGeometry
  upperSleeve: THREE.BufferGeometry
  sleeveCuff: THREE.BufferGeometry
  bareForearm: THREE.BufferGeometry
  handL: { palm: THREE.BufferGeometry; thumb: THREE.BufferGeometry }
  handR: { palm: THREE.BufferGeometry; thumb: THREE.BufferGeometry }
  sneaker: { sole: THREE.BufferGeometry; upper: THREE.BufferGeometry; collar: THREE.BufferGeometry; laces: THREE.BufferGeometry }
  hairCap: THREE.BufferGeometry
  sideBun: THREE.BufferGeometry
  wispL: THREE.BufferGeometry
  wispR: THREE.BufferGeometry
  apronBib: THREE.BufferGeometry
  apronSkirt: THREE.BufferGeometry
  apronStrapL: THREE.BufferGeometry
  apronStrapR: THREE.BufferGeometry
  apronBowL: THREE.BufferGeometry
  apronBowR: THREE.BufferGeometry
  apronTailL: THREE.BufferGeometry
  apronTailR: THREE.BufferGeometry
  pocket: THREE.BufferGeometry
  goldStar: THREE.BufferGeometry
  haloTex: THREE.CanvasTexture
  apronEmblemTex: THREE.CanvasTexture
  contactShadowTex: THREE.CanvasTexture
} | null = null

function createOwnerHairCap(): THREE.BufferGeometry {
  return buildParametricLoft(64, 36, (u, v, target) => {
    const theta = u * Math.PI * 2
    const sinT = Math.sin(theta)
    const cosT = Math.cos(theta)
    const frontPos = Math.max(0, (cosT + 0.14) / 1.14)
    const frontArch = Math.pow(Math.min(1, frontPos), 1.55)
    // Soft side-swept bangs parting off-center
    const swoop = Math.exp(-Math.pow((sinT + 0.25) / 0.34, 2)) * Math.pow(Math.max(0, cosT), 1.6) * 0.042
    const hemY = THREE.MathUtils.lerp(-0.115, 0.115, frontArch) - swoop
    const outerV = Math.min(1, v / 0.86)
    const underT = Math.max(0, Math.min(1, (v - 0.86) / 0.14))
    const crownY = 0.236
    const domeAngle = Math.min(1, outerV / 0.48) * Math.PI * 0.5
    let y =
      outerV < 0.48
        ? crownY - (1 - Math.cos(domeAngle)) * 0.14
        : THREE.MathUtils.lerp(crownY - 0.14, hemY, (outerV - 0.48) / 0.52)
    let r = 0.204 * Math.sin(domeAngle) + Math.sin(outerV * Math.PI) * 0.012
    // Subtle sculpted hair volume waves
    r += Math.sin(theta * 5 + 0.4) * 0.005 * outerV
    if (underT > 0) {
      r = THREE.MathUtils.lerp(r, 0.14, underT)
      y += underT * 0.012
    }
    target.set(sinT * r * 1.01, y, cosT * r * 0.99)
  }, false, false)
}

function createApronSkirtGeom(): THREE.BufferGeometry {
  // Smooth A-line flared green apron skirt wrapping around front & sides
  return buildParametricLoft(36, 20, (u, v, target) => {
    const theta = u * Math.PI * 2
    const y = THREE.MathUtils.lerp(-0.27, 0.12, v)
    const flare = THREE.MathUtils.lerp(1.24, 1.0, v)
    const rx = 0.206 * flare
    const rz = 0.168 * flare
    target.set(Math.cos(theta) * rx, y, Math.sin(theta) * rz)
  }, false, false)
}

function createApronBibGeom(): THREE.BufferGeometry {
  return buildParametricLoft(22, 14, (u, v, target) => {
    const y = THREE.MathUtils.lerp(0.11, 0.43, v)
    const halfArc = THREE.MathUtils.lerp(0.88, 0.58, v)
    const theta = Math.PI * 0.5 + (u - 0.5) * 2 * halfArc
    target.set(Math.cos(theta) * 0.204, y, Math.sin(theta) * 0.168)
  }, false, false)
}

function makeGoldStarGeom(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.22 : 0.098
    const a = Math.PI / 2 + (i * Math.PI) / 5
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 3,
  })
  g.center()
  g.computeVertexNormals()
  return g
}

function makeHaloTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,218,118,0.85)')
  grad.addColorStop(0.45, 'rgba(255,192,72,0.30)')
  grad.addColorStop(1, 'rgba(255,192,72,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeApronEmblemTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 128, 128)
  ctx.strokeStyle = '#f5ecd9'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // Left leaf
  ctx.beginPath()
  ctx.moveTo(60, 88)
  ctx.quadraticCurveTo(22, 68, 30, 34)
  ctx.quadraticCurveTo(64, 42, 60, 88)
  ctx.stroke()
  // Right leaf
  ctx.beginPath()
  ctx.moveTo(68, 88)
  ctx.quadraticCurveTo(106, 68, 98, 34)
  ctx.quadraticCurveTo(64, 42, 68, 88)
  ctx.stroke()
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeContactShadowTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30)
  grad.addColorStop(0, 'rgba(35, 32, 24, 0.34)')
  grad.addColorStop(0.65, 'rgba(35, 32, 24, 0.14)')
  grad.addColorStop(1, 'rgba(35, 32, 24, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function getOwnerGeoms() {
  if (ownerGeomCache) return ownerGeomCache
  const sideBun = new THREE.SphereGeometry(0.092, 24, 18)
  sideBun.scale(1.06, 0.92, 0.96)
  sideBun.translate(-0.165, -0.055, -0.095)

  const wispL = buildVariableTube([
    new THREE.Vector3(0.145, 0.04, 0.10),
    new THREE.Vector3(0.162, -0.06, 0.095),
    new THREE.Vector3(0.138, -0.155, 0.075),
  ], t => [0.018 * (1 - t * 0.55), 0.014 * (1 - t * 0.55)], 14, 8, true)

  const wispR = buildVariableTube([
    new THREE.Vector3(-0.145, 0.04, 0.10),
    new THREE.Vector3(-0.162, -0.06, 0.095),
    new THREE.Vector3(-0.138, -0.155, 0.075),
  ], t => [0.018 * (1 - t * 0.55), 0.014 * (1 - t * 0.55)], 14, 8, true)

  const makeStrap = (side: -1 | 1) =>
    buildVariableTube([
      new THREE.Vector3(side * 0.095, 0.42, 0.14),
      new THREE.Vector3(side * 0.108, 0.495, 0.05),
      new THREE.Vector3(side * 0.102, 0.485, -0.09),
      new THREE.Vector3(side * 0.095, 0.12, -0.155),
    ], () => [0.017, 0.008], 24, 8, true)

  const bowL = new THREE.TorusGeometry(0.036, 0.012, 10, 18)
  bowL.scale(1.35, 0.82, 0.65)
  bowL.translate(0.042, 0.115, 0.184)
  const bowR = new THREE.TorusGeometry(0.036, 0.012, 10, 18)
  bowR.scale(1.35, 0.82, 0.65)
  bowR.translate(-0.042, 0.115, 0.184)

  const tailL = buildVariableTube([
    new THREE.Vector3(0.016, 0.105, 0.182),
    new THREE.Vector3(0.036, 0.02, 0.195),
    new THREE.Vector3(0.048, -0.08, 0.202),
  ], () => [0.016, 0.007], 12, 8, true)

  const tailR = buildVariableTube([
    new THREE.Vector3(-0.016, 0.105, 0.182),
    new THREE.Vector3(-0.036, 0.02, 0.195),
    new THREE.Vector3(-0.048, -0.08, 0.202),
  ], () => [0.016, 0.007], 12, 8, true)

  const pocketShape = new THREE.Shape()
  pocketShape.moveTo(-0.052, 0.068)
  pocketShape.lineTo(0.052, 0.068)
  pocketShape.lineTo(0.052, -0.042)
  pocketShape.quadraticCurveTo(0.052, -0.065, 0.028, -0.065)
  pocketShape.lineTo(-0.028, -0.065)
  pocketShape.quadraticCurveTo(-0.052, -0.065, -0.052, -0.042)
  pocketShape.closePath()
  const pocket = new THREE.ExtrudeGeometry(pocketShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 3,
  })
  pocket.center()
  pocket.computeVertexNormals()

  const pantCuff = new THREE.TorusGeometry(0.084, 0.016, 12, 24)
  pantCuff.rotateX(Math.PI / 2)

  const sleeveCuff = new THREE.TorusGeometry(0.064, 0.014, 10, 22)
  sleeveCuff.rotateX(Math.PI / 2)

  ownerGeomCache = {
    head: createSculptedHeadGeometry(),
    nose: createNoseGeometry(),
    earL: createEarGeometry(1),
    earR: createEarGeometry(-1),
    browL: createEyebrowGeometry(1),
    browR: createEyebrowGeometry(-1),
    smile: createSmileGeometry(0.052, 0.012),
    eye: new THREE.SphereGeometry(0.0185, 18, 14),
    neck: createNeckGeometry(0.125),
    torso: createSweaterTorsoGeometry({ height: 0.525 }),
    collar: createCollarGeometry(0.086, 0.014),
    pelvis: createPelvisGeometry(0.194, 0.132, 0.155),
    thigh: createTrouserSegmentGeometry(0.094, 0.104, 0.088, 0.094, 0.205, { isUpper: true }),
    shin: createTrouserSegmentGeometry(0.088, 0.094, 0.082, 0.088, 0.218, { hasCuff: true }),
    pantCuff,
    upperSleeve: createSleeveSegmentGeometry(0.068, 0.062, 0.205, { shoulderDome: true, elbowBottomDome: true }),
    sleeveCuff,
    bareForearm: createSleeveSegmentGeometry(0.052, 0.041, 0.200, {}),
    handL: createHandGeometry(1),
    handR: createHandGeometry(-1),
    sneaker: createSneakerGeometries(),
    hairCap: createOwnerHairCap(),
    sideBun,
    wispL,
    wispR,
    apronBib: createApronBibGeom(),
    apronSkirt: createApronSkirtGeom(),
    apronStrapL: makeStrap(1),
    apronStrapR: makeStrap(-1),
    apronBowL: bowL,
    apronBowR: bowR,
    apronTailL: tailL,
    apronTailR: tailR,
    pocket,
    goldStar: makeGoldStarGeom(),
    haloTex: makeHaloTex(),
    apronEmblemTex: makeApronEmblemTex(),
    contactShadowTex: makeContactShadowTex(),
  }
  return ownerGeomCache
}

export interface PlayableOwnerState {
  x: number
  y: number
  z: number
  yaw: number
  animationState: AnimationState
  walkSpeed: number
}

export function MatchaOwnerCharacter({
  actorRef,
  scale = 0.96,
}: {
  actorRef: React.RefObject<PlayableOwnerState>
  scale?: number
}) {
  const look = useParkLook()
  const g = useMemo(() => getOwnerGeoms(), [])
  const isClay = look === 'clay'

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
  const starRef = useRef<THREE.Group>(null)

  const currentPoseRef = useRef(getRestPose())

  useFrame(({ clock }, dt) => {
    const actor = actorRef.current
    if (!actor) return

    const target = evaluateCharacterPose(actor.animationState, clock.elapsedTime, 's', false)
    target.rootYaw = 0 // yaw is driven directly by actor.yaw
    const alpha = 1 - Math.exp(-Math.min(dt, 0.05) * 14)
    lerpPose(currentPoseRef.current, target, alpha)
    const p = currentPoseRef.current

    if (rootRef.current) {
      rootRef.current.position.set(actor.x, actor.y, actor.z)
      rootRef.current.rotation.y = actor.yaw
    }
    if (pelvisRef.current) {
      pelvisRef.current.position.y = 0.605 + p.rootY
      pelvisRef.current.rotation.x = p.pelvisPitch
    }
    if (torsoRef.current) torsoRef.current.rotation.set(p.torsoPitch, p.torsoYaw, p.torsoRoll)
    if (headRef.current) headRef.current.rotation.set(p.headPitch, p.headYaw, p.headRoll)
    if (leftShoulderRef.current) leftShoulderRef.current.rotation.set(p.leftShoulderX, 0, p.leftShoulderZ)
    if (leftElbowRef.current) leftElbowRef.current.rotation.set(p.leftElbowX, 0, p.leftElbowZ)
    if (rightShoulderRef.current) rightShoulderRef.current.rotation.set(p.rightShoulderX, 0, p.rightShoulderZ)
    if (rightElbowRef.current) rightElbowRef.current.rotation.set(p.rightElbowX, 0, p.rightElbowZ)
    if (leftHipRef.current) leftHipRef.current.rotation.x = p.leftHipX
    if (leftKneeRef.current) leftKneeRef.current.rotation.x = p.leftKneeX
    if (leftAnkleRef.current) leftAnkleRef.current.rotation.x = p.leftAnkleX
    if (rightHipRef.current) rightHipRef.current.rotation.x = p.rightHipX
    if (rightKneeRef.current) rightKneeRef.current.rotation.x = p.rightKneeX
    if (rightAnkleRef.current) rightAnkleRef.current.rotation.x = p.rightAnkleX

    if (starRef.current) {
      const t = clock.elapsedTime
      const sitDrop = actor.animationState === 'sit' ? -0.26 : 0
      starRef.current.position.set(
        actor.x,
        actor.y + (1.76 + sitDrop) * scale + Math.sin(t * 2.5) * 0.06,
        actor.z,
      )
      starRef.current.rotation.y = Math.sin(t * 1.4) * 0.65
    }
  })

  // Colors faithfully matched to matcha_owner.png
  const skinCol = isClay ? '#cfcfcf' : '#f4c4a2'
  const hairCol = isClay ? '#7d7d7d' : '#7b4c32'
  const shirtCol = isClay ? '#d4d4d4' : '#f3e0d0'
  const apronCol = isClay ? '#8d8d8d' : '#556d43'
  const pantsCol = isClay ? '#b8b8b8' : '#cca064'
  const shoeCol = isClay ? '#d8d8d8' : '#f4e3d9'
  const soleCol = isClay ? '#adadad' : '#e2d0c6'
  const eyeCol = isClay ? '#242424' : '#251c19'
  const mouthCol = isClay ? '#707070' : '#c86058'
  const bambooCol = isClay ? '#c2c2c2' : '#d8b06a'
  const tinCol = isClay ? '#a8a8a8' : '#a4ba68'

  return (
    <>
      <group ref={rootRef} scale={scale}>
        {/* Soft grounded contact shadow */}
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.05, 1.05]} />
          <meshBasicMaterial map={g.contactShadowTex} transparent depthWrite={false} />
        </mesh>

        {/* Pelvis root */}
        <group ref={pelvisRef} position={[0, 0.605, 0]}>
          <mesh geometry={g.pelvis} castShadow receiveShadow>
            <meshStandardMaterial color={pantsCol} roughness={0.78} />
          </mesh>

          {/* Left Leg (+X) */}
          <group ref={leftHipRef} position={[0.104, -0.095, 0]}>
            <mesh geometry={g.thigh} castShadow receiveShadow>
              <meshStandardMaterial color={pantsCol} roughness={0.78} />
            </mesh>
            <group ref={leftKneeRef} position={[0, -0.205, 0]}>
              <mesh geometry={g.shin} castShadow receiveShadow>
                <meshStandardMaterial color={pantsCol} roughness={0.78} />
              </mesh>
              <mesh geometry={g.pantCuff} position={[0, -0.205, 0]} castShadow>
                <meshStandardMaterial color={pantsCol} roughness={0.78} />
              </mesh>
              <group ref={leftAnkleRef} position={[0, -0.305, 0.006]} rotation={[0, 0.06, 0]}>
                <mesh geometry={g.sneaker.sole} castShadow receiveShadow>
                  <meshStandardMaterial color={soleCol} roughness={0.78} />
                </mesh>
                <mesh geometry={g.sneaker.upper} castShadow receiveShadow>
                  <meshStandardMaterial color={shoeCol} roughness={0.62} />
                </mesh>
                <mesh geometry={g.sneaker.collar} castShadow receiveShadow>
                  <meshStandardMaterial color={shoeCol} roughness={0.62} />
                </mesh>
                <mesh geometry={g.sneaker.laces} castShadow receiveShadow>
                  <meshStandardMaterial color={soleCol} roughness={0.75} />
                </mesh>
              </group>
            </group>
          </group>

          {/* Right Leg (-X) */}
          <group ref={rightHipRef} position={[-0.104, -0.095, 0]}>
            <mesh geometry={g.thigh} castShadow receiveShadow>
              <meshStandardMaterial color={pantsCol} roughness={0.78} />
            </mesh>
            <group ref={rightKneeRef} position={[0, -0.205, 0]}>
              <mesh geometry={g.shin} castShadow receiveShadow>
                <meshStandardMaterial color={pantsCol} roughness={0.78} />
              </mesh>
              <mesh geometry={g.pantCuff} position={[0, -0.205, 0]} castShadow>
                <meshStandardMaterial color={pantsCol} roughness={0.78} />
              </mesh>
              <group ref={rightAnkleRef} position={[0, -0.305, 0.006]} rotation={[0, -0.06, 0]}>
                <mesh geometry={g.sneaker.sole} castShadow receiveShadow>
                  <meshStandardMaterial color={soleCol} roughness={0.78} />
                </mesh>
                <mesh geometry={g.sneaker.upper} castShadow receiveShadow>
                  <meshStandardMaterial color={shoeCol} roughness={0.62} />
                </mesh>
                <mesh geometry={g.sneaker.collar} castShadow receiveShadow>
                  <meshStandardMaterial color={shoeCol} roughness={0.62} />
                </mesh>
                <mesh geometry={g.sneaker.laces} castShadow receiveShadow>
                  <meshStandardMaterial color={soleCol} roughness={0.75} />
                </mesh>
              </group>
            </group>
          </group>

          {/* Upper Torso (Cream blouse + Signature Matcha Apron) */}
          <group ref={torsoRef} position={[0, -0.095, 0]}>
            <mesh geometry={g.torso} castShadow receiveShadow>
              <meshStandardMaterial color={shirtCol} roughness={0.74} />
            </mesh>
            <mesh geometry={g.collar} position={[0, 0.518, 0.004]} castShadow>
              <meshStandardMaterial color={shirtCol} roughness={0.74} />
            </mesh>
            <mesh geometry={g.neck} position={[0, 0.500, 0.002]} castShadow>
              <meshStandardMaterial color={skinCol} roughness={0.56} />
            </mesh>

            {/* Signature Matcha Green Apron */}
            <mesh geometry={g.apronBib} castShadow receiveShadow>
              <meshStandardMaterial color={apronCol} roughness={0.76} side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={g.apronSkirt} castShadow receiveShadow>
              <meshStandardMaterial color={apronCol} roughness={0.76} side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={g.apronStrapL} castShadow>
              <meshStandardMaterial color={apronCol} roughness={0.76} />
            </mesh>
            <mesh geometry={g.apronStrapR} castShadow>
              <meshStandardMaterial color={apronCol} roughness={0.76} />
            </mesh>
            {/* Front waist bow & hanging ribbon tails */}
            <mesh geometry={g.apronBowL} castShadow><meshStandardMaterial color={apronCol} roughness={0.76} /></mesh>
            <mesh geometry={g.apronBowR} castShadow><meshStandardMaterial color={apronCol} roughness={0.76} /></mesh>
            <mesh geometry={g.apronTailL} castShadow><meshStandardMaterial color={apronCol} roughness={0.76} /></mesh>
            <mesh geometry={g.apronTailR} castShadow><meshStandardMaterial color={apronCol} roughness={0.76} /></mesh>

            {/* Embroidered twin-leaf crest on apron bib */}
            <mesh position={[0, 0.30, 0.174]}>
              <planeGeometry args={[0.12, 0.12]} />
              <meshBasicMaterial map={g.apronEmblemTex} transparent />
            </mesh>

            {/* Right pocket (+X viewer left) with bamboo chasen whisk */}
            <group position={[0.115, -0.055, 0.188]} rotation={[0, 0.25, 0]}>
              <mesh geometry={g.pocket} castShadow>
                <meshStandardMaterial color={apronCol} roughness={0.78} />
              </mesh>
              <mesh position={[0, 0.075, 0.006]} castShadow>
                <sphereGeometry args={[0.028, 12, 10]} />
                <meshStandardMaterial color={bambooCol} roughness={0.72} />
              </mesh>
            </group>

            {/* Left pocket (-X viewer right) with matcha tin + folded cream towel */}
            <group position={[-0.115, -0.055, 0.188]} rotation={[0, -0.25, 0]}>
              <mesh geometry={g.pocket} castShadow>
                <meshStandardMaterial color={apronCol} roughness={0.78} />
              </mesh>
              <mesh position={[0.012, 0.068, 0.004]} castShadow>
                <cylinderGeometry args={[0.024, 0.024, 0.056, 14]} />
                <meshStandardMaterial color={tinCol} roughness={0.55} />
              </mesh>
              <mesh position={[-0.032, -0.005, 0.018]} castShadow>
                <boxGeometry args={[0.044, 0.092, 0.018]} />
                <meshStandardMaterial color={shirtCol} roughness={0.78} />
              </mesh>
            </group>

            {/* Left Arm (+X) with rolled cuff & bare forearm */}
            <group ref={leftShoulderRef} position={[0.168, 0.415, -0.004]} rotation={[0.02, 0, 0.38]}>
              <mesh geometry={g.upperSleeve} castShadow receiveShadow>
                <meshStandardMaterial color={shirtCol} roughness={0.74} />
              </mesh>
              <mesh geometry={g.sleeveCuff} position={[0, -0.185, 0]} castShadow>
                <meshStandardMaterial color={shirtCol} roughness={0.74} />
              </mesh>
              <group ref={leftElbowRef} position={[0, -0.205, 0]} rotation={[-0.05, 0, -0.08]}>
                <mesh geometry={g.bareForearm} castShadow receiveShadow>
                  <meshStandardMaterial color={skinCol} roughness={0.56} />
                </mesh>
                <group position={[0, -0.186, 0.002]} scale={1.15}>
                  <mesh geometry={g.handL.palm} castShadow><meshStandardMaterial color={skinCol} roughness={0.56} /></mesh>
                  <mesh geometry={g.handL.thumb} castShadow><meshStandardMaterial color={skinCol} roughness={0.56} /></mesh>
                </group>
              </group>
            </group>

            {/* Right Arm (-X) with rolled cuff & bare forearm */}
            <group ref={rightShoulderRef} position={[-0.168, 0.415, -0.004]} rotation={[0.02, 0, -0.38]}>
              <mesh geometry={g.upperSleeve} castShadow receiveShadow>
                <meshStandardMaterial color={shirtCol} roughness={0.74} />
              </mesh>
              <mesh geometry={g.sleeveCuff} position={[0, -0.185, 0]} castShadow>
                <meshStandardMaterial color={shirtCol} roughness={0.74} />
              </mesh>
              <group ref={rightElbowRef} position={[0, -0.205, 0]} rotation={[-0.05, 0, 0.08]}>
                <mesh geometry={g.bareForearm} castShadow receiveShadow>
                  <meshStandardMaterial color={skinCol} roughness={0.56} />
                </mesh>
                <group position={[0, -0.186, 0.002]} scale={1.15}>
                  <mesh geometry={g.handR.palm} castShadow><meshStandardMaterial color={skinCol} roughness={0.56} /></mesh>
                  <mesh geometry={g.handR.thumb} castShadow><meshStandardMaterial color={skinCol} roughness={0.56} /></mesh>
                </group>
              </group>
            </group>

            {/* Head, Expressive Face & Signature Chestnut Side-Bun Hair */}
            <group ref={headRef} position={[0, 0.728, 0.004]}>
              <mesh geometry={g.head} castShadow receiveShadow>
                <meshStandardMaterial color={skinCol} roughness={0.56} />
              </mesh>
              <mesh geometry={g.earL} position={[0.180, -0.018, -0.002]} scale={1.15} castShadow>
                <meshStandardMaterial color={skinCol} roughness={0.56} />
              </mesh>
              <mesh geometry={g.earR} position={[-0.180, -0.018, -0.002]} scale={1.15} castShadow>
                <meshStandardMaterial color={skinCol} roughness={0.56} />
              </mesh>
              <mesh geometry={g.nose} position={[0, -0.022, 0.184]} scale={[0.72, 0.76, 0.85]} castShadow>
                <meshStandardMaterial color={skinCol} roughness={0.56} />
              </mesh>
              <mesh geometry={g.eye} position={[0.056, -0.002, 0.169]} scale={[0.92, 1.05, 0.75]}>
                <meshStandardMaterial color={eyeCol} roughness={0.22} />
              </mesh>
              <mesh geometry={g.eye} position={[-0.056, -0.002, 0.169]} scale={[0.92, 1.05, 0.75]}>
                <meshStandardMaterial color={eyeCol} roughness={0.22} />
              </mesh>
              <mesh geometry={g.browL} position={[0, 0.044, 0.165]}>
                <meshStandardMaterial color={hairCol} roughness={0.7} />
              </mesh>
              <mesh geometry={g.browR} position={[0, 0.044, 0.165]}>
                <meshStandardMaterial color={hairCol} roughness={0.7} />
              </mesh>
              <mesh geometry={g.smile} position={[0, -0.060, 0.174]} scale={[0.95, 1.0, 0.95]}>
                <meshStandardMaterial color={mouthCol} roughness={0.55} />
              </mesh>

              {/* Hair Cap + Low Side Bun + Face-Framing Wisps */}
              <mesh geometry={g.hairCap} castShadow receiveShadow>
                <meshStandardMaterial color={hairCol} roughness={0.64} />
              </mesh>
              <mesh geometry={g.sideBun} castShadow receiveShadow>
                <meshStandardMaterial color={hairCol} roughness={0.64} />
              </mesh>
              <mesh geometry={g.wispL} castShadow>
                <meshStandardMaterial color={hairCol} roughness={0.64} />
              </mesh>
              <mesh geometry={g.wispR} castShadow>
                <meshStandardMaterial color={hairCol} roughness={0.64} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* Floating 3D Gold Star + Warm Glow Halo above the playable Matcha Owner */}
      <group ref={starRef}>
        <sprite scale={[1.15, 1.15, 1.15]}>
          <spriteMaterial map={g.haloTex} transparent depthWrite={false} toneMapped={false} fog={false} />
        </sprite>
        <mesh geometry={g.goldStar} scale={1.15}>
          <meshStandardMaterial
            color="#ffc83d"
            emissive="#ffa600"
            emissiveIntensity={1.2}
            metalness={0.55}
            roughness={0.26}
            fog={false}
          />
        </mesh>
      </group>
    </>
  )
}
