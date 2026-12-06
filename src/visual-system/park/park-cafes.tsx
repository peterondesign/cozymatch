import { useMemo } from 'react'
import * as THREE from 'three'
import { Character } from '../characters/character-props'
import { GUEST_PROFILES } from '../characters/character-profiles'
import { FairyLights, FlowerBasket, HangingIvy, HangingSign } from '../cafe/decor/decor'
import { LookContext as StallLookContext } from '../cafe/stall/look'
import { AWNING_COLOURS } from '../cafe/stall/props'
import { createRoundedBox } from './park-geometry'
import {
  getPlasterTexture,
  getWoodPlankTexture,
  ParkMat,
  useParkLanternLights,
  useParkLook,
  type ParkLook,
} from './park-look'

/**
 * Three distinct procedural café architectures for the park, matched closely to their shop preview
 * artwork (`starter-stand.png`, `matcha-cafe.png`, `tea-house.png`):
 * - `size_small`: Cozy wooden stand with green steaming-cup canvas awning, hanging leaf lantern,
 *   vertical "茶" banner, wooden stools & matcha whisk counter.
 * - `size_medium`: Arched wave-curved green ceramic-tile roof with climbing ivy, cloud-shaped cup
 *   signboard, tall arched glass storefront, 3-panel noren, curved pastry display case & pink hydrangeas.
 * - `size_large`: Grand two-story pagoda tea house with upturned gold-tipped green tile roofs,
 *   golden spire finial, upper shoji balcony & sakura lanterns, circular moon-gate entrance with
 *   flanking circular lattice windows, stone toro lanterns, sakura tree, bamboo water basin & zen gravel.
 */

const CAFE_BARISTA = GUEST_PROFILES[0]
const NO_DECOR: readonly string[] = []

const texCache = new Map<string, THREE.CanvasTexture>()
function makeCanvasTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const hit = texCache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!, w, h)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  texCache.set(key, tex)
  return tex
}

/** Green canvas awning with white steaming teacup mark (matches starter-stand.png). */
function getSmallAwningTex(look: ParkLook, accent: string) {
  const bg = look === 'clay' ? '#a6a6a6' : accent
  const ink = look === 'clay' ? '#ededed' : '#fbf6e8'
  return makeCanvasTex(`small-awning:${look}:${bg}`, 512, 320, (ctx, w, h) => {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    // Subtle woven canvas texture
    ctx.fillStyle = 'rgba(255,255,255,0.06)'
    for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2)
    // Cream bottom border line
    ctx.fillStyle = ink
    ctx.fillRect(0, h - 18, w, 6)
    // Centered white steaming teacup icon
    ctx.strokeStyle = ink
    ctx.fillStyle = ink
    ctx.lineWidth = 14
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(w / 2, h * 0.56, 62, 0.08 * Math.PI, 0.92 * Math.PI)
    ctx.closePath()
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(w / 2, h * 0.56, 62, 16, 0, 0, Math.PI * 2)
    ctx.stroke()
    // Cup handle
    ctx.beginPath()
    ctx.arc(w / 2 + 66, h * 0.64, 22, -Math.PI * 0.45, Math.PI * 0.45)
    ctx.stroke()
    // Three steam curls
    for (const dx of [-26, 0, 26]) {
      ctx.beginPath()
      ctx.moveTo(w / 2 + dx, h * 0.41)
      ctx.bezierCurveTo(w / 2 + dx - 12, h * 0.33, w / 2 + dx + 12, h * 0.27, w / 2 + dx, h * 0.19)
      ctx.stroke()
    }
  })
}

/** Vertical cream banner with "茶" & matcha leaf (matches starter-stand.png). */
function getTeaBannerTex(look: ParkLook) {
  const bg = look === 'clay' ? '#d4d4d4' : '#f4e8ca'
  const ink = look === 'clay' ? '#686868' : '#586e2e'
  return makeCanvasTex(`tea-banner:${look}`, 256, 384, (ctx, w, h) => {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = look === 'clay' ? '#b0b0b0' : '#d5c095'
    ctx.lineWidth = 10
    ctx.strokeRect(10, 10, w - 20, h - 20)
    ctx.fillStyle = ink
    ctx.font = 'bold 148px "Hiragino Mincho ProN", "Yu Mincho", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('茶', w / 2, h * 0.42)
    // Leaf underneath
    ctx.beginPath()
    ctx.moveTo(w / 2 - 40, h * 0.8)
    ctx.quadraticCurveTo(w / 2 - 12, h * 0.68, w / 2 + 44, h * 0.7)
    ctx.quadraticCurveTo(w / 2 + 20, h * 0.86, w / 2 - 40, h * 0.8)
    ctx.fill()
  })
}

/** Glowing cloud-shaped signboard with dark-brown steaming matcha cup (matches matcha-cafe.png). */
function getMediumSignTex(look: ParkLook) {
  const bg = look === 'clay' ? '#dfdfdf' : '#fff5dd'
  const cup = look === 'clay' ? '#707070' : '#654126'
  const leaf = look === 'clay' ? '#a0a0a0' : '#7ba040'
  return makeCanvasTex(`med-sign:${look}`, 512, 320, (ctx, w, h) => {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    // Matcha cup silhouette
    ctx.fillStyle = cup
    ctx.beginPath()
    ctx.moveTo(w * 0.3, h * 0.48)
    ctx.lineTo(w * 0.7, h * 0.48)
    ctx.quadraticCurveTo(w * 0.68, h * 0.85, w * 0.5, h * 0.85)
    ctx.quadraticCurveTo(w * 0.32, h * 0.85, w * 0.3, h * 0.48)
    ctx.fill()
    // Matcha surface
    ctx.fillStyle = leaf
    ctx.beginPath()
    ctx.ellipse(w * 0.5, h * 0.49, w * 0.18, h * 0.055, 0, 0, Math.PI * 2)
    ctx.fill()
    // Handle
    ctx.strokeStyle = cup
    ctx.lineWidth = 18
    ctx.beginPath()
    ctx.arc(w * 0.7, h * 0.61, 34, -Math.PI * 0.45, Math.PI * 0.45)
    ctx.stroke()
    // Twin leaf emblem on cup
    ctx.fillStyle = look === 'clay' ? '#c8c8c8' : '#a8ca65'
    ctx.beginPath()
    ctx.ellipse(w * 0.48, h * 0.67, 16, 26, -0.45, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(w * 0.53, h * 0.68, 12, 20, 0.55, 0, Math.PI * 2)
    ctx.fill()
    // Three steam lines
    ctx.strokeStyle = cup
    ctx.lineWidth = 14
    ctx.lineCap = 'round'
    for (const dx of [-38, 0, 38]) {
      ctx.beginPath()
      ctx.moveTo(w * 0.5 + dx, h * 0.37)
      ctx.bezierCurveTo(w * 0.5 + dx - 14, h * 0.28, w * 0.5 + dx + 14, h * 0.2, w * 0.5 + dx, h * 0.12)
      ctx.stroke()
    }
  })
}

/** Dark cedar signboard with gold "茶" & twin green leaves (matches tea-house.png). */
function getTeaHouseSignTex(look: ParkLook) {
  const bg = look === 'clay' ? '#7a7a7a' : '#5e3c23'
  const gold = look === 'clay' ? '#ededed' : '#f7e1a0'
  const leaf = look === 'clay' ? '#bcbcbc' : '#85ab47'
  return makeCanvasTex(`large-sign:${look}`, 512, 256, (ctx, w, h) => {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = look === 'clay' ? '#a0a0a0' : '#8d5b34'
    ctx.lineWidth = 16
    ctx.strokeRect(8, 8, w - 16, h - 16)
    ctx.fillStyle = gold
    ctx.font = 'bold 148px "Hiragino Mincho ProN", "Yu Mincho", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('茶', w / 2, h * 0.53)
    // Flanking leaves
    ctx.fillStyle = leaf
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(w / 2 + side * 142, h * 0.54)
      ctx.scale(side, 1)
      ctx.beginPath()
      ctx.ellipse(0, 0, 28, 16, -0.35, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  })
}

/** Warm shoji lattice texture for windows (tea-house.png & small stand). */
function getShojiTex(look: ParkLook, cols = 4, rows = 4) {
  const paper = look === 'clay' ? '#dedede' : '#ffe6a8'
  const bar = look === 'clay' ? '#7a7a7a' : '#6c4427'
  return makeCanvasTex(`shoji:${look}:${cols}x${rows}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = bar
    const bw = 10
    for (let i = 1; i < cols; i++) ctx.fillRect((w / cols) * i - bw / 2, 0, bw, h)
    for (let j = 1; j < rows; j++) ctx.fillRect(0, (h / rows) * j - bw / 2, w, bw)
    ctx.strokeStyle = bar
    ctx.lineWidth = 16
    ctx.strokeRect(0, 0, w, h)
  })
}

/** Green glazed ceramic roof tile texture for Medium Café & Large Tea House. */
function getTileRoofTex(look: ParkLook) {
  const base = look === 'clay' ? '#8c8c8c' : '#568553'
  const hi = look === 'clay' ? '#a6a6a6' : '#6c9d65'
  const groove = look === 'clay' ? '#686868' : '#3d633c'
  return makeCanvasTex(`tile-roof:${look}`, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, w, h)
    const cols = 10
    const colW = w / cols
    for (let c = 0; c < cols; c++) {
      const grad = ctx.createLinearGradient(c * colW, 0, (c + 1) * colW, 0)
      grad.addColorStop(0, groove)
      grad.addColorStop(0.25, base)
      grad.addColorStop(0.55, hi)
      grad.addColorStop(0.88, base)
      grad.addColorStop(1, groove)
      ctx.fillStyle = grad
      ctx.fillRect(c * colW, 0, colW, h)
    }
    // Horizontal tile course seams
    ctx.fillStyle = 'rgba(25, 42, 24, 0.28)'
    for (let y = 0; y < h; y += 64) ctx.fillRect(0, y, w, 5)
    ctx.fillStyle = 'rgba(235, 255, 225, 0.14)'
    for (let y = 5; y < h; y += 64) ctx.fillRect(0, y, w, 3)
  })
}

/** Shared exterior decor wrapper positioned cleanly for each café size. */
function ExteriorStallDecor({
  decor,
  look,
  width,
  eaveY,
  frontZ,
  postZ,
}: {
  decor: readonly string[]
  look: ParkLook
  width: number
  eaveY: number
  frontZ: number
  postZ: number
}) {
  const half = width * 0.5
  return (
    <StallLookContext.Provider value={look}>
      {decor.includes('exterior_fairy') && (
        <FairyLights
          anchors={[-half, -half * 0.34, half * 0.34, half]}
          y={eaveY}
          z={frontZ}
          sag={0.13}
          count={20}
          size={0.55}
        />
      )}
      {decor.includes('exterior_ivy') && (
        <HangingIvy
          posts={[[-half * 0.94, postZ], [half * 0.94, postZ]]}
          postRadius={0.1}
          top={eaveY + 0.25}
          height={eaveY + 0.15}
          curtains={[-half * 0.85, -half * 0.45, half * 0.45, half * 0.85]}
          curtainZ={frontZ}
          size={0.45}
          beamVine={false}
        />
      )}
      {decor.includes('exterior_baskets') && (
        <>
          <FlowerBasket position={[-half * 0.98, eaveY - 0.18, frontZ - 0.12]} scale={0.52} />
          <FlowerBasket position={[half * 0.98, eaveY - 0.18, frontZ - 0.12]} scale={0.52} seed={4} />
        </>
      )}
      {decor.includes('exterior_sign') && (
        <HangingSign position={[-half - 0.28, eaveY + 0.2, frontZ - 0.12]} rotationY={Math.PI / 2} scale={0.78} />
      )}
    </StallLookContext.Provider>
  )
}

export interface CafeExteriorProps {
  position?: [number, number, number]
  rotationY?: number
  lanternGlow: number
  decor?: readonly string[]
}

// ═══════════════════════════════════════════════════════════════════════════════
// 1. SMALL CAFÉ — Matches `starter-stand.png`
// Cozy wooden cedar stand, green steaming-cup canvas awning, rope-lashed ridge,
// left oval leaf lantern, right "茶" hanging banner, wooden stools & whisk props
// ═══════════════════════════════════════════════════════════════════════════════

export function SmallMatchaStand({
  position = [0, 0, 0],
  rotationY = 0,
  lanternGlow,
  decor = NO_DECOR,
}: CafeExteriorProps) {
  const lights = useParkLanternLights()
  const look = useParkLook()
  const isClay = look === 'clay'
  const awningAccent = decor.map(id => AWNING_COLOURS[id]).find(Boolean) ?? '#7f9d45'
  const awningTex = useMemo(() => getSmallAwningTex(look, awningAccent), [look, awningAccent])
  const bannerTex = useMemo(() => getTeaBannerTex(look), [look])
  const shojiTex = useMemo(() => getShojiTex(look, 2, 2), [look])
  const cedarTex = useMemo(() => getWoodPlankTexture(look, 'cedar'), [look])
  const honeyTex = useMemo(() => getWoodPlankTexture(look, 'honey'), [look])

  const geom = useMemo(() => ({
    basePlinth: createRoundedBox(2.85, 0.14, 1.95, 0.06),
    counterBody: createRoundedBox(2.26, 0.88, 1.05, 0.05),
    counterTop: createRoundedBox(2.48, 0.12, 1.18, 0.05),
    backWall: createRoundedBox(2.38, 2.02, 0.16, 0.04),
    sideWall: createRoundedBox(0.16, 2.02, 1.24, 0.04),
    post: createRoundedBox(0.16, 2.18, 0.16, 0.04),
    ridge: createRoundedBox(2.88, 0.16, 0.16, 0.05),
    stoolSeat: createRoundedBox(0.46, 0.09, 0.36, 0.04),
  }), [])

  const greenCol = isClay ? '#9a9a9a' : awningAccent
  const creamCol = isClay ? '#dcdcdc' : '#f7efd9'

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Cobblestone base plinth */}
      <mesh geometry={geom.basePlinth} position={[0, 0.07, 0.25]} castShadow receiveShadow>
        <ParkMat role="stone" />
      </mesh>

      {/* Warm cedar timber back & side walls */}
      <mesh geometry={geom.backWall} position={[0, 1.12, -0.58]} castShadow receiveShadow>
        <ParkMat role="woodDark" map={cedarTex} />
      </mesh>
      {[-1.12, 1.12].map(x => (
        <mesh key={x} geometry={geom.sideWall} position={[x, 1.12, -0.02]} castShadow receiveShadow>
          <ParkMat role="woodDark" map={cedarTex} />
        </mesh>
      ))}

      {/* Four corner cedar posts */}
      {[[-1.14, 1.18, 0.56], [1.14, 1.18, 0.56], [-1.14, 1.18, -0.62], [1.14, 1.18, -0.62]].map(([x, y, z], i) => (
        <mesh key={i} geometry={geom.post} position={[x, y, z]} castShadow receiveShadow>
          <ParkMat role="woodDark" />
        </mesh>
      ))}

      {/* Warm glowing square shoji window inside the back wall */}
      <mesh position={[-0.22, 1.48, -0.49]}>
        <planeGeometry args={[0.62, 0.56]} />
        <meshStandardMaterial
          map={shojiTex}
          color={isClay ? '#d0d0d0' : '#ffdf9a'}
          emissive={isClay ? '#ffffff' : '#ffba52'}
          emissiveIntensity={0.75 + lanternGlow * 1.8}
          roughness={0.4}
        />
      </mesh>

      {/* Barista standing warmly behind the counter */}
      <Character profile={CAFE_BARISTA} position={[0.25, 0.14, -0.05]} animationState="idle" scale={0.86} />

      {/* Cedar paneled front counter */}
      <mesh geometry={geom.counterBody} position={[0, 0.56, 0.42]} castShadow receiveShadow>
        <ParkMat role="woodLight" map={honeyTex} />
      </mesh>
      {[-0.68, 0, 0.68].map((x, i) => (
        <mesh key={i} position={[x, 0.54, 0.95]} castShadow>
          <boxGeometry args={[0.56, 0.64, 0.04]} />
          <ParkMat role="woodDark" />
        </mesh>
      ))}
      <mesh geometry={geom.counterTop} position={[0, 1.04, 0.46]} castShadow receiveShadow>
        <ParkMat role="woodLight" map={honeyTex} />
      </mesh>

      {/* Countertop props matching starter-stand.png: bamboo whisk, matcha bowl & 2 takeaway cups */}
      <group position={[-0.64, 1.1, 0.66]}>
        <mesh position={[0, 0.1, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.09, 0.2, 14]} />
          <meshStandardMaterial color={isClay ? '#bdbdbd' : '#e4c283'} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.08, 0.22, 14]} />
          <meshStandardMaterial color={isClay ? '#c9c9c9' : '#d6b064'} roughness={0.65} />
        </mesh>
      </group>
      {/* Matcha powder bowl */}
      <group position={[-0.24, 1.1, 0.68]}>
        <mesh position={[0, 0.08, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.1, 0.15, 16]} />
          <meshStandardMaterial color={isClay ? '#909090' : '#6c4930'} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.16, 0]} scale={[1, 0.65, 1]} castShadow>
          <sphereGeometry args={[0.12, 14, 10]} />
          <meshStandardMaterial color={isClay ? '#a8a8a8' : '#7ba637'} roughness={0.85} />
        </mesh>
      </group>
      {/* Two lidded green-sleeve takeaway cups */}
      {[0.24, 0.58].map((cx, i) => (
        <group key={i} position={[cx, 1.1, 0.66]}>
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.09, 0.32, 16]} />
            <meshStandardMaterial color={creamCol} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.115, 0.098, 0.16, 16]} />
            <meshStandardMaterial color={greenCol} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.34, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.13, 0.06, 16]} />
            <meshStandardMaterial color={creamCol} roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Two wooden counter stools out front (signature detail from starter-stand.png!) */}
      {[-0.45, 0.45].map((sx, idx) => (
        <group key={idx} position={[sx, 0.14, 1.16]}>
          <mesh geometry={geom.stoolSeat} position={[0, 0.42, 0]} castShadow receiveShadow>
            <ParkMat role="woodLight" map={honeyTex} />
          </mesh>
          {[[-0.14, -0.1], [0.14, -0.1], [-0.14, 0.1], [0.14, 0.1]].map(([lx, lz], li) => (
            <mesh key={li} position={[lx, 0.21, lz]} rotation={[lz * 0.4, 0, -lx * 0.35]} castShadow>
              <boxGeometry args={[0.075, 0.42, 0.075]} />
              <ParkMat role="woodDark" />
            </mesh>
          ))}
        </group>
      ))}

      {/* Curved-eave timber roof ridge with rope bindings & green teacup canvas awning */}
      <group position={[0, 2.38, 0.1]}>
        <mesh geometry={geom.ridge} position={[0, 0.32, -0.08]} castShadow>
          <ParkMat role="woodDark" />
        </mesh>
        {/* Rope lashings on ridgepole */}
        {[-1.08, 1.08].map(rx => (
          <mesh key={rx} position={[rx, 0.32, -0.08]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.11, 0.036, 8, 16]} />
            <meshStandardMaterial color={isClay ? '#d0d0d0' : '#e6cfa0'} roughness={0.85} />
          </mesh>
        ))}
        {/* Back roof slope */}
        <mesh position={[0, 0.05, -0.58]} rotation={[-0.48, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.76, 0.1, 1.15]} />
          <ParkMat role="kioskRoof" map={cedarTex} />
        </mesh>
        {/* Front green canvas awning with steaming teacup emblem */}
        <mesh position={[0, -0.06, 0.48]} rotation={[0.56, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.46, 0.08, 1.32]} />
          <meshStandardMaterial map={awningTex} roughness={0.84} />
        </mesh>
        {/* Scalloped valance tabs */}
        {[-0.92, -0.46, 0, 0.46, 0.92].map((vx, vi) => (
          <mesh key={vi} position={[vx, -0.44, 1.04]} rotation={[0.08, 0, 0]} castShadow>
            <cylinderGeometry args={[0.21, 0.21, 0.05, 16, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color={greenCol} roughness={0.84} />
          </mesh>
        ))}
      </group>

      {/* Left glowing oval paper lantern hanging from timber bracket */}
      <group position={[-1.18, 1.56, 0.86]}>
        <mesh position={[0, 0.28, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.24, 8]} />
          <ParkMat role="metalDark" />
        </mesh>
        <mesh castShadow>
          <capsuleGeometry args={[0.2, 0.18, 10, 18]} />
          <meshStandardMaterial
            color="#fff7e2"
            emissive="#ffbe55"
            emissiveIntensity={0.65 + lanternGlow * 2.5}
            roughness={0.28}
          />
        </mesh>
        {[-0.22, 0.22].map(cy => (
          <mesh key={cy} position={[0, cy, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.13, 0.05, 14]} />
            <ParkMat role="woodDark" />
          </mesh>
        ))}
        {lights && lanternGlow > 0.05 && (
          <pointLight color="#ffc066" intensity={lanternGlow * 3.6} distance={9} decay={2} />
        )}
      </group>

      {/* Right vertical cream "茶" hanging banner */}
      <group position={[1.18, 1.34, 0.88]}>
        <mesh position={[0, 0.48, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 0.72, 12]} />
          <ParkMat role="woodDark" />
        </mesh>
        <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.58, 0.86, 0.035]} />
          <meshStandardMaterial map={bannerTex} roughness={0.88} />
        </mesh>
      </group>

      {/* Left ceramic pot with leafy matcha plant */}
      <group position={[-1.46, 0.14, 0.92]}>
        <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
          <sphereGeometry args={[0.28, 18, 14]} />
          <meshStandardMaterial color={isClay ? '#bcbcbc' : '#e5d4b7'} roughness={0.68} />
        </mesh>
        {[0, 1.1, 2.2, 3.3, 4.4, 5.5].map((a, i) => (
          <mesh key={i} position={[Math.cos(a) * 0.16, 0.42 + (i % 2) * 0.08, Math.sin(a) * 0.16]} rotation={[0.35, a, 0.3]} castShadow>
            <sphereGeometry args={[0.15, 12, 10]} />
            <ParkMat role={i % 2 === 0 ? 'foliageLight' : 'bush'} />
          </mesh>
        ))}
      </group>

      <ExteriorStallDecor decor={decor} look={look} width={2.4} eaveY={1.82} frontZ={1.15} postZ={0.56} />
    </group>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2. MEDIUM CAFÉ — Matches `matcha-cafe.png`
// Arched wave-curved green ceramic-tile roof with climbing ivy, cloud steaming-cup
// signboard, tall arched glass storefront & double doors, 3-panel green noren,
// glowing pastry display case with matcha cakes, stone steps & pink hydrangeas
// ═══════════════════════════════════════════════════════════════════════════════

export function MediumMatchaCafe({
  position = [0, 0, 0],
  rotationY = 0,
  lanternGlow,
  decor = NO_DECOR,
}: CafeExteriorProps) {
  const lights = useParkLanternLights()
  const look = useParkLook()
  const isClay = look === 'clay'
  const awningAccent = decor.map(id => AWNING_COLOURS[id]).find(Boolean) ?? '#7c9b43'
  const tileTex = useMemo(() => getTileRoofTex(look), [look])
  const signTex = useMemo(() => getMediumSignTex(look), [look])
  const plasterTex = useMemo(() => getPlasterTexture(look), [look])
  const honeyTex = useMemo(() => getWoodPlankTexture(look, 'honey'), [look])

  // Extruded karahafu (bell-curved wave arch) roof geometry matching matcha-cafe.png!
  const { archRoof, gableFill, cloudSign, pastryGlass } = useMemo(() => {
    const roofShape = new THREE.Shape()
    const pts = 32
    const w = 3.55
    const yAt = (u: number) => {
      // Smooth bell/wave curve peaking in the center and flaring gently out at the eaves
      const x = (u - 0.5) * 2
      return Math.exp(-x * x * 3.1) * 1.15 + Math.cos(x * Math.PI * 0.5) * 0.16
    }
    for (let i = 0; i <= pts; i++) {
      const u = i / pts
      const x = (u - 0.5) * w
      const y = yAt(u) + 0.24
      if (i === 0) roofShape.moveTo(x, y)
      else roofShape.lineTo(x, y)
    }
    for (let i = pts; i >= 0; i--) {
      const u = i / pts
      const x = (u - 0.5) * w
      const y = yAt(u)
      roofShape.lineTo(x, y)
    }
    roofShape.closePath()
    const archRoofGeom = new THREE.ExtrudeGeometry(roofShape, {
      depth: 2.35,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 4,
    })
    archRoofGeom.translate(0, 0, -1.175)
    archRoofGeom.computeVertexNormals()

    // Warm timber gable fill under the arch
    const gShape = new THREE.Shape()
    gShape.moveTo(-1.45, 0)
    for (let i = 0; i <= 24; i++) {
      const u = i / 24
      const x = (u - 0.5) * 2.9
      gShape.lineTo(x, yAt(u) + 0.04)
    }
    gShape.lineTo(1.45, 0)
    gShape.closePath()
    const gableFillGeom = new THREE.ExtrudeGeometry(gShape, { depth: 1.98, bevelEnabled: false })
    gableFillGeom.translate(0, 0, -0.99)

    // Cloud-shaped cream signboard under the arch
    const cShape = new THREE.Shape()
    cShape.moveTo(-0.72, -0.26)
    cShape.quadraticCurveTo(-0.84, 0.04, -0.52, 0.14)
    cShape.quadraticCurveTo(-0.34, 0.52, 0, 0.52)
    cShape.quadraticCurveTo(0.34, 0.52, 0.52, 0.14)
    cShape.quadraticCurveTo(0.84, 0.04, 0.72, -0.26)
    cShape.closePath()
    const cloudSignGeom = new THREE.ExtrudeGeometry(cShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 3,
    })

    // Curved glass dome for the right-side pastry display case
    const pastryGlassGeom = new THREE.CylinderGeometry(0.46, 0.46, 0.88, 20, 1, false, 0, Math.PI * 0.52)
    pastryGlassGeom.rotateZ(Math.PI / 2)

    return {
      archRoof: archRoofGeom,
      gableFill: gableFillGeom,
      cloudSign: cloudSignGeom,
      pastryGlass: pastryGlassGeom,
    }
  }, [])

  const norenCol = isClay ? '#9a9a9a' : awningAccent
  const tileCol = isClay ? '#8e8e8e' : '#588c56'
  const flowerPink = isClay ? '#cfcfcf' : '#f7b8cc'
  const flowerCream = isClay ? '#e5e5e5' : '#ffe4ec'

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Stone terrace & front steps */}
      <mesh position={[0, 0.09, 0.12]} castShadow receiveShadow>
        <boxGeometry args={[3.36, 0.18, 2.38]} />
        <ParkMat role="stone" />
      </mesh>
      <mesh position={[-0.3, 0.06, 1.48]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.12, 0.42]} />
        <ParkMat role="stone" />
      </mesh>
      {/* Stepping stones leading up */}
      {[-0.85, -0.15, 0.52].map((sx, i) => (
        <mesh key={i} position={[sx, 0.03, 1.98 + (i === 1 ? 0.06 : 0)]} scale={[1.15, 0.25, 0.8]} receiveShadow>
          <cylinderGeometry args={[0.28, 0.3, 0.14, 16]} />
          <ParkMat role="stone" />
        </mesh>
      ))}

      {/* Main cream plaster walls & dark timber pilasters */}
      <mesh position={[0, 1.24, -0.12]} castShadow receiveShadow>
        <boxGeometry args={[3.04, 2.16, 1.96]} />
        <ParkMat role="kioskWall" map={plasterTex} />
      </mesh>
      {[-1.52, 1.52].map(sx => (
        <mesh key={sx} position={[sx, 1.26, 0.88]} castShadow>
          <boxGeometry args={[0.18, 2.22, 0.22]} />
          <ParkMat role="woodDark" />
        </mesh>
      ))}

      {/* Warm illuminated café interior visible through the storefront */}
      <mesh position={[0, 1.18, 0.88]}>
        <planeGeometry args={[2.86, 1.92]} />
        <meshStandardMaterial
          color={isClay ? '#888888' : '#e6be82'}
          emissive={isClay ? '#ffffff' : '#ffb95c'}
          emissiveIntensity={0.55 + lanternGlow * 1.65}
          roughness={0.75}
        />
      </mesh>
      {/* Interior round wooden café table & glowing pendant orb lamps */}
      <group position={[-0.45, 0.48, 0.9]}>
        <mesh position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.26, 0.26, 0.05, 16]} />
          <ParkMat role="woodLight" map={honeyTex} />
        </mesh>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.05, 0.08, 0.34, 10]} />
          <ParkMat role="woodDark" />
        </mesh>
      </group>
      {[-0.95, -0.35, 0.25].map((lx, i) => (
        <mesh key={i} position={[lx, 1.64, 0.91]}>
          <sphereGeometry args={[0.1, 12, 10]} />
          <meshStandardMaterial color="#fff8e0" emissive="#ffd074" emissiveIntensity={1.2 + lanternGlow * 2.2} />
        </mesh>
      ))}
      <Character profile={CAFE_BARISTA} position={[-0.35, 0.18, 0.94]} animationState="idle" scale={0.82} />

      {/* Storefront glass pane & dark cedar window/door mullions */}
      <mesh position={[0, 1.18, 0.94]}>
        <planeGeometry args={[2.86, 1.92]} />
        <meshStandardMaterial color={isClay ? '#a8a8a8' : '#d8ecf0'} transparent opacity={0.22} roughness={0.08} metalness={0.25} />
      </mesh>
      {[-1.42, -0.88, -0.32, 0.24, 1.42].map((mx, i) => (
        <mesh key={i} position={[mx, 1.18, 0.96]} castShadow>
          <boxGeometry args={[0.08, 1.98, 0.08]} />
          <ParkMat role="woodDark" />
        </mesh>
      ))}
      {/* Brass door handles on central double glass doors */}
      {[-0.39, -0.25].map((hx, i) => (
        <mesh key={i} position={[hx, 0.96, 1.01]}>
          <boxGeometry args={[0.03, 0.22, 0.04]} />
          <meshStandardMaterial color={isClay ? '#b8b8b8' : '#e0b34c'} metalness={0.75} roughness={0.28} />
        </mesh>
      ))}

      {/* Right-bay curved glass matcha pastry display case! */}
      <group position={[0.84, 0.18, 1.06]}>
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.96, 0.56, 0.52]} />
          <ParkMat role="woodLight" map={honeyTex} />
        </mesh>
        <mesh geometry={pastryGlass} position={[0, 0.58, -0.14]}>
          <meshStandardMaterial color="#e8f6f8" transparent opacity={0.35} roughness={0.08} metalness={0.2} />
        </mesh>
        {/* Two glowing shelves of miniature green matcha layer cakes */}
        {[0.64, 0.86].map((sy, si) => (
          <group key={si} position={[0, sy, 0.02]}>
            <mesh>
              <boxGeometry args={[0.82, 0.03, 0.34]} />
              <meshStandardMaterial color="#fff3d2" emissive="#ffd98a" emissiveIntensity={0.45 + lanternGlow} />
            </mesh>
            {[-0.22, 0.22].map((cx, ci) => (
              <mesh key={ci} position={[cx, 0.07, 0.02]} castShadow>
                <cylinderGeometry args={[0.11, 0.12, 0.12, 14]} />
                <meshStandardMaterial color={isClay ? '#b0b0b0' : (ci === 0 ? '#78a83b' : '#96bf52')} roughness={0.6} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Three-panel green noren curtain across the front bay */}
      <group position={[-0.32, 2.02, 1.05]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 2.1, 10]} />
          <ParkMat role="woodDark" />
        </mesh>
        {[-0.68, 0, 0.68].map((nx, i) => (
          <group key={i} position={[nx, -0.32, 0.02]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.62, 0.58, 0.03]} />
              <meshStandardMaterial color={norenCol} roughness={0.9} />
            </mesh>
            {i !== 1 && (
              <mesh position={[0, -0.02, 0.02]} rotation={[0, 0, i === 0 ? -0.45 : 0.45]} scale={[0.7, 1.2, 0.2]}>
                <sphereGeometry args={[0.12, 10, 8]} />
                <meshStandardMaterial color={isClay ? '#e0e0e0' : '#f4ecd5'} roughness={0.85} />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* Signature Arched Wave-Curved Green Ceramic-Tile Roof (Karahafu) */}
      <group position={[0, 2.26, -0.04]}>
        <mesh geometry={gableFill} castShadow receiveShadow>
          <ParkMat role="woodDark" />
        </mesh>
        <mesh geometry={archRoof} castShadow receiveShadow>
          <meshStandardMaterial map={tileTex} color={tileCol} roughness={0.55} />
        </mesh>
        {/* Glowing Cloud-Shaped Matcha Cup Signboard under the arch */}
        <group position={[0, 0.48, 1.02]}>
          <mesh geometry={cloudSign} castShadow>
            <meshStandardMaterial
              color="#fff6e0"
              emissive="#ffd68a"
              emissiveIntensity={0.45 + lanternGlow * 1.4}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, 0.08, 0.125]}>
            <planeGeometry args={[1.18, 0.68]} />
            <meshStandardMaterial
              map={signTex}
              emissive="#ffe2a8"
              emissiveMap={signTex}
              emissiveIntensity={0.28 + lanternGlow * 1.2}
              roughness={0.35}
            />
          </mesh>
        </group>
        {/* Lush green ivy vines climbing over the right slope of the curved roof! */}
        {[
          [0.25, 1.38, 0.72, 0.18], [0.55, 1.26, 0.78, 0.2], [0.85, 1.02, 0.84, 0.18],
          [1.12, 0.78, 0.88, 0.17], [0.42, 1.34, 0.45, 0.16], [0.76, 1.15, 0.5, 0.18],
        ].map(([ix, iy, iz, s], idx) => (
          <mesh key={idx} position={[ix, iy, iz]} scale={[s * 1.3, s * 0.85, s]} castShadow>
            <sphereGeometry args={[1, 12, 10]} />
            <ParkMat role={idx % 2 === 0 ? 'foliageLight' : 'bush'} />
          </mesh>
        ))}
      </group>

      {/* Square glowing wooden hanging lanterns flanking the front eaves */}
      {[-1.64, 1.64].map((lx, idx) => (
        <group key={idx} position={[lx, 1.72, 1.04]}>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.24, 8]} />
            <ParkMat role="woodDark" />
          </mesh>
          <mesh>
            <boxGeometry args={[0.26, 0.34, 0.26]} />
            <meshStandardMaterial
              color="#fff6dc"
              emissive="#ffbd55"
              emissiveIntensity={0.7 + lanternGlow * 2.6}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.2, 0]} castShadow>
            <boxGeometry args={[0.34, 0.07, 0.34]} />
            <ParkMat role="woodDark" />
          </mesh>
          <mesh position={[0, -0.2, 0]} castShadow>
            <boxGeometry args={[0.3, 0.06, 0.3]} />
            <ParkMat role="woodDark" />
          </mesh>
          {lights && idx === 1 && lanternGlow > 0.05 && (
            <pointLight color="#ffc064" intensity={lanternGlow * 4.2} distance={11} decay={2} />
          )}
        </group>
      ))}

      {/* Front-right blooming pink hydrangea ceramic planters (signature detail from matcha-cafe.png!) */}
      {[
        [1.04, 1.56, 1],
        [1.56, 1.38, 0.82],
      ].map(([px, pz, sc], pi) => (
        <group key={pi} position={[px, 0.08, pz]} scale={sc}>
          <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.32, 0.24, 0.4, 18]} />
            <meshStandardMaterial color={isClay ? '#bcbcbc' : '#e4d4b7'} roughness={0.68} />
          </mesh>
          {[[-0.22, 0.44, 0.08], [0.22, 0.44, 0.08], [0, 0.42, -0.18]].map(([lx, ly, lz], li) => (
            <mesh key={li} position={[lx, ly, lz]} castShadow>
              <sphereGeometry args={[0.16, 10, 8]} />
              <ParkMat role="bush" />
            </mesh>
          ))}
          {[[-0.16, 0.56, 0.1], [0.15, 0.55, 0.12], [0, 0.65, -0.02]].map(([fx, fy, fz], fi) => (
            <mesh key={fi} position={[fx, fy, fz]} castShadow>
              <sphereGeometry args={[0.18, 12, 10]} />
              <meshStandardMaterial color={fi === 1 ? flowerCream : flowerPink} roughness={0.78} />
            </mesh>
          ))}
        </group>
      ))}

      <ExteriorStallDecor decor={decor} look={look} width={3.1} eaveY={2.15} frontZ={1.2} postZ={0.94} />
    </group>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// 3. LARGE CAFÉ — Matches `tea-house.png`
// Grand two-story pagoda tea house: two-tiered upturned gold-tipped green ceramic
// roofs, golden pagoda spire finial, upper shoji balcony & sakura lanterns,
// central cedar "茶" signboard, iconic circular moon-gate entrance + circular
// side lattice windows, twin stone toro lanterns, sakura tree, bamboo water
// spout & stone basin, raked zen gravel courtyard
// ═══════════════════════════════════════════════════════════════════════════════

/** Sweeping pagoda roof tier with upturned corners & golden corner tips. */
function PagodaRoofTier({
  width,
  depth,
  height,
  y,
  tileTex,
  tileCol,
  goldCol,
}: {
  width: number
  depth: number
  height: number
  y: number
  tileTex: THREE.CanvasTexture
  tileCol: string
  goldCol: string
}) {
  return (
    <group position={[0, y, 0]}>
      {/* Dark cedar eave soffit & rafter tails */}
      <mesh position={[0, -0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[width * 0.94, 0.14, depth * 0.94]} />
        <ParkMat role="woodDark" />
      </mesh>
      {/* Four-sided hipped green tile roof */}
      <mesh position={[0, height * 0.5, 0]} rotation={[0, Math.PI / 4, 0]} scale={[width / Math.SQRT2, height, depth / Math.SQRT2]} castShadow receiveShadow>
        <coneGeometry args={[1, 1, 4]} />
        <meshStandardMaterial map={tileTex} color={tileCol} roughness={0.52} />
      </mesh>
      {/* Curved green ceramic eave rim */}
      <mesh position={[0, 0.04, 0]} castShadow>
        <boxGeometry args={[width * 1.04, 0.1, depth * 1.04]} />
        <meshStandardMaterial map={tileTex} color={tileCol} roughness={0.5} />
      </mesh>
      {/* Upturned gold-tipped corner finials */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <group key={i} position={[sx * width * 0.52, 0.14, sz * depth * 0.52]}>
          <mesh rotation={[sz * -0.45, 0, sx * 0.45]} castShadow>
            <capsuleGeometry args={[0.075, 0.18, 8, 12]} />
            <meshStandardMaterial color={goldCol} metalness={0.68} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function LargeTeaHouse({
  position = [0, 0, 0],
  rotationY = 0,
  lanternGlow,
  decor = NO_DECOR,
}: CafeExteriorProps) {
  const lights = useParkLanternLights()
  const look = useParkLook()
  const isClay = look === 'clay'
  const awningAccent = decor.map(id => AWNING_COLOURS[id]).find(Boolean) ?? '#678c41'
  const tileTex = useMemo(() => getTileRoofTex(look), [look])
  const signTex = useMemo(() => getTeaHouseSignTex(look), [look])
  const shojiTex = useMemo(() => getShojiTex(look, 4, 4), [look])
  const plasterTex = useMemo(() => getPlasterTexture(look), [look])

  const tileCol = isClay ? '#8c8c8c' : '#538651'
  const goldCol = isClay ? '#cfcfcf' : '#e5b74c'
  const sakuraCol = isClay ? '#dcdcdc' : '#f7acc4'
  const sakuraHi = isClay ? '#ebebeb' : '#ffd2e1'
  const norenCol = isClay ? '#969696' : awningAccent

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Stone terrace foundation, front steps & zen raked sand courtyard */}
      <mesh position={[0, 0.12, 0.1]} castShadow receiveShadow>
        <boxGeometry args={[3.95, 0.24, 2.75]} />
        <ParkMat role="stone" />
      </mesh>
      {[0, 1].map(s => (
        <mesh key={s} position={[0, 0.08 + s * 0.08, 1.62 - s * 0.2]} castShadow receiveShadow>
          <boxGeometry args={[1.55, 0.09, 0.34]} />
          <ParkMat role="stone" />
        </mesh>
      ))}
      {/* Raked zen gravel patch with stepping stones */}
      <mesh position={[0.45, 0.02, 2.1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.25, 28]} />
        <meshStandardMaterial color={isClay ? '#d4d4d4' : '#efe7d4'} roughness={0.96} />
      </mesh>
      {[[-0.25, 2.02], [-0.35, 2.45]].map(([sx, sz], i) => (
        <mesh key={i} position={[sx, 0.04, sz]} scale={[1.2, 0.25, 0.85]} receiveShadow>
          <cylinderGeometry args={[0.26, 0.28, 0.12, 16]} />
          <ParkMat role="stone" />
        </mesh>
      ))}

      {/* ── GROUND FLOOR ── */}
      <mesh position={[0, 1.24, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[3.68, 2.08, 2.25]} />
        <ParkMat role="kioskWall" map={plasterTex} />
      </mesh>
      {/* Timber framing posts & beams */}
      {[-1.82, -0.92, 0.92, 1.82].map((px, i) => (
        <mesh key={i} position={[px, 1.26, 0.98]} castShadow>
          <boxGeometry args={[0.15, 2.12, 0.16]} />
          <ParkMat role="woodDark" />
        </mesh>
      ))}

      {/* Iconic Circular Moon-Gate Opening (`marumado`) with warm tatami interior inside */}
      <group position={[0, 1.15, 0.99]}>
        {/* Warm glowing circular interior recess */}
        <mesh position={[0, 0, -0.02]}>
          <circleGeometry args={[0.82, 32]} />
          <meshStandardMaterial
            color={isClay ? '#969696' : '#f2c882'}
            emissive={isClay ? '#ffffff' : '#ffb84d'}
            emissiveIntensity={0.62 + lanternGlow * 1.75}
            roughness={0.75}
          />
        </mesh>
        {/* Low chabudai tea table & cushions visible inside the moon gate */}
        <mesh position={[0, -0.45, 0.02]}>
          <cylinderGeometry args={[0.34, 0.34, 0.07, 16]} />
          <ParkMat role="woodDark" />
        </mesh>
        {[-0.36, 0.36].map((cx, i) => (
          <mesh key={i} position={[cx, -0.62, 0.02]} scale={[1, 0.45, 1]}>
            <sphereGeometry args={[0.16, 12, 10]} />
            <meshStandardMaterial color={isClay ? '#b8b8b8' : '#e0a944'} roughness={0.85} />
          </mesh>
        ))}
        {/* Thick carved cedar moon-gate torus ring */}
        <mesh castShadow>
          <torusGeometry args={[0.84, 0.1, 12, 36]} />
          <ParkMat role="woodDark" />
        </mesh>
        {/* Green leaf noren draped across the top of the moon gate */}
        <mesh position={[0, 0.56, 0.04]} castShadow>
          <boxGeometry args={[1.15, 0.38, 0.04]} />
          <meshStandardMaterial color={norenCol} roughness={0.88} />
        </mesh>
        <mesh position={[-0.1, 0.56, 0.07]} rotation={[0, 0, -0.4]} scale={[0.7, 1.2, 0.2]}>
          <sphereGeometry args={[0.11, 10, 8]} />
          <meshStandardMaterial color="#f5edd8" roughness={0.85} />
        </mesh>
        <mesh position={[0.1, 0.56, 0.07]} rotation={[0, 0, 0.4]} scale={[0.7, 1.2, 0.2]}>
          <sphereGeometry args={[0.11, 10, 8]} />
          <meshStandardMaterial color="#f5edd8" roughness={0.85} />
        </mesh>
      </group>
      <Character profile={CAFE_BARISTA} position={[0, 0.24, 1.06]} animationState="idle" scale={0.82} />

      {/* Flanking circular glowing shoji lattice windows left & right */}
      {[-1.36, 1.36].map((wx, i) => (
        <group key={i} position={[wx, 1.12, 1.01]}>
          <mesh>
            <circleGeometry args={[0.38, 24]} />
            <meshStandardMaterial
              map={shojiTex}
              color="#ffe5a3"
              emissive="#ffba4e"
              emissiveIntensity={0.68 + lanternGlow * 1.9}
              roughness={0.4}
            />
          </mesh>
          <mesh castShadow>
            <torusGeometry args={[0.39, 0.055, 10, 24]} />
            <ParkMat role="woodDark" />
          </mesh>
        </group>
      ))}

      {/* Lower sweeping pagoda roof tier */}
      <PagodaRoofTier width={4.45} depth={3.05} height={0.78} y={2.34} tileTex={tileTex} tileCol={tileCol} goldCol={goldCol} />

      {/* ── UPPER SECOND STORY ── */}
      <group position={[0, 3.06, -0.1]}>
        {/* Recessed glowing upper pavilion */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.98, 1.65]} />
          <ParkMat role="woodDark" />
        </mesh>
        {/* Glowing shoji lattice windows across the upper front & sides */}
        <mesh position={[0, 0.48, 0.84]}>
          <planeGeometry args={[2.04, 0.72]} />
          <meshStandardMaterial
            map={shojiTex}
            color="#ffe6a8"
            emissive="#ffbb50"
            emissiveIntensity={0.72 + lanternGlow * 2.1}
            roughness={0.35}
          />
        </mesh>
        {/* Upper timber balustrade balcony railing */}
        <mesh position={[0, 0.08, 0.98]} castShadow>
          <boxGeometry args={[2.56, 0.08, 0.08]} />
          <ParkMat role="woodDark" />
        </mesh>
        {[-1.2, -0.6, 0, 0.6, 1.2].map((bx, bi) => (
          <mesh key={bi} position={[bx, -0.02, 0.98]}>
            <boxGeometry args={[0.07, 0.24, 0.07]} />
            <ParkMat role="woodDark" />
          </mesh>
        ))}

        {/* Prominent arched cedar "茶" signboard centered above the lower roof */}
        <group position={[0, 0.04, 1.08]}>
          <mesh castShadow>
            <boxGeometry args={[1.48, 0.68, 0.1]} />
            <ParkMat role="woodDark" />
          </mesh>
          <mesh position={[0, 0, 0.056]}>
            <planeGeometry args={[1.38, 0.58]} />
            <meshStandardMaterial
              map={signTex}
              emissive="#ffd67a"
              emissiveMap={signTex}
              emissiveIntensity={0.22 + lanternGlow * 0.9}
              roughness={0.45}
            />
          </mesh>
        </group>

        {/* Twin hanging sakura paper lanterns at upper corners */}
        {[-1.42, 1.42].map((lx, i) => (
          <group key={i} position={[lx, 0.56, 0.96]}>
            <mesh position={[0, 0.22, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.22, 8]} />
              <ParkMat role="woodDark" />
            </mesh>
            <mesh>
              <capsuleGeometry args={[0.16, 0.2, 10, 16]} />
              <meshStandardMaterial
                color="#fff3de"
                emissive="#ffb856"
                emissiveIntensity={0.78 + lanternGlow * 2.8}
                roughness={0.25}
              />
            </mesh>
            {[-0.22, 0.22].map(cy => (
              <mesh key={cy} position={[0, cy, 0]}>
                <cylinderGeometry args={[0.11, 0.11, 0.05, 12]} />
                <ParkMat role="woodDark" />
              </mesh>
            ))}
          </group>
        ))}

        {/* Upper sweeping pagoda roof tier */}
        <PagodaRoofTier width={3.65} depth={2.55} height={1.08} y={0.96} tileTex={tileTex} tileCol={tileCol} goldCol={goldCol} />

        {/* Ornate Golden Pagoda Spire Finial (`sorin`) crowning the roof peak! */}
        <group position={[0, 2.02, 0]}>
          <mesh position={[0, 0.06, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.34, 0.12, 16]} />
            <meshStandardMaterial color={goldCol} metalness={0.75} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.22, 0]} castShadow>
            <sphereGeometry args={[0.16, 16, 12]} />
            <meshStandardMaterial color={goldCol} metalness={0.78} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.44, 0]} castShadow>
            <coneGeometry args={[0.12, 0.34, 16]} />
            <meshStandardMaterial color={goldCol} metalness={0.82} roughness={0.2} />
          </mesh>
        </group>
      </group>

      {/* Twin carved stone Toro lanterns flanking the front steps */}
      {[-1.12, 0.92].map((tx, i) => (
        <group key={i} position={[tx, 0.06, 1.72]}>
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.16, 0.22, 0.28, 12]} />
            <ParkMat role="stone" />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.2, 0.26, 0.2]} />
            <meshStandardMaterial
              color="#fff3d2"
              emissive="#ffbb52"
              emissiveIntensity={0.75 + lanternGlow * 2.5}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.62, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.3, 0.2, 4]} />
            <ParkMat role="stone" />
          </mesh>
          {lights && i === 0 && lanternGlow > 0.05 && (
            <pointLight position={[0, 0.5, 0]} color="#ffc266" intensity={lanternGlow * 4.5} distance={12} decay={2} />
          )}
        </group>
      ))}

      {/* Sculpted miniature cherry blossom (sakura) tree on the right side */}
      <group position={[1.92, 0.06, 1.38]}>
        <mesh position={[0, 0.56, 0]} rotation={[0.12, 0, 0.22]} castShadow>
          <cylinderGeometry args={[0.09, 0.16, 1.15, 10]} />
          <ParkMat role="woodDark" />
        </mesh>
        {[
          [-0.25, 1.38, 0.15, 0.38], [0.18, 1.48, -0.05, 0.42], [0.45, 1.24, 0.18, 0.32],
          [-0.48, 1.26, 0.22, 0.32], [0.02, 1.62, 0.1, 0.3],
        ].map(([bx, by, bz, r], bi) => (
          <mesh key={bi} position={[bx, by, bz]} castShadow>
            <sphereGeometry args={[r, 14, 12]} />
            <meshStandardMaterial color={bi % 2 === 0 ? sakuraCol : sakuraHi} roughness={0.82} />
          </mesh>
        ))}
      </group>

      {/* Bamboo Shishi-odoshi water spout pouring into a stone basin (`tsukubai`) on front right */}
      <group position={[1.66, 0.06, 1.98]}>
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.32, 0.24, 0.38, 18]} />
          <ParkMat role="stone" />
        </mesh>
        <mesh position={[0, 0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.24, 18]} />
          <meshStandardMaterial color={isClay ? '#a8a8a8' : '#7ec2c4'} roughness={0.12} metalness={0.18} />
        </mesh>
        {/* Bamboo post & angled spout */}
        <mesh position={[0.36, 0.42, -0.08]} castShadow>
          <cylinderGeometry args={[0.05, 0.055, 0.84, 10]} />
          <meshStandardMaterial color={isClay ? '#b8b8b8' : '#cbb06d'} roughness={0.58} />
        </mesh>
        <mesh position={[0.16, 0.68, -0.02]} rotation={[0, 0, 1.22]} castShadow>
          <cylinderGeometry args={[0.042, 0.048, 0.56, 10]} />
          <meshStandardMaterial color={isClay ? '#c2c2c2' : '#d5bc79'} roughness={0.58} />
        </mesh>
        {/* Shimmering water stream */}
        <mesh position={[-0.04, 0.52, 0]}>
          <cylinderGeometry args={[0.025, 0.032, 0.32, 8]} />
          <meshStandardMaterial color="#ddf6fa" transparent opacity={0.72} roughness={0.1} />
        </mesh>
      </group>

      <ExteriorStallDecor decor={decor} look={look} width={3.6} eaveY={2.2} frontZ={1.38} postZ={1.02} />
    </group>
  )
}
