import { createContext, useContext } from 'react'
import * as THREE from 'three'

export type ParkLook = 'clay' | 'colour'

export type ParkRole =
  | 'grass'
  | 'path'
  | 'stone'
  | 'woodLight'
  | 'woodDark'
  | 'grocerWall'
  | 'grocerRoof'
  | 'grocerTrim'
  | 'kioskWall'
  | 'kioskRoof'
  | 'foliageMain'
  | 'foliageLight'
  | 'foliageBlossom'
  | 'bush'
  | 'trunk'
  | 'soil'
  | 'cropLeaf'
  | 'flowerPetal'
  | 'flowerCenter'
  | 'metalDark'
  | 'glass'
  | 'chalkboard'

interface MatSpec {
  color: string
  roughness: number
  metalness?: number
}

const PALETTE: Record<ParkLook, Record<ParkRole, MatSpec>> = {
  clay: {
    grass: { color: '#9c9c9c', roughness: 0.92 },
    path: { color: '#cfcfcf', roughness: 0.85 },
    stone: { color: '#b4b4b4', roughness: 0.84 },
    woodLight: { color: '#bababa', roughness: 0.78 },
    woodDark: { color: '#848484', roughness: 0.76 },
    grocerWall: { color: '#c4c4c4', roughness: 0.76 },
    grocerRoof: { color: '#9a9a9a', roughness: 0.78 },
    grocerTrim: { color: '#7d7d7d', roughness: 0.72 },
    kioskWall: { color: '#c6c6c6', roughness: 0.76 },
    kioskRoof: { color: '#8e8e8e', roughness: 0.78 },
    foliageMain: { color: '#9e9e9e', roughness: 0.82 },
    foliageLight: { color: '#ababab', roughness: 0.82 },
    foliageBlossom: { color: '#bebebe', roughness: 0.80 },
    bush: { color: '#969696', roughness: 0.84 },
    trunk: { color: '#757575', roughness: 0.86 },
    soil: { color: '#6b6b6b', roughness: 0.95 },
    cropLeaf: { color: '#a8a8a8', roughness: 0.78 },
    flowerPetal: { color: '#d8d8d8', roughness: 0.72 },
    flowerCenter: { color: '#9e9e9e', roughness: 0.72 },
    metalDark: { color: '#585858', roughness: 0.48, metalness: 0.25 },
    glass: { color: '#8c8c8c', roughness: 0.18, metalness: 0.1 },
    chalkboard: { color: '#5a5a5a', roughness: 0.85 },
  },
  colour: {
    // Neutral, warm dreamy pastel palette matched directly to Park_v2.webp
    grass: { color: '#9ca864', roughness: 0.94 },
    path: { color: '#d8c0a2', roughness: 0.88 },
    stone: { color: '#b7b3ab', roughness: 0.84 },
    woodLight: { color: '#c48f5a', roughness: 0.74 },
    woodDark: { color: '#7a5438', roughness: 0.78 },
    grocerWall: { color: '#ebd8be', roughness: 0.82 },
    grocerRoof: { color: '#6d7f62', roughness: 0.78 },
    grocerTrim: { color: '#6b5e4c', roughness: 0.74 },
    kioskWall: { color: '#f0dcbe', roughness: 0.80 },
    kioskRoof: { color: '#8a6042', roughness: 0.76 },
    foliageMain: { color: '#7b8c52', roughness: 0.85 },
    foliageLight: { color: '#93a364', roughness: 0.84 },
    foliageBlossom: { color: '#e9acb6', roughness: 0.82 },
    bush: { color: '#70824b', roughness: 0.86 },
    trunk: { color: '#7a5942', roughness: 0.88 },
    soil: { color: '#6b4f3a', roughness: 0.96 },
    cropLeaf: { color: '#7c9452', roughness: 0.80 },
    flowerPetal: { color: '#f7efe0', roughness: 0.76 },
    flowerCenter: { color: '#e5be62', roughness: 0.72 },
    metalDark: { color: '#454846', roughness: 0.45, metalness: 0.28 },
    glass: { color: '#c0d6dc', roughness: 0.16, metalness: 0.12 },
    chalkboard: { color: '#3b3c39', roughness: 0.90 },
  },
}

/** The colour a role takes in a look, for parts that bake shading into instance colours. */
export const parkColor = (look: ParkLook, role: ParkRole) => PALETTE[look][role].color

export const ParkLookContext = createContext<ParkLook>('colour')
export const useParkLook = () => useContext(ParkLookContext)

/**
 * Whether lanterns cast real point lights. Off when the park is the view out of another scene:
 * each light costs every lit pixel there, and the glowing lantern glass already reads as light.
 */
export const ParkLanternLightsContext = createContext(true)
export const useParkLanternLights = () => useContext(ParkLanternLightsContext)

// ── Procedural Canvas Textures ───────────────────────────────────────────────

const texCache = new Map<string, THREE.CanvasTexture>()

function makeCanvasTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat?: [number, number],
): THREE.CanvasTexture {
  const hit = texCache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!, w, h)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(repeat[0], repeat[1])
  }
  texCache.set(key, tex)
  return tex
}

/** Soft painterly warm olive-sage meadow texture matching Park_v2.webp. */
export function getGrassTexture(look: ParkLook): THREE.CanvasTexture {
  return makeCanvasTex(
    `grass-v2:${look}`,
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = look === 'clay' ? '#9e9e9e' : '#9ca764'
      ctx.fillRect(0, 0, w, h)

      let seed = 1337
      const rand = () => {
        seed = (seed * 16807) % 2147483647
        return (seed - 1) / 2147483646
      }

      for (let i = 0; i < 420; i++) {
        const x = rand() * w
        const y = rand() * h
        const r = 18 + rand() * 44
        const warm = rand() > 0.48
        ctx.fillStyle = look === 'clay'
          ? (warm ? 'rgba(176,176,176,0.14)' : 'rgba(132,132,132,0.14)')
          : (warm ? 'rgba(175,182,110,0.20)' : 'rgba(128,142,84,0.18)')
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }

      for (let i = 0; i < 1200; i++) {
        const x = rand() * w
        const y = rand() * h
        ctx.fillStyle = look === 'clay'
          ? 'rgba(218,218,218,0.10)'
          : (rand() > 0.4 ? 'rgba(184,188,118,0.18)' : 'rgba(115,128,74,0.16)')
        ctx.fillRect(x, y, 2, 4 + rand() * 4)
      }
    },
    [8, 8],
  )
}

/** Warm sandy-beige paved clay footpath with subtle flagstone joints & fine grain. */
export function getPathTexture(look: ParkLook): THREE.CanvasTexture {
  return makeCanvasTex(
    `path-v2:${look}`,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = look === 'clay' ? '#cfcfcf' : '#d9c0a2'
      ctx.fillRect(0, 0, w, h)
      let seed = 4242
      const rand = () => {
        seed = (seed * 16807) % 2147483647
        return (seed - 1) / 2147483646
      }
      // Subtle warm paving slabs
      ctx.strokeStyle = look === 'clay' ? 'rgba(140,140,140,0.16)' : 'rgba(166,136,106,0.20)'
      ctx.lineWidth = 2
      for (let y = 0; y < h; y += 64) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
        ctx.stroke()
        const offset = (y / 64) % 2 === 0 ? 0 : 32
        for (let x = offset; x < w; x += 64) {
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(x, y + 64)
          ctx.stroke()
        }
      }
      for (let i = 0; i < 500; i++) {
        const x = rand() * w
        const y = rand() * h
        const r = 1 + rand() * 3.0
        ctx.fillStyle = look === 'clay'
          ? (rand() > 0.5 ? 'rgba(235,235,235,0.22)' : 'rgba(160,160,160,0.18)')
          : (rand() > 0.5 ? 'rgba(246,232,212,0.28)' : 'rgba(178,150,120,0.20)')
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    [4, 4],
  )
}

/** Cozy striped canvas awning texture with subtle woven fabric shading. */
export function getAwningTexture(look: ParkLook, accent = '#829b62'): THREE.CanvasTexture {
  return makeCanvasTex(`awning-v2:${look}:${accent}`, 256, 128, (ctx, w, h) => {
    const stripes = 10
    const sw = w / stripes
    for (let i = 0; i < stripes; i++) {
      if (look === 'clay') {
        ctx.fillStyle = i % 2 === 0 ? '#dfdfdf' : '#969696'
      } else {
        ctx.fillStyle = i % 2 === 0 ? '#f4ead6' : accent
      }
      ctx.fillRect(i * sw, 0, sw + 0.5, h)
    }
    // Soft sun-faded gradient across depth
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, 'rgba(255,250,240,0.12)')
    grad.addColorStop(0.85, 'rgba(0,0,0,0)')
    grad.addColorStop(1, 'rgba(40,30,20,0.16)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
  })
}

/** Handcrafted warm wood plank texture for the Matcha Kiosk roof, counter, and bridge. */
export function getWoodPlankTexture(look: ParkLook, tone: 'cedar' | 'honey' = 'cedar'): THREE.CanvasTexture {
  return makeCanvasTex(`wood:${look}:${tone}`, 256, 256, (ctx, w, h) => {
    if (look === 'clay') {
      ctx.fillStyle = tone === 'cedar' ? '#929292' : '#b8b8b8'
    } else {
      ctx.fillStyle = tone === 'cedar' ? '#8c6142' : '#c6915a'
    }
    ctx.fillRect(0, 0, w, h)

    let seed = tone === 'cedar' ? 771 : 319
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }

    // Plank seams
    const planks = 6
    const pw = w / planks
    for (let i = 0; i < planks; i++) {
      const shade = (rand() - 0.5) * 18
      ctx.fillStyle = shade > 0
        ? `rgba(255,245,230,${(shade / 255).toFixed(3)})`
        : `rgba(40,25,12,${(-shade / 255).toFixed(3)})`
      ctx.fillRect(i * pw, 0, pw, h)
      ctx.fillStyle = 'rgba(40,26,14,0.24)'
      ctx.fillRect(i * pw, 0, 2, h)
    }

    // Subtle organic wood grain streaks
    for (let i = 0; i < 160; i++) {
      const x = rand() * w
      const y = rand() * h
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,240,220,0.08)' : 'rgba(45,28,12,0.10)'
      ctx.fillRect(x, y, 1.5, 24 + rand() * 60)
    }
  })
}

/** Soft warm plaster stucco wall texture for Grocer and Matcha Kiosk walls. */
export function getPlasterTexture(look: ParkLook): THREE.CanvasTexture {
  return makeCanvasTex(`plaster:${look}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = look === 'clay' ? '#c6c6c6' : '#f0dcbe'
    ctx.fillRect(0, 0, w, h)
    let seed = 8821
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    for (let i = 0; i < 320; i++) {
      const x = rand() * w
      const y = rand() * h
      const r = 8 + rand() * 24
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.12)' : 'rgba(155,130,100,0.09)'
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}

/** Crisp chalkboard menu texture with handwritten chalk title & drink items. */
export function getChalkboardTexture(look: ParkLook): THREE.CanvasTexture {
  return makeCanvasTex(`chalk:${look}`, 256, 320, (ctx, w, h) => {
    ctx.fillStyle = look === 'clay' ? '#585858' : '#3a3c39'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = look === 'clay' ? '#d4d4d4' : '#f3ead8'
    ctx.lineWidth = 8
    ctx.strokeRect(14, 14, w - 28, h - 28)
    // Chalk menu lines
    ctx.fillStyle = look === 'clay' ? '#dedede' : '#f5edd9'
    ctx.fillRect(48, 52, w - 96, 12)
    ctx.fillStyle = look === 'clay' ? '#bdbdbd' : '#c9d8a2'
    ctx.fillRect(44, 98, w - 110, 8)
    ctx.fillRect(44, 134, w - 96, 8)
    ctx.fillRect(44, 170, w - 120, 8)
    ctx.fillRect(44, 206, w - 102, 8)
    // Tiny cup doodle at bottom
    ctx.strokeStyle = look === 'clay' ? '#e0e0e0' : '#f6e4b8'
    ctx.lineWidth = 5
    ctx.strokeRect(102, 240, 52, 42)
  })
}

export function ParkMat({
  role,
  map,
  ...rest
}: {
  role: ParkRole
  map?: THREE.Texture
} & Record<string, unknown>) {
  const look = useParkLook()
  const spec = PALETTE[look][role]
  return (
    <meshStandardMaterial
      color={map ? '#ffffff' : spec.color}
      roughness={spec.roughness}
      metalness={spec.metalness ?? 0}
      map={map}
      {...rest}
    />
  )
}
