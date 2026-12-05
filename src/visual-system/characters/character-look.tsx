import { createContext, useContext } from 'react'
import * as THREE from 'three'

export type CharacterLook = 'clay' | 'colour'

type Role =
  | 'head' | 'body' | 'arms' | 'legs' | 'shoes'
  | 'hair' | 'eyes' | 'mouth' | 'accessories'
  | 'backdrop'

type Spec = { color: string; roughness?: number; metalness?: number }

const PALETTE: Record<CharacterLook, Record<Role, Spec>> = {
  clay: {
    head: { color: '#9d9d9d', roughness: 0.65 },
    body: { color: '#8c8c8c', roughness: 0.72 },
    arms: { color: '#9d9d9d', roughness: 0.65 },
    legs: { color: '#7f7f7f', roughness: 0.75 },
    shoes: { color: '#6a6a6a', roughness: 0.8 },
    hair: { color: '#767676', roughness: 0.7 },
    eyes: { color: '#4a4a4a', roughness: 0.5 },
    mouth: { color: '#8c8c8c', roughness: 0.65 },
    accessories: { color: '#8a8a8a', roughness: 0.6 },
    backdrop: { color: '#ededed', roughness: 1 },
  },
  colour: {
    head: { color: '#f5ede0', roughness: 0.5 },
    body: { color: '#a89968', roughness: 0.65 },
    arms: { color: '#f5ede0', roughness: 0.5 },
    legs: { color: '#7a6b4a', roughness: 0.7 },
    shoes: { color: '#5a4a35', roughness: 0.75 },
    hair: { color: '#6b4a2d', roughness: 0.65 },
    eyes: { color: '#2a2a2a', roughness: 0.4 },
    mouth: { color: '#d4847d', roughness: 0.55 },
    accessories: { color: '#c99966', roughness: 0.6 },
    backdrop: { color: '#f0e2cb', roughness: 1 },
  },
}

export const RIG: Record<CharacterLook, {
  background: string
  envBase: string
  envTop: number
  envTopColor: string
  envSide: number
  envSideColor: string
  key: number
  keyColor: string
  bloom: number
}> = {
  clay: {
    background: '#ededed',
    envBase: '#8a8a8a',
    envTop: 2.0,
    envTopColor: '#ffffff',
    envSide: 1.2,
    envSideColor: '#ffffff',
    key: 2.3,
    keyColor: '#ffffff',
    bloom: 0,
  },
  colour: {
    background: '#f0e2cb',
    envBase: '#9a8368',
    envTop: 2.0,
    envTopColor: '#fff1dc',
    envSide: 1.5,
    envSideColor: '#ffd9a6',
    key: 2.5,
    keyColor: '#ffe8cc',
    bloom: 0.5,
  },
} as const

export const CharacterLookContext = createContext<CharacterLook>('clay')
export const useCharacterLook = () => useContext(CharacterLookContext)

// ── Canvas-made textures ────────────────────────────────────────────────────

const cache = new Map<string, THREE.CanvasTexture>()

function canvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
) {
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!, width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  cache.set(key, texture)
  return texture
}

/** Eyes texture: simple dots */
export function eyesTexture(look: CharacterLook) {
  const color = look === 'clay' ? '#4a4a4a' : '#2a2a2a'
  const bgColor = look === 'clay' ? '#c2c2c2' : '#f5ede0'
  return canvasTexture(`eyes:${look}`, 64, 64, (ctx, w, h) => {
    ctx.fillStyle = bgColor
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(w * 0.35, h * 0.5, w * 0.12, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(w * 0.65, h * 0.5, w * 0.12, 0, Math.PI * 2)
    ctx.fill()
  })
}

/** Accessory texture for glasses */
export function glassesTexture(look: CharacterLook) {
  const frameColor = look === 'clay' ? '#565656' : '#3a3a2a'
  const glassColor = look === 'clay' ? '#d2d2d2' : '#e0e8e0'
  return canvasTexture(`glasses:${look}`, 64, 64, (ctx, w, h) => {
    ctx.fillStyle = glassColor
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = frameColor
    ctx.lineWidth = 2
    ctx.strokeRect(5, 15, 20, 20)
    ctx.strokeRect(39, 15, 20, 20)
    ctx.strokeRect(28, 23, 8, 4)
  })
}

/** Create a material with the given role and optional texture */
export function Mat({ role, map, ...rest }: { role: Role; map?: THREE.Texture } & any) {
  const look = useCharacterLook()
  const spec = PALETTE[look][role as keyof typeof PALETTE[typeof look]]
  return (
    <meshStandardMaterial
      color={spec.color}
      roughness={spec.roughness}
      metalness={spec.metalness}
      map={map}
      {...rest}
    />
  )
}
