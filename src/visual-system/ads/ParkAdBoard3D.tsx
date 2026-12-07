import { useMemo, useState } from 'react'
import * as THREE from 'three'
import { createRoundedBox } from '../park/park-geometry'
import { getWoodPlankTexture, ParkMat, useParkLanternLights, useParkLook, type ParkLook } from '../park/park-look'
import { GIRL_MAPS_AD, type SponsoredAd } from './adCatalog'

/**
 * Handcrafted 3D clay park noticeboard / wooden bulletin kiosk displaying a sponsored poster
 * (default: Girl Maps - Aesthetic Maps). Built with the exact clay geometry, cedar planks, stone
 * plinth, olive tiled roof overhang, hanging warm lantern, and potted flowers of the park so it
 * belongs naturally between the Grocer and Café near the trees.
 */

const posterCache = new Map<string, THREE.CanvasTexture>()

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath()
  ctx.moveTo(x, y + s * 0.7)
  ctx.bezierCurveTo(x - s * 1.1, y, x - s * 1.1, y - s * 0.9, x - s * 0.45, y - s * 0.9)
  ctx.bezierCurveTo(x - s * 0.1, y - s * 0.9, x, y - s * 0.55, x, y - s * 0.45)
  ctx.bezierCurveTo(x, y - s * 0.55, x + s * 0.1, y - s * 0.9, x + s * 0.45, y - s * 0.9)
  ctx.bezierCurveTo(x + s * 1.1, y - s * 0.9, x + s * 1.1, y, x, y + s * 0.7)
  ctx.closePath()
  ctx.fill()
}

function getNoticeboardPosterTexture(look: ParkLook, ad: SponsoredAd): THREE.CanvasTexture {
  const key = `${ad.id}:${look}`
  const hit = posterCache.get(key)
  if (hit) return hit

  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const isClay = look === 'clay'

  // Soft warm parchment/pastel poster background
  const bg = ctx.createLinearGradient(0, 0, 768, 512)
  if (isClay) {
    bg.addColorStop(0, '#dcdcdc')
    bg.addColorStop(1, '#c4c4c4')
  } else {
    bg.addColorStop(0, '#fff7f9')
    bg.addColorStop(0.55, '#f6f5e6')
    bg.addColorStop(1, '#edf4dd')
  }
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 768, 512)

  // Subtle decorative inner border
  ctx.strokeStyle = isClay ? '#9f9f9f' : '#e4cfb0'
  ctx.lineWidth = 10
  ctx.strokeRect(18, 18, 732, 476)

  // Left side: stylized rounded phone card showing an aesthetic Matcha + Cherry map
  const px = 48
  const py = 54
  const pw = 286
  const ph = 404
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(px, py, pw, ph, 32)
  ctx.fillStyle = isClay ? '#cfcfcf' : '#fef0f4'
  ctx.fill()
  ctx.lineWidth = 8
  ctx.strokeStyle = isClay ? '#888888' : '#7b5338'
  ctx.stroke()
  ctx.clip()

  // Pastel map blobs
  ctx.fillStyle = isClay ? '#bdbdbd' : '#d5e6b6'
  ctx.beginPath()
  ctx.ellipse(px + 74, py + 110, 88, 62, 0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = isClay ? '#c2c2c2' : '#d2e9f7'
  ctx.beginPath()
  ctx.moveTo(px - 10, py + 310)
  ctx.quadraticCurveTo(px + 110, py + 260, px + 200, py + 315)
  ctx.quadraticCurveTo(px + 250, py + 340, px + 300, py + 290)
  ctx.lineTo(px + 300, py + 420)
  ctx.lineTo(px - 10, py + 420)
  ctx.closePath()
  ctx.fill()

  // Crisp white pastel streets
  ctx.strokeStyle = isClay ? '#ececec' : '#ffffff'
  ctx.lineWidth = 16
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(px - 10, py + 170)
  ctx.quadraticCurveTo(px + 135, py + 152, px + 296, py + 188)
  ctx.moveTo(px + 122, py - 10)
  ctx.quadraticCurveTo(px + 144, py + 190, px + 130, py + 414)
  ctx.stroke()

  // Cherry-pink aesthetic route curve
  ctx.strokeStyle = isClay ? '#666666' : '#dc5478'
  ctx.lineWidth = 11
  ctx.beginPath()
  ctx.moveTo(px + 132, py + 345)
  ctx.lineTo(px + 135, py + 172)
  ctx.quadraticCurveTo(px + 136, py + 158, px + 154, py + 160)
  ctx.lineTo(px + 224, py + 172)
  ctx.stroke()

  // Start circle + heart pin
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(px + 132, py + 345, 13, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = isClay ? '#666666' : '#dc5478'
  ctx.lineWidth = 5
  ctx.stroke()

  ctx.fillStyle = isClay ? '#5d5d5d' : '#dc5478'
  drawHeart(ctx, px + 224, py + 144, 24)
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(px + 224, py + 139, 5, 0, Math.PI * 2)
  ctx.fill()

  // Top notch
  ctx.fillStyle = isClay ? '#888888' : '#7b5338'
  ctx.beginPath()
  ctx.roundRect(px + pw / 2 - 42, py + 12, 84, 14, 7)
  ctx.fill()
  ctx.restore()

  // Right side: Cozy editorial typography & theme dots
  const rx = 368
  ctx.fillStyle = isClay ? '#7d7d7d' : '#7ea245'
  ctx.beginPath()
  ctx.roundRect(rx, 66, 174, 38, 19)
  ctx.fill()
  ctx.fillStyle = '#fffdf8'
  ctx.font = '800 20px "Nunito", "Avenir Next", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('PARK NOTICE', rx + 87, 86)

  ctx.textAlign = 'left'
  ctx.fillStyle = isClay ? '#3f3f3f' : '#4a2e19'
  ctx.font = '900 58px Georgia, "Times New Roman", serif'
  ctx.fillText(ad.name, rx, 162)

  ctx.fillStyle = isClay ? '#636363' : '#c84b6d'
  ctx.font = '800 29px "Nunito", "Avenir Next", system-ui, sans-serif'
  ctx.fillText(ad.subtitle, rx, 212)

  ctx.fillStyle = isClay ? '#565656' : '#6c4d35'
  ctx.font = '700 22px "Nunito", "Avenir Next", system-ui, sans-serif'
  ctx.fillText('Matcha, Cherry Girl &', rx, 266)
  ctx.fillText('Lavender Dream themes.', rx, 296)

  // Five theme color swatches
  const swatches = isClay
    ? ['#888888', '#9c9c9c', '#767676', '#a8a8a8', '#8e8e8e']
    : ['#7ca942', '#e0587c', '#8b6cd1', '#e0a02b', '#5497d8']
  swatches.forEach((col, i) => {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(rx + 20 + i * 48, 352, 16, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 4
    ctx.stroke()
  })

  // App Store pill CTA
  ctx.fillStyle = isClay ? '#666666' : '#583822'
  ctx.beginPath()
  ctx.roundRect(rx, 396, 336, 56, 28)
  ctx.fill()
  ctx.fillStyle = '#fff8eb'
  ctx.font = '800 24px "Nunito", "Avenir Next", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('Tap to view on App Store ↗', rx + 168, 425)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  posterCache.set(key, texture)
  return texture
}

export interface ParkAdBoard3DProps {
  position?: [number, number, number]
  rotationY?: number
  lanternGlow: number
  ad?: SponsoredAd
  scale?: number
  onSelect?: (ad: SponsoredAd) => void
}

export function ParkAdBoard3D({
  position = [0, 0, 0],
  rotationY = 0,
  lanternGlow,
  ad = GIRL_MAPS_AD,
  scale = 1,
  onSelect,
}: ParkAdBoard3DProps) {
  const look = useParkLook()
  const lights = useParkLanternLights()
  const isClay = look === 'clay'
  const [hovered, setHovered] = useState(false)

  const posterTex = useMemo(() => getNoticeboardPosterTexture(look, ad), [look, ad])
  const cedarTex = useMemo(() => getWoodPlankTexture(look, 'cedar'), [look])
  const honeyTex = useMemo(() => getWoodPlankTexture(look, 'honey'), [look])

  const geom = useMemo(() => ({
    plinth: createRoundedBox(2.58, 0.16, 0.86, 0.06),
    post: createRoundedBox(0.18, 2.38, 0.18, 0.045),
    crossBeam: createRoundedBox(2.38, 0.15, 0.15, 0.04),
    boardBack: createRoundedBox(2.14, 1.44, 0.14, 0.05),
    roofSlope: createRoundedBox(2.74, 0.12, 0.78, 0.045),
    ridge: createRoundedBox(2.82, 0.12, 0.15, 0.045),
    ledge: createRoundedBox(2.26, 0.09, 0.24, 0.03),
  }), [])

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (onSelect) {
      onSelect(ad)
    } else if (typeof window !== 'undefined') {
      window.open(ad.url, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      scale={hovered ? scale * 1.02 : scale}
      onClick={handleClick}
      onPointerOver={e => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = ''
      }}
    >
      {/* Rounded stone garden base plinth */}
      <mesh geometry={geom.plinth} position={[0, 0.08, 0]} castShadow receiveShadow>
        <ParkMat role="stone" />
      </mesh>

      {/* Two carved cedar timber posts + diagonal knee braces */}
      {[-1.02, 1.02].map((x, idx) => (
        <group key={idx} position={[x, 0, 0]}>
          <mesh geometry={geom.post} position={[0, 1.24, 0]} castShadow receiveShadow>
            <ParkMat role="woodDark" map={cedarTex} />
          </mesh>
          {/* Decorative wooden foot collar */}
          <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.25, 0.18, 0.25]} />
            <ParkMat role="woodDark" />
          </mesh>
          {/* Diagonal timber brace under eaves */}
          <mesh position={[idx === 0 ? 0.16 : -0.16, 2.04, 0]} rotation={[0, 0, idx === 0 ? -0.68 : 0.68]} castShadow>
            <boxGeometry args={[0.09, 0.42, 0.09]} />
            <ParkMat role="woodDark" />
          </mesh>
        </group>
      ))}

      {/* Lower & upper horizontal timber rails */}
      <mesh geometry={geom.crossBeam} position={[0, 0.66, 0]} castShadow receiveShadow>
        <ParkMat role="woodDark" map={cedarTex} />
      </mesh>
      <mesh geometry={geom.crossBeam} position={[0, 2.22, 0]} castShadow receiveShadow>
        <ParkMat role="woodDark" map={cedarTex} />
      </mesh>

      {/* Honey-oak framed bulletin board backing + bottom ledge */}
      <mesh geometry={geom.boardBack} position={[0, 1.44, 0]} castShadow receiveShadow>
        <ParkMat role="woodLight" map={honeyTex} />
      </mesh>
      <mesh geometry={geom.ledge} position={[0, 0.72, 0.08]} castShadow receiveShadow>
        <ParkMat role="woodLight" map={honeyTex} />
      </mesh>

      {/* Crisp front poster canvas (lightly glowing at dusk so it stays legible) */}
      <mesh position={[0, 1.44, 0.076]}>
        <planeGeometry args={[1.94, 1.28]} />
        <meshStandardMaterial
          map={posterTex}
          emissive={isClay ? '#ffffff' : '#fff0d8'}
          emissiveMap={posterTex}
          emissiveIntensity={0.12 + lanternGlow * 0.68}
          roughness={0.62}
        />
      </mesh>
      {/* Back wooden panel slats for 360° camera view */}
      <mesh position={[0, 1.44, -0.076]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.94, 1.28]} />
        <ParkMat role="woodLight" map={honeyTex} />
      </mesh>

      {/* Four brass corner pins holding the poster */}
      {[[-0.88, 2.0], [0.88, 2.0], [-0.88, 0.88], [0.88, 0.88]].map(([px, py], i) => (
        <mesh key={i} position={[px, py, 0.09]} castShadow>
          <sphereGeometry args={[0.032, 10, 8]} />
          <meshStandardMaterial color={isClay ? '#c2c2c2' : '#e0b148'} metalness={0.65} roughness={0.32} />
        </mesh>
      ))}

      {/* Miniature gabled olive-green clay roof overhang */}
      <group position={[0, 2.48, 0]}>
        <mesh geometry={geom.roofSlope} position={[0, 0, 0.3]} rotation={[0.48, 0, 0]} castShadow receiveShadow>
          <ParkMat role="grocerRoof" />
        </mesh>
        <mesh geometry={geom.roofSlope} position={[0, 0, -0.3]} rotation={[-0.48, 0, 0]} castShadow receiveShadow>
          <ParkMat role="grocerRoof" />
        </mesh>
        <mesh geometry={geom.ridge} position={[0, 0.22, 0]} castShadow>
          <ParkMat role="woodDark" />
        </mesh>
      </group>

      {/* Warm paper lantern suspended beneath the right eave */}
      <group position={[1.18, 2.08, 0.34]}>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.18, 8]} />
          <ParkMat role="metalDark" />
        </mesh>
        <mesh castShadow>
          <capsuleGeometry args={[0.088, 0.12, 10, 14]} />
          <meshStandardMaterial
            color="#fff6de"
            emissive="#ffbe55"
            emissiveIntensity={0.55 + lanternGlow * 2.4}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <coneGeometry args={[0.12, 0.07, 12]} />
          <ParkMat role="metalDark" />
        </mesh>
        {lights && lanternGlow > 0.06 && (
          <pointLight color="#ffbf66" intensity={lanternGlow * 2.6} distance={7.5} decay={2} />
        )}
      </group>

      {/* Small terracotta flower pots flanking the base so it blends into the grass */}
      {[-1.24, 1.24].map((px, i) => (
        <group key={i} position={[px, 0.02, 0.18]}>
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.19, 0.14, 0.32, 16]} />
            <meshStandardMaterial color={isClay ? '#a8a8a8' : '#c07c50'} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.38, 0]} castShadow>
            <sphereGeometry args={[0.2, 12, 10]} />
            <ParkMat role={i === 0 ? 'bush' : 'foliageLight'} />
          </mesh>
          <mesh position={[i === 0 ? 0.08 : -0.08, 0.48, 0.06]} castShadow>
            <sphereGeometry args={[0.07, 10, 8]} />
            <meshStandardMaterial color={isClay ? '#d8d8d8' : '#f5aec4'} roughness={0.75} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
