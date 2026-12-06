import { createContext, useContext } from 'react'
import type { ThreeElements } from '@react-three/fiber'
import * as THREE from 'three'

export type Look = 'clay' | 'colour'

export type Role =
  | 'wood' | 'woodDark' | 'cloth' | 'paper' | 'lanternFrame'
  | 'branch' | 'petal' | 'petalCore'
  | 'cat' | 'catAccent' | 'catInk' | 'bell'
  | 'tin' | 'tinLid' | 'tray' | 'powder' | 'mat'
  | 'ceramic' | 'bamboo' | 'thread' | 'vase' | 'leaf'
  | 'droplet' | 'backdrop'
  | 'terracotta' | 'brass' | 'bulb' | 'amber' | 'cushion' | 'oak' | 'soil' | 'indigo'

type Spec = { color: string; roughness?: number; metalness?: number }

const grey = (color: string): Spec => ({ color, roughness: 0.92 })

const PALETTE: Record<Look, Record<Role, Spec>> = {
  clay: {
    wood: grey('#868686'), woodDark: grey('#7f7f7f'), cloth: grey('#8c8c8c'),
    paper: { color: '#ffffff', roughness: 0.85 }, lanternFrame: grey('#7c7c7c'),
    branch: grey('#848484'), petal: grey('#cacaca'), petalCore: grey('#b2b2b2'),
    cat: grey('#8c8c8c'), catAccent: grey('#848484'), catInk: grey('#565656'), bell: grey('#8c8c8c'),
    tin: grey('#8a8a8a'), tinLid: grey('#8e8e8e'), tray: grey('#848484'), powder: grey('#8f8f8f'), mat: grey('#8c8c8c'),
    ceramic: grey('#8c8c8c'), bamboo: grey('#929292'), thread: grey('#747474'), vase: grey('#8a8a8a'), leaf: grey('#ababab'),
    droplet: { color: '#8f8f8f', roughness: 0.3 }, backdrop: { color: '#ededed', roughness: 1 },
    terracotta: grey('#8a8a8a'), brass: grey('#9a9a9a'), bulb: { color: '#ffffff', roughness: 0.4 },
    amber: { color: '#e0e0e0', roughness: 0.5 }, cushion: grey('#b0b0b0'), oak: grey('#8e8e8e'), soil: grey('#6a6a6a'), indigo: grey('#6e6e6e'),
  },
  colour: {
    wood: { color: '#b27a48', roughness: 0.72 }, woodDark: { color: '#7b4d32', roughness: 0.74 },
    cloth: { color: '#8f9f5d', roughness: 0.96 }, paper: { color: '#ffffff', roughness: 0.85 },
    lanternFrame: { color: '#5a3923', roughness: 0.7 },
    branch: { color: '#6a4631', roughness: 0.85 }, petal: { color: '#f5b8c9', roughness: 0.7 }, petalCore: { color: '#f2cf72', roughness: 0.6 },
    cat: { color: '#f6efe2', roughness: 0.42 }, catAccent: { color: '#d4554b', roughness: 0.5 },
    catInk: { color: '#4d2d1d', roughness: 0.6 }, bell: { color: '#e9b23a', roughness: 0.32, metalness: 0.85 },
    tin: { color: '#718f40', roughness: 0.48 }, tinLid: { color: '#5f7c35', roughness: 0.44 },
    tray: { color: '#6b4a33', roughness: 0.7 }, powder: { color: '#7fa33b', roughness: 1 }, mat: { color: '#c2b283', roughness: 0.95 },
    ceramic: { color: '#efe6d4', roughness: 0.4 }, bamboo: { color: '#dcbd6f', roughness: 0.58 },
    thread: { color: '#3a2a1d', roughness: 0.8 }, vase: { color: '#ddd0bb', roughness: 0.45 }, leaf: { color: '#6f9a45', roughness: 0.6 },
    droplet: { color: '#8db146', roughness: 0.25 }, backdrop: { color: '#f0e2cb', roughness: 1 },
    terracotta: { color: '#c27a4e', roughness: 0.82 }, brass: { color: '#d4a548', roughness: 0.3, metalness: 0.85 },
    bulb: { color: '#fff1c4', roughness: 0.3 }, amber: { color: '#f0a64a', roughness: 0.4 },
    cushion: { color: '#f1c7cf', roughness: 0.95 }, oak: { color: '#c08a55', roughness: 0.7 }, soil: { color: '#5b3f2c', roughness: 1 }, indigo: { color: '#34466b', roughness: 0.9 },
  },
}

/** Light rig per look. The clay rig is neutral; the colour rig is warm, with glowing lanterns. */
export const RIG = {
  clay: {
    background: '#ededed', envBase: '#8a8a8a',
    envTop: 2.0, envTopColor: '#ffffff', envSide: 1.2, envSideColor: '#ffffff',
    key: 2.3, keyColor: '#ffffff',
    paneEmissive: '#ffffff', paneGlow: 0.14, lantern: 0.3, lanternColor: '#ffffff', bloom: 0,
  },
  colour: {
    background: '#f0e2cb', envBase: '#9a8368',
    envTop: 2.0, envTopColor: '#fff1dc', envSide: 1.5, envSideColor: '#ffd9a6',
    key: 2.5, keyColor: '#ffe8cc',
    paneEmissive: '#ffb25c', paneGlow: 1.7, lantern: 3.0, lanternColor: '#ffb866', bloom: 0.5,
  },
} as const

export const LIQUID = {
  clay: { deep: '#646464', tea: '#848484', froth: '#bdbdbd' },
  colour: { deep: '#4b7422', tea: '#7fa83a', froth: '#cfe39a' },
} as const

export const LookContext = createContext<Look>('clay')
export const useLook = () => useContext(LookContext)

// ── Canvas-made textures ────────────────────────────────────────────────────

const cache = new Map<string, THREE.CanvasTexture>()

function canvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
  setup?: (texture: THREE.CanvasTexture) => void,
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
  setup?.(texture)
  cache.set(key, texture)
  return texture
}

/** Small seeded generator so every texture is identical on each load. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const tile = (repeatX: number, repeatY: number) => (texture: THREE.CanvasTexture) => {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(repeatX, repeatY)
}

/** The two-leaf mark printed on the middle noren banner. */
export function leafMarkTexture(look: Look, clothColour?: string) {
  const cloth = look === 'colour' && clothColour ? clothColour : PALETTE[look].cloth.color
  const ink = look === 'clay' ? '#c2c2c2' : '#f2e9cd'
  return canvasTexture(`leaf:${look}:${cloth}`, 512, 448, (ctx, w, h) => {
    ctx.fillStyle = cloth
    ctx.fillRect(0, 0, w, h)
    ctx.translate(w / 2 - 6, h * 0.6)
    ctx.scale(1.42, 1.42)
    ctx.fillStyle = ink
    ctx.strokeStyle = ink
    ctx.lineCap = 'round'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(0, 62)
    ctx.quadraticCurveTo(-3, 36, 0, 14)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-2, 16)
    ctx.bezierCurveTo(-58, 8, -76, -44, -66, -72)
    ctx.bezierCurveTo(-26, -66, 0, -32, -2, 16)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(3, 16)
    ctx.bezierCurveTo(8, -42, 42, -88, 82, -98)
    ctx.bezierCurveTo(92, -46, 58, 6, 3, 16)
    ctx.fill()
  })
}

/** Lantern paper: brightest in the middle, falling off towards the frame. */
export function paperTexture(look: Look) {
  const [centre, edge] = look === 'clay' ? ['#f4f4f4', '#c6c6c6'] : ['#fff4d2', '#efbd74']
  return canvasTexture(`paper:${look}`, 128, 128, (ctx, w, h) => {
    const glow = ctx.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.72)
    glow.addColorStop(0, centre)
    glow.addColorStop(1, edge)
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
  })
}

function woodTexture(vertical: boolean) {
  return canvasTexture(`wood:${vertical}`, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#f5f1ea'
    ctx.fillRect(0, 0, w, h)
    const random = seeded(7)
    // Broad tonal bands, as if the surface were joined from several boards
    for (let y = 0; y < h; y += 40 + random() * 50) {
      const band = 24 + random() * 70
      ctx.fillStyle = random() > 0.5 ? `rgba(120, 72, 32, ${0.04 + random() * 0.07})` : `rgba(255, 246, 228, ${0.08 + random() * 0.1})`
      ctx.fillRect(0, y, w, band)
    }
    // A few knots with rings swirling around them
    for (let k = 0; k < 3; k++) {
      const kx = random() * w
      const ky = random() * h
      for (let r = 2; r < 16; r += 3) {
        ctx.strokeStyle = `rgba(80, 44, 18, ${0.22 - r * 0.011})`
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.ellipse(kx, ky, r * 2.4, r * 0.8, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.fillStyle = 'rgba(70, 38, 14, 0.35)'
      ctx.beginPath()
      ctx.ellipse(kx, ky, 4, 1.6, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    for (let i = 0; i < 150; i++) {
      const y = random() * h
      const sway = 1 + random() * 3
      const cycles = 1 + Math.floor(random() * 3)
      const phase = random() * Math.PI * 2
      ctx.strokeStyle = `rgba(70, 40, 18, ${0.06 + random() * 0.16})`
      ctx.lineWidth = 0.6 + random() * 2.4
      for (const offset of [-h, 0, h]) {
        ctx.beginPath()
        for (let x = 0; x <= w; x += 8) {
          const yy = y + offset + Math.sin((x / w) * Math.PI * 2 * cycles + phase) * sway
          if (x === 0) ctx.moveTo(x, yy)
          else ctx.lineTo(x, yy)
        }
        ctx.stroke()
      }
    }
  }, texture => {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    if (vertical) {
      texture.repeat.set(1.3, 0.35)
      texture.center.set(0.5, 0.5)
      texture.rotation = Math.PI / 2
    } else {
      texture.repeat.set(0.35, 1.3)
    }
  })
}

function wovenTexture() {
  return canvasTexture('woven', 64, 64, (ctx, w) => {
    const cell = w / 2
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 2; i++) {
        const across = (i + j) % 2 === 0
        const shade = across
          ? ctx.createLinearGradient(0, j * cell, 0, (j + 1) * cell)
          : ctx.createLinearGradient(i * cell, 0, (i + 1) * cell, 0)
        shade.addColorStop(0, '#c9c0ac')
        shade.addColorStop(0.5, '#ffffff')
        shade.addColorStop(1, '#c4baa5')
        ctx.fillStyle = shade
        ctx.fillRect(i * cell, j * cell, cell, cell)
      }
    }
  }, tile(7, 7))
}

/** Speckled stoneware; with `glaze` the lower half is dipped in green with a wavy edge. */
function ceramicTexture(glaze: boolean) {
  return canvasTexture(`ceramic:${glaze}`, 512, 256, (ctx, w, h) => {
    ctx.fillStyle = glaze ? '#ece2cf' : '#ffffff'
    ctx.fillRect(0, 0, w, h)
    if (glaze) {
      const turn = (x: number) => (x / w) * Math.PI * 2
      const edge = (x: number) => h * 0.5 + Math.sin(turn(x) * 3 + 0.6) * 16 + Math.sin(turn(x) * 7 + 2.1) * 7
      const dip = ctx.createLinearGradient(0, h * 0.4, 0, h)
      dip.addColorStop(0, '#8aa64d')
      dip.addColorStop(1, '#5d7b31')
      ctx.fillStyle = dip
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w; x += 4) ctx.lineTo(x, edge(x))
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fill()
      // Glaze pools and runs below the dip line, and varies in depth across the bowl
      const runs = seeded(5)
      for (let i = 0; i < 26; i++) {
        const x = runs() * w
        const top = edge(x) - 2
        const length = 10 + runs() * 34
        const width = 4 + runs() * 7
        const run = ctx.createLinearGradient(0, top, 0, top + length)
        run.addColorStop(0, '#5d7b31')
        run.addColorStop(1, 'rgba(93, 123, 49, 0)')
        ctx.fillStyle = run
        ctx.beginPath()
        ctx.ellipse(x, top + length / 2, width / 2, length / 2, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = `rgba(${runs() > 0.5 ? '40, 70, 20' : '170, 200, 120'}, ${0.06 + runs() * 0.08})`
        ctx.beginPath()
        ctx.ellipse(runs() * w, h * 0.6 + runs() * h * 0.4, 20 + runs() * 40, 8 + runs() * 16, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    const random = seeded(glaze ? 21 : 9)
    // Faint crazing in the glaze
    ctx.strokeStyle = 'rgba(120, 100, 70, 0.12)'
    ctx.lineWidth = 0.6
    for (let i = 0; i < 60; i++) {
      let x = random() * w
      let y = random() * h * 0.55
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let k = 0; k < 4; k++) {
        x += (random() - 0.5) * 22
        y += (random() - 0.5) * 22
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    for (let i = 0; i < 520; i++) {
      ctx.fillStyle = `rgba(110, 86, 58, ${0.12 + random() * 0.3})`
      ctx.beginPath()
      ctx.arc(random() * w, random() * h, 0.5 + random() * 1.4, 0, Math.PI * 2)
      ctx.fill()
    }
  }, glaze ? tile(1, 1) : tile(2, 1))
}

/** A washi tea label: cream paper with a green band and a little stamp. */
function labelTexture() {
  return canvasTexture('tin-label', 256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f2e8d0'
    ctx.fillRect(0, 0, w, h)
    const random = seeded(3)
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `rgba(150, 120, 80, ${random() * 0.12})`
      ctx.fillRect(random() * w, random() * h, 1 + random() * 3, 1)
    }
    ctx.fillStyle = '#5f7c35'
    ctx.fillRect(0, 6, w, 4)
    ctx.fillRect(0, h - 10, w, 4)
    for (const x of [w * 0.25, w * 0.75]) {
      ctx.fillStyle = '#b6423a'
      ctx.fillRect(x - 9, h / 2 - 9, 18, 18)
      ctx.fillStyle = '#f2e8d0'
      ctx.fillRect(x - 5, h / 2 - 1, 10, 2)
      ctx.fillRect(x - 1, h / 2 - 5, 2, 10)
    }
  })
}

const TEXTURES = {
  label: labelTexture,
  wood: () => woodTexture(false),
  woodV: () => woodTexture(true),
  woven: wovenTexture,
  ceramic: () => ceramicTexture(false),
  glaze: () => ceramicTexture(true),
}
export type TexName = keyof typeof TEXTURES

// ── Material ────────────────────────────────────────────────────────────────

type MatProps = ThreeElements['meshStandardMaterial'] & {
  role: Role
  /** Surface texture, used by the colour look only. */
  tex?: TexName
}

/** One material for every surface: the role picks the colour from the active look. */
export function Mat({ role, tex, ...over }: MatProps) {
  const look = useLook()
  const spec = PALETTE[look][role]
  const map = look === 'colour' && tex ? TEXTURES[tex]() : null
  return (
    // Keyed so a look change rebuilds the material; adding or dropping a map needs a recompile
    <meshStandardMaterial
      key={`${look}:${role}:${tex ?? ''}`}
      color={map && (tex === 'glaze' || tex === 'label') ? '#ffffff' : spec.color}
      roughness={spec.roughness ?? 0.9}
      metalness={spec.metalness ?? 0}
      map={map}
      {...over}
    />
  )
}
