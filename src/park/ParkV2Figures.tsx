import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { CharacterLookId, ParkActor } from './parkV2Sim'

/** Articulated chibi visitor built by scripts/build-park-v2-characters-blender.py. */
const FIGURE_GLB = '/assets/park-v2/park-character.glb'
useGLTF.preload(FIGURE_GLB)

type StyleSpec = {
  skin: string
  hair: string
  top: string
  pants: string
  shoes: string
  glasses?: boolean
  sunglasses?: boolean
  backpack?: string
  tote?: string
  cup?: boolean
  ponytail?: boolean
}

const STYLES: Record<CharacterLookId, StyleSpec> = {
  // Exact pedestrians from Park_v2.webp!
  player: { skin: '#f5cfa8', hair: '#4a3122', top: '#4f6246', pants: '#b59d78', shoes: '#f5f2ea', glasses: true, backpack: '#eee4cb' },
  mina: { skin: '#f7d4b4', hair: '#9a5436', top: '#4b6c94', pants: '#c7a46c', shoes: '#f2eadc', tote: '#f4e7cb' },
  ren: { skin: '#f3caa4', hair: '#73503c', top: '#a8917d', pants: '#9a7e9e', shoes: '#f2ece4', cup: true },
  kenji: { skin: '#f2c89e', hair: '#2e2724', top: '#2e2e32', pants: '#b49e7e', shoes: '#47423e', sunglasses: true },
  hana: { skin: '#f8d9bc', hair: '#e8c26b', top: '#607da3', pants: '#537096', shoes: '#f5f2ea', tote: '#e8b654', ponytail: true },
}

/** Accessory nodes in the GLB, shown only for looks that wear them. */
const ACCESSORY_VISIBLE: Record<string, (style: StyleSpec) => boolean> = {
  Ponytail: (s) => Boolean(s.ponytail),
  Glasses: (s) => Boolean(s.glasses),
  Sunglasses: (s) => Boolean(s.sunglasses),
  Backpack: (s) => s.backpack !== undefined,
  Tote: (s) => s.tote !== undefined,
  Cup: (s) => Boolean(s.cup),
}

/** Cloth roles get a soft sheen for the polymer-clay look. */
const SHEEN_ROLES = new Set(['Top', 'Pants', 'Shoes', 'Bag'])

function roleColours(style: StyleSpec): Record<string, string> {
  return {
    Skin: style.skin,
    Hair: style.hair,
    Top: style.top,
    Pants: style.pants,
    Shoes: style.shoes,
    Bag: style.backpack ?? style.tote ?? '#d8c9a8',
  }
}

/** Per-actor figure: a clone of the shared GLB with this look's materials and accessories. */
function buildFigure(source: THREE.Group, style: StyleSpec) {
  const figure = source.clone(true)
  const colours = roleColours(style)
  const owned: THREE.Material[] = []
  figure.traverse((node) => {
    const mesh = node as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = true
    mesh.receiveShadow = true
    const role = (mesh.material as THREE.Material).name
    const colour = colours[role]
    if (!colour) return
    const cloth = SHEEN_ROLES.has(role)
    const material = new THREE.MeshPhysicalMaterial({
      color: colour,
      roughness: cloth ? 0.82 : 0.6,
      sheen: cloth ? 0.45 : 0,
      sheenRoughness: 0.75,
    })
    mesh.material = material
    owned.push(material)
  })
  for (const [name, visible] of Object.entries(ACCESSORY_VISIBLE)) {
    const node = figure.getObjectByName(name)
    if (node) node.visible = visible(style)
  }
  return { figure, owned }
}

let contactShadowTex: THREE.CanvasTexture | null = null

/** Soft radial dark-brown blob used under each character's feet; built once and shared. */
function contactShadowTexture() {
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
  const style = STYLES[actor.look]
  const gltf = useGLTF(FIGURE_GLB)
  const { figure, owned } = useMemo(() => buildFigure(gltf.scene, style), [gltf.scene, style])
  useEffect(() => () => owned.forEach((m) => m.dispose()), [owned])

  const rootRef = useRef<THREE.Group>(null)
  const pivots = useMemo(
    () => ({
      legL: figure.getObjectByName('LegL')!,
      legR: figure.getObjectByName('LegR')!,
      armL: figure.getObjectByName('ArmL')!,
      armR: figure.getObjectByName('ArmR')!,
      head: figure.getObjectByName('Head')!,
    }),
    [figure],
  )

  useFrame(({ clock }) => {
    const g = rootRef.current
    if (!g) return
    const t = clock.getElapsedTime()
    const bob = actor.walk > 0.05 ? Math.abs(Math.sin(actor.phase)) * 0.08 * actor.walk : Math.sin(t * 2.2) * 0.012
    const sitDrop = actor.sit * 0.24
    g.position.set(actor.x, actor.y + bob - sitDrop, actor.z)
    g.rotation.y = actor.yaw

    const stride = Math.sin(actor.phase) * 0.55 * actor.walk
    pivots.legL.rotation.x = actor.sit > 0.2 ? -1.35 * actor.sit : stride
    pivots.legR.rotation.x = actor.sit > 0.2 ? -1.35 * actor.sit : -stride
    pivots.armL.rotation.x = -stride * 0.75
    if (actor.wave > 0.1) {
      pivots.armR.rotation.z = -2.45 * actor.wave + Math.sin(t * 14) * 0.28 * actor.wave
      pivots.armR.rotation.x = 0
    } else {
      pivots.armR.rotation.z = -0.08
      pivots.armR.rotation.x = stride * 0.75
    }
    pivots.head.rotation.y = Math.sin(t * 1.1 + actor.phase * 0.1) * 0.06
  })

  return (
    <group ref={rootRef} position={[actor.x, actor.y, actor.z]}>
      {/* Soft radial contact shadow under the feet */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.92, 0.92]} />
        <meshBasicMaterial map={contactShadowTexture()} transparent depthWrite={false} />
      </mesh>
      <primitive object={figure} />
    </group>
  )
}
