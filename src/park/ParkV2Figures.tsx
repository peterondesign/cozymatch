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
    cloned.traverse((node) => {
      const mesh = node as THREE.SkinnedMesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          const u = upgradeParkMaterial(m, 'cloth')
          mats.push(u)
          return u
        })
      } else {
        const u = upgradeParkMaterial(mesh.material, 'cloth')
        mats.push(u)
        mesh.material = u
      }
    })
    // All FAL NPCs are authored at 1.70m tall with feet at y = 0; scale directly without Box3 on SkinnedMesh
    cloned.scale.setScalar(TARGET_NPC_HEIGHT / 1.7)
    root.add(cloned)
    return { model: root, owned: mats }
  }, [gltf.scene])

  const mixer = useMemo(() => {
    const m = new THREE.AnimationMixer(model)
    const clip = gltf.animations[0]
    if (clip) {
      const action = m.clipAction(clip)
      action.play()
    }
    return m
  }, [model, gltf.animations])

  useEffect(() => () => {
    mixer.stopAllAction()
    mixer.uncacheRoot(model)
    owned.forEach((m) => m.dispose())
  }, [mixer, model, owned])

  const rootRef = useRef<THREE.Group>(null)

  useFrame(({ clock }, dt) => {
    const g = rootRef.current
    if (!g) return
    g.visible = actor.visible !== false
    if (!g.visible) return
    const t = clock.getElapsedTime()
    const bob = actor.walk > 0.05 ? Math.abs(Math.sin(actor.phase)) * 0.04 * actor.walk : Math.sin(t * 2.0) * 0.008
    const sitDrop = actor.sit * 0.28
    g.position.set(actor.x, actor.y + bob - sitDrop, actor.z)
    g.rotation.y = actor.yaw

    const stepDt = actor.walk > 0.05 ? Math.min(dt, 0.1) * (0.7 + actor.walk * 0.65) : 0
    mixer.update(stepDt)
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
