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
}

Object.values(NPC_GLBS).forEach((url) => useGLTF.preload(url))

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
    let hasSkinned = false
    cloned.traverse((node) => {
      const mesh = node as THREE.SkinnedMesh
      if (!mesh.isMesh) return
      if (mesh.isSkinnedMesh) hasSkinned = true
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          const u = upgradeParkMaterial(m, 'cloth')
          u.side = THREE.DoubleSide
          u.transparent = false
          u.alphaTest = 0
          u.depthWrite = true
          mats.push(u)
          return u
        })
      } else {
        const u = upgradeParkMaterial(mesh.material, 'cloth')
        u.side = THREE.DoubleSide
        u.transparent = false
        u.alphaTest = 0
        u.depthWrite = true
        mats.push(u)
        mesh.material = u
      }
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
  const leftUpLeg = useMemo(() => model.getObjectByName('LeftUpLeg') ?? null, [model])
  const rightUpLeg = useMemo(() => model.getObjectByName('RightUpLeg') ?? null, [model])
  const leftLeg = useMemo(() => model.getObjectByName('LeftLeg') ?? null, [model])
  const rightLeg = useMemo(() => model.getObjectByName('RightLeg') ?? null, [model])

  useFrame(({ clock }, dt) => {
    const g = rootRef.current
    if (!g) return
    g.visible = actor.visible !== false
    if (!g.visible) return
    const t = clock.getElapsedTime()
    // Calm, unhurried stroll bob + lively stride swing for static Tripo3D NPCs
    const bob = actor.walk > 0.05 ? Math.abs(Math.sin(actor.phase * 1.15)) * 0.045 * actor.walk : Math.sin(t * 1.4) * 0.005
    // Keep feet resting on ground while sitting squarely on the bench seat (in front of backrest)
    const sitDrop = actor.sit * 0.16
    g.position.set(actor.x, actor.y + bob - sitDrop, actor.z)
    g.rotation.y = actor.yaw

    const stepDt = actor.walk > 0.05 ? Math.min(dt, 0.1) * (0.42 + actor.walk * 0.35) : 0
    mixer.update(stepDt)

    // Procedural walk cycle (arm/shoulder sway + forward lean) & wave for unrigged Tripo3D NPCs
    if (!rightArmRef) {
      const stride = Math.sin(actor.phase * 1.15) * actor.walk
      model.rotation.z = stride * 0.085
      model.rotation.x = actor.walk * 0.06
      model.rotation.y = stride * 0.12
      if (actor.wave > 0.05) {
        const w = actor.wave * actor.wave * (3 - 2 * actor.wave)
        model.rotation.z += Math.sin(t * 6.5) * 0.18 * w
        model.position.y = Math.abs(Math.sin(t * 6.5)) * 0.06 * w
      } else {
        model.position.y = 0
      }
    }

    if (actor.sit > 0.05) {
      const s = actor.sit * actor.sit * (3 - 2 * actor.sit)
      if (leftUpLeg) leftUpLeg.rotation.x = 1.18 * s
      if (rightUpLeg) rightUpLeg.rotation.x = 1.18 * s
      if (leftLeg) leftLeg.rotation.x = -1.18 * s
      if (rightLeg) rightLeg.rotation.x = -1.18 * s
    }

    // Calm, gentle wave back when the player waves nearby
    if (rightArmRef && actor.wave > 0.05) {
      const w = actor.wave * actor.wave * (3 - 2 * actor.wave)
      rightArmRef.rotation.x -= 1.25 * w
      rightArmRef.rotation.z += Math.sin(t * 5.5) * 0.16 * w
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
