import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { CharacterLookId, ParkActor } from './parkV2Sim'
import { upgradeParkMaterial } from './parkMaterialLab'

const NPC_GLBS: Record<CharacterLookId, string> = {
  player: '/assets/park-v2/npcs/npc-3-walk.glb',
  mina: '/assets/park-v2/npcs/npc-2-walk.glb',
  ren: '/assets/park-v2/npcs/npc-1-walk.glb',
  kenji: '/assets/park-v2/npcs/npc-4-walk.glb',
  hana: '/assets/park-v2/npcs/npc-3-walk.glb',
  aya: '/assets/park-v2/npcs/npc-2-walk.glb',
  sora: '/assets/park-v2/npcs/npc-1-walk.glb',
}

/** Subtle warm tint per look so all 6 park visitors feel visually varied without any dark silhouettes. */
const NPC_TINT: Partial<Record<CharacterLookId, string>> = {
  aya: '#f8e6f0',
  sora: '#e2f2e8',
  hana: '#fff4dc',
}

const TARGET_NPC_HEIGHT = 1.52

let contactShadowTex: THREE.CanvasTexture | null = null

/** Soft radial dark-brown blob used under each character's feet; built once and shared. */
export function contactShadowTexture() {
  if (!contactShadowTex) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const g = canvas.getContext('2d')!
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(60,42,24,0.5)')
    grad.addColorStop(0.55, 'rgba(60,42,24,0.22)')
    grad.addColorStop(1, 'rgba(60,42,24,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
    contactShadowTex = new THREE.CanvasTexture(canvas)
  }
  return contactShadowTex
}

export function ParkCharacter3D({ actor }: { actor: ParkActor }) {
  const gltf = useGLTF(NPC_GLBS[actor.look])

  const { model, owned } = useMemo(() => {
    const root = new THREE.Group()
    const cloned = cloneSkinned(gltf.scene)
    const mats: THREE.Material[] = []
    const tint = NPC_TINT[actor.look] ? new THREE.Color(NPC_TINT[actor.look]) : null
    let hasSkinned = false
    cloned.traverse((node) => {
      const mesh = node as THREE.SkinnedMesh
      if (!mesh.isMesh) return
      if (mesh.isSkinnedMesh) hasSkinned = true
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      const tune = (m: THREE.Material) => {
        const u = upgradeParkMaterial(m, 'cloth') as THREE.MeshStandardMaterial
        u.side = THREE.DoubleSide
        u.transparent = false
        u.alphaTest = 0
        u.depthWrite = true
        if (tint) u.color.multiply(tint)
        mats.push(u)
        return u
      }
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(tune) : tune(mesh.material)
    })
    if (hasSkinned) {
      // Rigged FAL NPCs are authored at 1.70m tall with feet at y = 0
      cloned.scale.setScalar(TARGET_NPC_HEIGHT / 1.7)
    } else {
      // Static Tripo3D NPCs: normalize via Box3 so feet touch y = 0 at exact TARGET_NPC_HEIGHT
      const box = new THREE.Box3().setFromObject(cloned)
      const size = new THREE.Vector3()
      const center = new THREE.Vector3()
      box.getSize(size)
      box.getCenter(center)
      const s = size.y > 0.001 ? TARGET_NPC_HEIGHT / size.y : 1
      cloned.scale.setScalar(s)
      cloned.position.set(-center.x * s, -box.min.y * s, -center.z * s)
    }
    root.add(cloned)
    return { model: root, owned: mats }
  }, [gltf.scene])

  const mixer = useMemo(() => {
    const m = new THREE.AnimationMixer(model)
    const clip = gltf.animations[0]
    if (clip) {
      const action = m.clipAction(clip)
      action.play()
      // Advance immediately off bind/T-pose frame so character never renders in T-pose
      m.setTime(0.18)
      m.update(0)
    }
    return m
  }, [model, gltf.animations])

  useEffect(() => () => {
    mixer.stopAllAction()
    mixer.uncacheRoot(model)
    owned.forEach((m) => m.dispose())
  }, [mixer, model, owned])

  const rootRef = useRef<THREE.Group>(null)
  const rightArmRef = useMemo(() => model.getObjectByName('RightArm') ?? model.getObjectByName('upper_arm.R') ?? null, [model])
  const rightArmRest = useMemo(() => (rightArmRef ? rightArmRef.rotation.clone() : null), [rightArmRef, mixer])

  useFrame(({ clock }, dt) => {
    const g = rootRef.current
    if (!g) return
    const op = actor.opacity ?? (actor.visible === false ? 0 : 1)
    g.visible = op > 0.02
    if (!g.visible) return
    for (const m of owned) {
      const mat = m as THREE.MeshStandardMaterial
      const fading = op < 0.99
      if (mat.transparent !== fading) {
        mat.transparent = fading
        mat.needsUpdate = true
      }
      mat.opacity = op
    }
    const t = clock.getElapsedTime()
    // Calm, unhurried stroll bob + lively stride swing for static Tripo3D NPCs
    const bob = actor.walk > 0.05 ? Math.abs(Math.sin(actor.phase * 1.15)) * 0.045 * actor.walk : Math.sin(t * 1.4) * 0.005
    // Settle cleanly on the bench seat without contorting Mixamo leg bones
    const sitDrop = actor.sit * 0.22
    g.position.set(actor.x, actor.y + bob - sitDrop, actor.z)
    g.rotation.y = actor.yaw

    const stepDt = actor.walk > 0.05 ? Math.min(dt, 0.1) * (0.42 + actor.walk * 0.35) : 0
    mixer.update(stepDt)

    // Assign (never accumulate) relative to rest pose so waving never spins the arm
    if (rightArmRef && rightArmRest) {
      if (actor.wave > 0.05) {
        const w = actor.wave * actor.wave * (3 - 2 * actor.wave)
        rightArmRef.rotation.set(
          rightArmRest.x - 1.35 * w,
          rightArmRest.y,
          rightArmRest.z + Math.sin(t * 6.0) * 0.22 * w,
        )
      } else if (actor.walk <= 0.05) {
        rightArmRef.rotation.copy(rightArmRest)
      }
    }
  })

  return (
    <group ref={rootRef} position={[actor.x, actor.y, actor.z]}>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.92, 0.92]} />
        <meshBasicMaterial map={contactShadowTexture()} transparent depthWrite={false} />
      </mesh>
      <primitive object={model} />
    </group>
  )
}
