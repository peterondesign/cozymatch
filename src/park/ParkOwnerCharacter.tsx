import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { contactShadowTexture } from './ParkV2Figures'
import type { ParkActor } from './parkV2Sim'

/** Rigged matcha owner built by scripts/build-park-v2-owner-blender.py (clips: Idle, Walk, Sit, Wave). */
const OWNER_GLB = '/assets/park-v2/park-owner.glb'
useGLTF.preload(OWNER_GLB)

/** Walk cycles per radian of actor.phase; the player moves at a brisk trot, so the stride runs faster than phase. */
const WALK_CADENCE = 1.75

/** The wave clip only drives the right arm, so it can play on top of idle, walk or sit. */
const RIGHT_ARM_NODES = new Set(['shoulder.R', 'upper_arm.R', 'forearm.R', 'hand.R'].map((n) => THREE.PropertyBinding.sanitizeNodeName(n)))
const isRightArmTrack = (track: THREE.KeyframeTrack) => RIGHT_ARM_NODES.has(track.name.split('.')[0])

function splitClip(clip: THREE.AnimationClip) {
  return {
    body: new THREE.AnimationClip(`${clip.name}Body`, clip.duration, clip.tracks.filter((t) => !isRightArmTrack(t))),
    arm: new THREE.AnimationClip(`${clip.name}Arm`, clip.duration, clip.tracks.filter(isRightArmTrack)),
  }
}

function findClip(clips: THREE.AnimationClip[], name: string) {
  const clip = clips.find((c) => c.name === name)
  if (!clip) throw new Error(`park-owner.glb is missing the "${name}" clip`)
  return clip
}

let starGeometry: THREE.ExtrudeGeometry | null = null

/** Five-point beveled star, centred on the origin and facing +Z. */
function getStarGeometry() {
  if (!starGeometry) {
    const shape = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.2 : 0.09
      const a = Math.PI / 2 + (i * Math.PI) / 5
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    shape.closePath()
    starGeometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 3,
    })
    starGeometry.center()
  }
  return starGeometry
}

let haloTexture: THREE.CanvasTexture | null = null

/** Soft warm glow sprite that keeps the star readable from the far park camera. */
function getHaloTexture() {
  if (!haloTexture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const g = canvas.getContext('2d')!
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,214,110,0.75)')
    grad.addColorStop(0.45, 'rgba(255,190,70,0.25)')
    grad.addColorStop(1, 'rgba(255,190,70,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
    haloTexture = new THREE.CanvasTexture(canvas)
    haloTexture.colorSpace = THREE.SRGBColorSpace
  }
  return haloTexture
}

const STAR_HEIGHT_ABOVE_HEAD_BONE = 0.66

/** The player: the rigged matcha owner, with a floating gold star marking the main character. */
export function ParkOwnerCharacter({ actor }: { actor: ParkActor }) {
  const gltf = useGLTF(OWNER_GLB)
  const model = useMemo(() => {
    const root = cloneSkinned(gltf.scene)
    root.traverse((node) => {
      const mesh = node as THREE.SkinnedMesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      // Skinned bounds stay at the bind pose, so culling could drop the raised wave arm or sit pose
      mesh.frustumCulled = false
      const material = mesh.material as THREE.MeshStandardMaterial
      material.metalness = 0
      material.roughness = 0.72
    })
    return root
  }, [gltf.scene])

  const rig = useMemo(() => {
    const mixer = new THREE.AnimationMixer(model)
    const layer = (name: string) => {
      const { body, arm } = splitClip(findClip(gltf.animations, name))
      return { body: mixer.clipAction(body), arm: mixer.clipAction(arm) }
    }
    const idle = layer('Idle')
    const walk = layer('Walk')
    const sit = layer('Sit')
    const wave = mixer.clipAction(splitClip(findClip(gltf.animations, 'Wave')).arm)
    for (const action of [idle.body, idle.arm, walk.body, walk.arm, sit.body, sit.arm, wave]) {
      action.play()
      action.setEffectiveWeight(0)
    }
    walk.body.timeScale = 0
    walk.arm.timeScale = 0
    return { mixer, idle, walk, sit, wave, head: model.getObjectByName('head')!, walkDuration: walk.body.getClip().duration }
  }, [model, gltf.animations])

  useEffect(() => () => {
    rig.mixer.stopAllAction()
    rig.mixer.uncacheRoot(model)
  }, [rig, model])

  const rootRef = useRef<THREE.Group>(null)
  const starRef = useRef<THREE.Group>(null)
  const headPos = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ clock }, dt) => {
    const root = rootRef.current
    if (!root) return
    root.position.set(actor.x, actor.y, actor.z)
    root.rotation.y = actor.yaw

    // Body layer weights always sum to 1 so no bone falls back to the T-pose bind state
    const sitW = actor.sit
    const walkW = actor.walk * (1 - sitW)
    const idleW = 1 - walkW - sitW
    const waveW = actor.wave
    rig.idle.body.setEffectiveWeight(idleW)
    rig.walk.body.setEffectiveWeight(walkW)
    rig.sit.body.setEffectiveWeight(sitW)
    rig.idle.arm.setEffectiveWeight(idleW * (1 - waveW))
    rig.walk.arm.setEffectiveWeight(walkW * (1 - waveW))
    rig.sit.arm.setEffectiveWeight(sitW * (1 - waveW))
    rig.wave.setEffectiveWeight(waveW)

    const cycle = ((actor.phase * WALK_CADENCE) / (Math.PI * 2)) % 1
    rig.walk.body.time = cycle * rig.walkDuration
    rig.walk.arm.time = cycle * rig.walkDuration
    rig.mixer.update(Math.min(dt, 0.1))

    const star = starRef.current
    if (star) {
      root.updateMatrixWorld()
      rig.head.getWorldPosition(headPos)
      const t = clock.getElapsedTime()
      star.position.set(headPos.x, headPos.y + STAR_HEIGHT_ABOVE_HEAD_BONE + Math.sin(t * 2.4) * 0.05, headPos.z)
      // Sway rather than spin so the star never turns edge-on to the fixed park camera
      star.rotation.y = Math.sin(t * 1.3) * 0.6
    }
  })

  return (
    <>
      <group ref={rootRef} position={[actor.x, actor.y, actor.z]}>
        <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.0, 1.0]} />
          <meshBasicMaterial map={contactShadowTexture()} transparent depthWrite={false} />
        </mesh>
        <primitive object={model} scale={0.86} />
      </group>
      <group ref={starRef}>
        <sprite scale={[0.85, 0.85, 0.85]}>
          <spriteMaterial map={getHaloTexture()} transparent depthWrite={false} toneMapped={false} fog={false} />
        </sprite>
        <mesh geometry={getStarGeometry()}>
          <meshStandardMaterial color="#ffc63a" emissive="#ffa600" emissiveIntensity={1.15} metalness={0.55} roughness={0.28} fog={false} />
        </mesh>
      </group>
    </>
  )
}
