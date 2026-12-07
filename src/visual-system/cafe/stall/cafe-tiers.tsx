import { useMemo } from 'react'
import * as THREE from 'three'
import { Mat, RIG, useLook } from './look'
import { Ball, Slab } from './props'

/**
 * Interior counter architecture for the three café sizes (`size_small`, `size_medium`, `size_large`),
 * matching the exterior architectural identity of `starter-stand.png`, `matcha-cafe.png`, and
 * `tea-house.png` while preserving counter height (`y = 0`), prep area clearance, and customer
 * sightlines at `ORDER_SPOT`.
 */

const shojiCache = new Map<string, THREE.CanvasTexture>()
function getInteriorShojiTex(look: 'clay' | 'colour') {
  const hit = shojiCache.get(look)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = look === 'clay' ? '#e0e0e0' : '#fff0c4'
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = look === 'clay' ? '#7a7a7a' : '#6c4427'
  for (let i = 1; i < 4; i++) {
    ctx.fillRect(i * 64 - 5, 0, 10, 256)
    ctx.fillRect(0, i * 64 - 5, 256, 10)
  }
  ctx.strokeStyle = look === 'clay' ? '#7a7a7a' : '#6c4427'
  ctx.lineWidth = 14
  ctx.strokeRect(0, 0, 256, 256)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  shojiCache.set(look, tex)
  return tex
}

/** Medium Café Interior (`size_medium`, matching `matcha-cafe.png`):
 *  - Honey-oak & cream stone-inlaid counter bar
 *  - Arched storefront timber fascia & ribbed green-tile eaves overhead
 *  - Warm glowing pendant orb lamps
 *  - Curved glass matcha pastry display case on the far right counter
 *  - Side oak tea-caddy display shelf on the far left post
 */
export function MediumCafeFrame() {
  const look = useLook()
  const isClay = look === 'clay'
  const rig = RIG[look]

  const { archBeam, pastryDome } = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-4.4, 0)
    shape.lineTo(-4.4, 0.72)
    shape.quadraticCurveTo(0, 1.38, 4.4, 0.72)
    shape.lineTo(4.4, 0)
    shape.quadraticCurveTo(0, 0.56, -4.4, 0)
    shape.closePath()
    const arch = new THREE.ExtrudeGeometry(shape, { depth: 0.56, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3 })
    arch.translate(0, 0, -0.28)

    const dome = new THREE.CylinderGeometry(0.56, 0.56, 1.25, 24, 1, false, 0, Math.PI * 0.52)
    dome.rotateZ(Math.PI / 2)
    return { archBeam: arch, pastryDome: dome }
  }, [])

  const tileCol = isClay ? '#8a8a8a' : '#588c56'

  return (
    <group>
      {/* Wider honey-oak counter with polished cream stone fascia trim */}
      <Slab size={[9.6, 0.5, 2.52]} radius={0.07} role="oak" tex="wood" position={[0, -0.25, 0]} />
      <Slab size={[9.2, 0.1, 2.58]} radius={0.03} role="ceramic" position={[0, -0.52, 0.02]} />
      <Slab size={[9.0, 0.52, 2.08]} radius={0.06} role="woodDark" tex="wood" position={[0, -0.82, -0.06]} />

      {/* Warm plaster pilasters wrapped with dark-oak framing (offset Z to avoid z-fighting) */}
      {[-1, 1].map(side => (
        <group key={side} position={[side * 3.85, 1.88, -0.72]}>
          <Slab size={[0.72, 3.86, 0.72]} radius={0.06} role="oak" tex="woodV" />
          <Slab size={[0.52, 3.6, 0.68]} radius={0.04} role="ceramic" position={[side * 0.16, 0, -0.04]} />
        </group>
      ))}

      {/* Arched timber storefront header & green glazed-tile eaves overhead */}
      <Slab size={[9.0, 0.36, 1.56]} radius={0.06} role="woodDark" tex="wood" position={[0, 3.92, -0.52]} />
      <mesh geometry={archBeam} position={[0, 3.62, -0.58]} castShadow receiveShadow>
        <Mat role="oak" tex="wood" />
      </mesh>
      {/* Green glazed-tile eave ribs peeking above the arch */}
      {Array.from({ length: 13 }).map((_, i) => {
        const x = -4.2 + i * 0.7
        return (
          <mesh key={i} position={[x, 4.34, -0.85]} rotation={[0.45, 0, 0]} castShadow>
            <capsuleGeometry args={[0.14, 0.78, 6, 12]} />
            <meshStandardMaterial color={tileCol} roughness={0.5} />
          </mesh>
        )
      })}

      {/* Three warm glowing pendant orb lamps suspended across the upper bay */}
      {[-2.45, 0, 2.45].map((x, i) => (
        <group key={i} position={[x, 3.74, 0.12]}>
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.28, 8]} />
            <Mat role="brass" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.17, 16, 14]} />
            <meshStandardMaterial
              color="#fff7de"
              emissive={rig.paneEmissive}
              emissiveIntensity={rig.paneGlow * 0.9}
              roughness={0.22}
            />
          </mesh>
        </group>
      ))}

      {/* Far-right curved glass pastry display case with miniature matcha layer cakes */}
      <group position={[3.68, 0, 0.32]}>
        <Slab size={[1.32, 0.16, 0.88]} radius={0.03} role="oak" tex="wood" position={[0, 0.08, 0]} />
        <mesh geometry={pastryDome} position={[0, 0.16, -0.26]}>
          <meshStandardMaterial color="#e8f6f8" transparent opacity={0.28} roughness={0.08} metalness={0.2} />
        </mesh>
        {/* Two wooden pastry plates with matcha cakes */}
        {[-0.3, 0.3].map((cx, ci) => (
          <group key={ci} position={[cx, 0.18, 0.06]}>
            <mesh position={[0, 0.02, 0]} castShadow>
              <cylinderGeometry args={[0.2, 0.17, 0.03, 18]} />
              <Mat role="ceramic" />
            </mesh>
            <mesh position={[0, 0.11, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.15, 0.15, 16]} />
              <meshStandardMaterial color={isClay ? '#a6a6a6' : (ci === 0 ? '#78a53c' : '#96be56')} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.19, 0]} castShadow>
              <sphereGeometry args={[0.045, 10, 8]} />
              <meshStandardMaterial color={isClay ? '#d6d6d6' : (ci === 0 ? '#f4f0e4' : '#e66e76')} roughness={0.5} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Far-left oak tea-caddy display shelf with glowing glass jars */}
      <group position={[-3.95, 1.55, -0.28]}>
        <Slab size={[0.85, 0.08, 0.56]} radius={0.02} role="oak" tex="wood" />
        <Slab size={[0.85, 0.08, 0.56]} radius={0.02} role="oak" tex="wood" position={[0, 0.72, 0]} />
        {[-0.22, 0.18].map((jx, ji) => (
          <mesh key={ji} position={[jx, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.12, 0.34, 16]} />
            <Mat role={ji === 0 ? 'tin' : 'ceramic'} />
          </mesh>
        ))}
        <mesh position={[0, 0.94, 0]} castShadow>
          <sphereGeometry args={[0.18, 16, 12]} />
          <Mat role="vase" />
        </mesh>
      </group>
    </group>
  )
}

/** Large Tea House Interior (`size_large`, matching `tea-house.png`):
 *  - Rich dark-lacquered cedar counter with inlaid warm brass corner brackets & stone plinth
 *  - Iconic curving timber moon-gate arch framing the park view
 *  - Flanking glowing circular shoji-lattice side screens
 *  - Sweeping green glazed-tile interior cornice with cedar rafter tails & golden corner sakura lanterns
 *  - Arching sakura blossom accent & heirloom gold-trimmed tea urn
 */
export function LargeTeaHouseFrame() {
  const look = useLook()
  const isClay = look === 'clay'
  const rig = RIG[look]
  const shojiTex = useMemo(() => getInteriorShojiTex(look), [look])

  const moonArch = useMemo(() => {
    const outer = new THREE.Shape()
    outer.moveTo(-4.8, 0)
    outer.lineTo(-4.8, 4.3)
    outer.lineTo(4.8, 4.3)
    outer.lineTo(4.8, 0)
    outer.lineTo(3.35, 0)
    // Large graceful moon-gate arch opening keeping the entire guest & park view unobstructed
    outer.absarc(0, 1.65, 3.35, -0.52, Math.PI + 0.52, false)
    outer.lineTo(-4.8, 0)
    const geom = new THREE.ExtrudeGeometry(outer, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3 })
    geom.translate(0, 0, -0.21)
    return geom
  }, [])

  const tileCol = isClay ? '#888888' : '#4f824e'
  const goldCol = isClay ? '#cfcfcf' : '#e0b34a'

  return (
    <group>
      {/* Grand dark-lacquered cedar counter with brass edge inlay & stone base */}
      <Slab size={[10.0, 0.5, 2.6]} radius={0.07} role="woodDark" tex="wood" position={[0, -0.25, 0]} />
      <Slab size={[9.7, 0.07, 2.66]} radius={0.02} role="brass" position={[0, -0.51, 0.02]} />
      <Slab size={[9.4, 0.52, 2.15]} radius={0.06} role="lanternFrame" tex="wood" position={[0, -0.82, -0.06]} />
      {/* Brass corner brackets on counter corners */}
      {[-1, 1].map(side => (
        <mesh key={side} position={[side * 4.78, -0.25, 1.24]} castShadow>
          <boxGeometry args={[0.24, 0.34, 0.16]} />
          <meshStandardMaterial color={goldCol} metalness={0.78} roughness={0.26} />
        </mesh>
      ))}

      {/* Moon-gate timber wall framing the park view cleanly */}
      <mesh geometry={moonArch} position={[0, 0, -0.88]} castShadow receiveShadow>
        <Mat role="ceramic" />
      </mesh>
      {/* Carved dark-cedar moon-gate trim ring */}
      <mesh position={[0, 1.65, -0.68]} castShadow>
        <torusGeometry args={[3.36, 0.16, 12, 48, Math.PI + 1.05]} />
        <Mat role="woodDark" tex="wood" />
      </mesh>
      {/* Heavy dark-cedar vertical corner pillars */}
      {[-4.3, 4.3].map((x, i) => (
        <Slab key={i} size={[0.52, 4.2, 0.65]} radius={0.05} role="woodDark" tex="woodV" position={[x, 2.05, -0.68]} />
      ))}

      {/* Flanking glowing circular shoji-lattice side windows (signature tea-house.png motif!) */}
      {[-3.95, 3.95].map((wx, i) => (
        <group key={i} position={[wx, 1.85, -0.58]}>
          <mesh>
            <circleGeometry args={[0.66, 28]} />
            <meshStandardMaterial
              map={shojiTex}
              color="#ffe9b0"
              emissive={rig.paneEmissive}
              emissiveIntensity={rig.paneGlow * 0.72}
              roughness={0.4}
            />
          </mesh>
          <mesh castShadow>
            <torusGeometry args={[0.67, 0.08, 10, 28]} />
            <Mat role="woodDark" />
          </mesh>
        </group>
      ))}

      {/* Sweeping green ceramic-tile pagoda eave soffit & cedar rafter tails overhead */}
      <Slab size={[9.8, 0.42, 1.75]} radius={0.06} role="woodDark" tex="wood" position={[0, 4.12, -0.55]} />
      {Array.from({ length: 15 }).map((_, i) => {
        const x = -4.55 + i * 0.65
        return (
          <group key={i} position={[x, 4.38, -0.82]}>
            <mesh rotation={[0.42, 0, 0]} castShadow>
              <capsuleGeometry args={[0.14, 0.9, 6, 12]} />
              <meshStandardMaterial color={tileCol} roughness={0.48} />
            </mesh>
            <mesh position={[0, -0.34, 0.34]}>
              <boxGeometry args={[0.11, 0.14, 0.5]} />
              <Mat role="woodDark" />
            </mesh>
          </group>
        )
      })}
      {/* Gold upturned corner accents on the interior eave */}
      {[-4.72, 4.72].map((gx, i) => (
        <mesh key={i} position={[gx, 4.36, -0.25]} rotation={[0, 0, i === 0 ? 0.45 : -0.45]} castShadow>
          <capsuleGeometry args={[0.1, 0.28, 8, 12]} />
          <meshStandardMaterial color={goldCol} metalness={0.8} roughness={0.22} />
        </mesh>
      ))}

      {/* Twin hanging golden sakura lanterns in the upper corners */}
      {[-3.12, 3.12].map((lx, i) => (
        <group key={i} position={[lx, 3.36, -0.15]}>
          <mesh position={[0, 0.38, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.42, 8]} />
            <Mat role="brass" />
          </mesh>
          <mesh castShadow>
            <capsuleGeometry args={[0.24, 0.28, 10, 18]} />
            <meshStandardMaterial
              color="#fff4db"
              emissive={rig.paneEmissive}
              emissiveIntensity={rig.paneGlow * 0.95}
              roughness={0.24}
            />
          </mesh>
          {[-0.28, 0.28].map(cy => (
            <mesh key={cy} position={[0, cy, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 0.06, 16]} />
              <Mat role="brass" />
            </mesh>
          ))}
        </group>
      ))}

      {/* Right-side heirloom ceremonial tea urn on a lacquered stand */}
      <group position={[3.72, 0, 0.38]}>
        <Slab size={[0.88, 0.12, 0.82]} radius={0.03} role="lanternFrame" position={[0, 0.06, 0]} />
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <sphereGeometry args={[0.32, 20, 16]} />
          <Mat role="tin" />
        </mesh>
        <mesh position={[0, 0.72, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.2, 0.12, 18]} />
          <Mat role="brass" />
        </mesh>
        <mesh position={[0, 0.82, 0]} castShadow>
          <sphereGeometry args={[0.07, 12, 10]} />
          <Mat role="brass" />
        </mesh>
      </group>

      {/* Delicate blooming sakura cluster peeking from the upper-right moon-gate arch */}
      <group position={[3.45, 2.95, 0.05]}>
        {[
          [0, 0, 0, 0.22], [-0.28, 0.12, 0.08, 0.2], [-0.15, -0.2, 0.06, 0.18], [0.22, 0.15, -0.04, 0.2],
        ].map(([px, py, pz, s], pi) => (
          <Ball key={pi} role="petal" position={[px, py, pz]} scale={s} />
        ))}
      </group>
    </group>
  )
}
