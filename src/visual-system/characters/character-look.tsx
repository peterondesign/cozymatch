import { createContext, useContext } from 'react'
import * as THREE from 'three'
import { CHARACTER_PROFILES, type CharacterPalette } from './character-profiles'

export type CharacterLook = 'clay' | 'colour'

export type MaterialRole =
  | 'skin'
  | 'hair'
  | 'eyes'
  | 'eyebrows'
  | 'mouth'
  | 'top'
  | 'topAccent'
  | 'bottom'
  | 'shoes'
  | 'shoeSole'
  | 'accessory'
  | 'accessoryDark'
  | 'backdrop'
  | 'blush'
  | 'highlight'

type Spec = { color: string; roughness: number; metalness?: number }

const CLAY_PALETTE: Record<MaterialRole, Spec> = {
  skin: { color: '#cfcfcf', roughness: 0.62 },
  hair: { color: '#868686', roughness: 0.68 },
  eyes: { color: '#242424', roughness: 0.25 },
  eyebrows: { color: '#6b6b6b', roughness: 0.72 },
  mouth: { color: '#7d7d7d', roughness: 0.65 },
  top: { color: '#949494', roughness: 0.76 },
  topAccent: { color: '#b4b4b4', roughness: 0.72 },
  bottom: { color: '#bebebe', roughness: 0.78 },
  shoes: { color: '#c8c8c8', roughness: 0.68 },
  shoeSole: { color: '#a2a2a2', roughness: 0.80 },
  accessory: { color: '#cccccc', roughness: 0.68 },
  accessoryDark: { color: '#525252', roughness: 0.45 },
  backdrop: { color: '#ededed', roughness: 1.0 },
  blush: { color: '#bdbdbd', roughness: 0.9 },
  highlight: { color: '#ffffff', roughness: 0.2 },
}

/** Surface feel per role; colours come from the character's palette. */
const ROUGHNESS: Record<MaterialRole, number> = {
  skin: 0.56, hair: 0.62, eyes: 0.18, eyebrows: 0.7, mouth: 0.58, top: 0.8, topAccent: 0.76, bottom: 0.8,
  shoes: 0.65, shoeSole: 0.8, accessory: 0.72, accessoryDark: 0.4, backdrop: 1, blush: 0.9, highlight: 0.2,
}

const FIXED: Partial<Record<MaterialRole, string>> = { eyes: '#231b18', highlight: '#ffffff', backdrop: '#f0e2cb' }

function colourFor(palette: CharacterPalette, role: MaterialRole) {
  if (FIXED[role]) return FIXED[role]!
  if (role === 'mouth') return palette.mouth ?? '#c87e70'
  if (role === 'blush') return palette.blush ?? '#f29a8e'
  return palette[role as keyof CharacterPalette] as string
}

const knitCache = new Map<string, THREE.CanvasTexture>()

/**
 * A Fair Isle yoke for the knitted sweater: bands of little diamonds and dots across the chest,
 * drawn once per colour pair. The torso's v runs bottom to top, u around the body.
 */
export function knitTexture(base: string, accent: string) {
  const key = `${base}:${accent}`
  const hit = knitCache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 512, 256)
  // Fine rib lines give the whole sweater a knitted feel
  ctx.strokeStyle = 'rgba(0,0,0,0.07)'
  ctx.lineWidth = 2
  for (let x = 0; x < 512; x += 6) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke()
  }
  const band = (y: number, size: number, shape: 'diamond' | 'dot') => {
    ctx.fillStyle = accent
    for (let x = size; x < 512; x += size * 2.2) {
      ctx.beginPath()
      if (shape === 'diamond') {
        ctx.moveTo(x, y - size); ctx.lineTo(x + size, y); ctx.lineTo(x, y + size); ctx.lineTo(x - size, y)
      } else {
        ctx.arc(x, y, size * 0.45, 0, Math.PI * 2)
      }
      ctx.fill()
    }
  }
  // Canvas y is flipped against v: the yoke sits near the top of the image
  ctx.fillStyle = accent
  ctx.fillRect(0, 34, 512, 5)
  band(58, 11, 'diamond')
  ctx.fillRect(0, 76, 512, 5)
  band(94, 6, 'dot')
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.anisotropy = 4
  knitCache.set(key, texture)
  return texture
}

export const RIG: Record<CharacterLook, {
  background: string
  turnaroundBg: string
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
    turnaroundBg: '#0b0b0c',
    envBase: '#686868',
    envTop: 1.8,
    envTopColor: '#ffffff',
    envSide: 1.0,
    envSideColor: '#f2f2f2',
    key: 2.0,
    keyColor: '#ffffff',
    bloom: 0,
  },
  colour: {
    background: '#f0e2cb',
    turnaroundBg: '#1b1917',
    envBase: '#9a8368',
    envTop: 1.9,
    envTopColor: '#fff4e3',
    envSide: 1.35,
    envSideColor: '#ffdfba',
    key: 2.2,
    keyColor: '#ffeed9',
    bloom: 0.25,
  },
} as const

export const CharacterLookContext = createContext<CharacterLook>('clay')
export const useCharacterLook = () => useContext(CharacterLookContext)

/** The palette of the character being drawn. */
export const CharacterPaletteContext = createContext<CharacterPalette>(CHARACTER_PROFILES[0].palette)

export function Mat({ role, ...rest }: { role: MaterialRole } & Record<string, unknown>) {
  const look = useCharacterLook()
  const palette = useContext(CharacterPaletteContext)
  const clay = look === 'clay'
  return (
    <meshStandardMaterial
      color={clay ? CLAY_PALETTE[role].color : colourFor(palette, role)}
      roughness={clay ? CLAY_PALETTE[role].roughness : ROUGHNESS[role]}
      metalness={0}
      {...rest}
    />
  )
}
