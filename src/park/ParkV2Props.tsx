import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { BENCH_SPOTS, BRIDGE, PORTAL_SPOTS } from './parkV2Sim'
import { useHeroAsset, type HeroSlot } from './parkHeroAssets'
import { upgradeParkMaterial } from './parkMaterialLab'

const PROP_GLBS = [
  '/assets/park-v2/park-grocer.glb',
  '/assets/park-v2/park-kiosk.glb',
  '/assets/park-v2/park-bridge.glb',
  '/assets/park-v2/park-garden.glb',
  '/assets/park-v2/fal-tree-1.glb',
  '/assets/park-v2/fal-tree-2.glb',
  '/assets/park-v2/park-bush.glb',
  '/assets/park-v2/fal-river-rock.glb',
  '/assets/park-v2/fal-glossy-rock.glb',
  '/assets/park-v2/park-bench.glb',
  '/assets/park-v2/park-lamp.glb',
  '/assets/grocer/shopping-cart.glb',
]
PROP_GLBS.forEach((p) => useGLTF.preload(p))

function stylizeMaterial(material: THREE.Material | THREE.Material[], slotHint?: string): THREE.Material | THREE.Material[] {
  if (Array.isArray(material)) return material.map((m) => upgradeParkMaterial(m, slotHint))
  return upgradeParkMaterial(material, slotHint)
}

function PropInstance({
  url,
  position,
  rotation = [0, 0, 0],
  scale = 1,
  targetHeight,
  slotHint,
}: {
  url: string
  position: [number, number, number]
  rotation?: [number, number, number]
  scale?: number | [number, number, number]
  targetHeight?: number
  slotHint?: string
}) {
  const { scene } = useGLTF(url)
  const obj = useMemo(() => {
    const root = new THREE.Group()
    const cloned = scene.clone(true)
    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
        mesh.material = stylizeMaterial(mesh.material, slotHint)
      }
    })
    if (targetHeight) {
      const box = new THREE.Box3().setFromObject(cloned)
      const size = new THREE.Vector3()
      const center = new THREE.Vector3()
      box.getSize(size)
      box.getCenter(center)
      const s = size.y > 0.0001 ? targetHeight / size.y : 1
      cloned.position.set(-center.x * s, -box.min.y * s, -center.z * s)
      cloned.scale.setScalar(s)
    }
    root.add(cloned)
    return root
  }, [scene, targetHeight, slotHint])

  return <primitive object={obj} position={position} rotation={rotation} scale={scale} />
}

/** Uses a hand-made hero GLB when listed in hero/manifest.json, else the procedural placeholder. */
function HeroProp({ slot, url, ...rest }: { slot: HeroSlot } & Parameters<typeof PropInstance>[0]) {
  const asset = useHeroAsset(slot, url)
  return <PropInstance {...rest} url={asset.url} slotHint={slot} targetHeight={asset.targetHeight ?? rest.targetHeight} />
}

/** Pulsing golden ground ring highlighting interactive portals. */
function PortalRing({ x, z }: { x: number; z: number }) {
  const ringRef = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!ringRef.current) return
    const p = (clock.getElapsedTime() * 0.65) % 1
    const s = 0.85 + p * 0.55
    ringRef.current.scale.setScalar(s)
    ;(ringRef.current.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.55
  })
  return (
    <mesh ref={ringRef} position={[x, 0.04, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.78, 0.96, 32]} />
      <meshBasicMaterial color="#ffe180" transparent opacity={0.4} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

/** Smooth rounded stones lining the curved riverbank + lily pads + wildflowers. */
function RiverAndGroundDressing() {
  const riverStones: [number, number, number][] = useMemo(
    () => [
      [1.2, 4.4, 0.52], [0.5, 5.2, 0.45], [-0.2, 6.2, 0.55], [-1.2, 7.1, 0.62], [-2.2, 7.8, 0.48],
      [6.4, 1.5, 0.48], [7.8, 0.7, 0.52], [9.4, 0.0, 0.46],
      [5.5, 5.6, 0.50], [4.6, 6.6, 0.46], [6.6, 7.0, 0.52], [8.2, 7.8, 0.48],
    ],
    [],
  )

  const lilyPads: [number, number, number][] = useMemo(
    () => [
      [1.0, 6.6, 0.36], [1.6, 6.2, 0.28], [0.3, 7.2, 0.32], [4.2, 7.1, 0.30],
    ],
    [],
  )

  const flowerTufts: [number, number, string][] = useMemo(
    () => [
      [-1.8, -4.4, '#fff8e8'], [-4.2, -4.2, '#ffe57e'], [-2.6, -3.4, '#fff8e8'],
      [-11.8, 6.2, '#fff8e8'], [-10.2, 8.6, '#ffe57e'], [-6.6, 10.6, '#fff8e8'],
      [-2.8, 6.4, '#fff8e8'], [-1.4, 5.9, '#ffe57e'], [2.4, 11.4, '#fff8e8'],
      [3.2, 11.8, '#ffe57e'], [6.4, 12.2, '#ffe57e'], [8.2, 7.4, '#fff8e8'],
      [11.2, 6.8, '#fff8e8'], [-13.6, 4.6, '#fff8e8'],
    ],
    [],
  )

  return (
    <group>
      {/* Riverbank paved stones using FAL river rock GLB, embedded into the bank */}
      {riverStones.map(([x, z, s], i) => (
        <PropInstance
          key={`rs-${i}`}
          url="/assets/park-v2/fal-river-rock.glb"
          position={[x, -0.14, z]}
          rotation={[0, i * 0.9, 0]}
          targetHeight={s * 0.55}
          slotHint="stone"
        />
      ))}

      {/* Floating lily pads */}
      {lilyPads.map(([x, z, r], i) => (
        <mesh key={`lp-${i}`} position={[x, -0.31, z]} rotation={[-Math.PI / 2, 0, i * 1.1]}>
          <circleGeometry args={[r, 16, 0.25, Math.PI * 1.85]} />
          <meshStandardMaterial color="#7da84b" roughness={0.75} />
        </mesh>
      ))}

      {/* Layered short grass tufts + multi-petal wildflowers matching Park_v2.webp */}
      {flowerTufts.map(([x, z, col], i) => (
        <group key={`fl-${i}`} position={[x, 0.02, z]} rotation={[0, i * 1.3, 0]}>
          {/* Short grass blades */}
          {[-0.22, -0.09, 0.04, 0.18].map((ox, k) => (
            <mesh key={`g-${k}`} position={[ox, 0.08, (k % 2 ? 0.11 : -0.09)]} rotation={[0.12 * (k - 1.5), k * 0.9, 0.15 * (k % 2 ? 1 : -1)]}>
              <coneGeometry args={[0.045, 0.2, 4]} />
              <meshStandardMaterial color={k % 2 === 0 ? '#799941' : '#8ea84c'} roughness={0.9} />
            </mesh>
          ))}
          {/* Multi-petal flower heads */}
          {[-0.14, 0.02, 0.15].map((ox, k) => (
            <group key={`p-${k}`} position={[ox, 0.14 + (k % 2) * 0.04, (k % 2 ? 0.1 : -0.08)]}>
              <mesh position={[0, 0, 0]}>
                <sphereGeometry args={[0.042, 7, 6]} />
                <meshStandardMaterial color="#f5c84c" roughness={0.75} />
              </mesh>
              {[0, 1.26, 2.51, 3.77, 5.03].map((a, pi) => (
                <mesh key={pi} position={[Math.cos(a) * 0.048, 0, Math.sin(a) * 0.048]} scale={[1, 0.45, 1]}>
                  <sphereGeometry args={[0.032, 6, 5]} />
                  <meshStandardMaterial color={col} roughness={0.78} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      ))}
    </group>
  )
}

export function ParkV2Props({ night, cafeLight = 0.4, grocerLight = 0.45 }: { night: boolean; cafeLight?: number; grocerLight?: number }) {
  const lampPositions: [number, number][] = useMemo(
    () => [
      [-4.3, -12.06],
      [6.15, -8.28],
      [-8.89, 1.35],
      [-6.08, 8.03],
      [1.18, 3.19],
    ],
    [],
  )

  const lampIntensity = night ? 7.5 : 2.1

  return (
    <group>
      {/* 1. Arched-Roof Grocer Pavilion (top-left) + Parked Shopping Cart */}
      <HeroProp slot="grocer" url="/assets/park-v2/park-grocer.glb" position={[-13.78, 0, -13.76]} rotation={[0, 0.24, 0]} scale={1.12} />
      <PropInstance url="/assets/grocer/shopping-cart.glb" position={[-6.45, 0, -12.8]} rotation={[0, -0.55, 0]} targetHeight={0.95} />
      <pointLight position={[-13.2, 2.2, -11.5]} color="#ffe3b5" intensity={night ? grocerLight * 3.2 : grocerLight} distance={8} decay={2} />

      {/* 2. Compact Wooden Matcha Tea Kiosk (top-right) */}
      <HeroProp slot="kiosk" url="/assets/park-v2/park-kiosk.glb" position={[14.5, 0, -8.99]} rotation={[0, -0.22, 0]} scale={1.08} />
      <pointLight position={[14.2, 1.9, -7.2]} color="#ffe3b5" intensity={night ? cafeLight * 3.2 : cafeLight} distance={7.5} decay={2} />

      {/* 3. 4-Lantern Arched Wooden Bridge spanning the river */}
      <HeroProp slot="bridge" url="/assets/park-v2/park-bridge.glb" position={[BRIDGE.cx, -0.16, BRIDGE.cz]} rotation={[0, BRIDGE.yaw, 0]} scale={1.08} />
      <pointLight position={[BRIDGE.cx - 1.4, 1.5, BRIDGE.cz + 0.6]} color="#ffc868" intensity={night ? 7.0 : 2.2} distance={7.5} decay={2} />
      <pointLight position={[BRIDGE.cx + 1.4, 1.5, BRIDGE.cz - 0.3]} color="#ffc868" intensity={night ? 7.0 : 2.2} distance={7.5} decay={2} />

      {/* 4. Fenced Vegetable / Matcha Garden Plot (lower-left) */}
      <HeroProp slot="garden" url="/assets/park-v2/park-garden.glb" position={[-10.86, 0, 3.0]} rotation={[0, 0.22, 0]} scale={1.02} />

      {/* 5. Wooden Park Benches + Trash Bin */}
      {BENCH_SPOTS.map((b, i) => (
        <PropInstance key={`bench-${i}`} url="/assets/park-v2/park-bench.glb" position={[b.x, 0, b.z]} rotation={[0, b.yaw, 0]} scale={0.96} />
      ))}
      <mesh position={[3.65, 0.36, -6.5]} castShadow>
        <cylinderGeometry args={[0.20, 0.17, 0.72, 12]} />
        <meshStandardMaterial color="#676a6e" roughness={0.75} />
      </mesh>

      {/* 6. Stylized Pink Cherry Blossom Trees (FAL sculpted GLB) */}
      <HeroProp slot="cherryTree" url="/assets/park-v2/fal-tree-1.glb" position={[-14.6, 0, 1.8]} rotation={[0, 0.5, 0]} targetHeight={5.6} />
      <HeroProp slot="cherryTree" url="/assets/park-v2/fal-tree-1.glb" position={[-4.6, 0, -21.2]} rotation={[0, 1.4, 0]} targetHeight={4.9} />
      <HeroProp slot="cherryTree" url="/assets/park-v2/fal-tree-1.glb" position={[11.2, 0, -16.2]} rotation={[0, 2.3, 0]} targetHeight={5.1} />
      <HeroProp slot="cherryTree" url="/assets/park-v2/fal-tree-1.glb" position={[20.2, 0, -10.8]} rotation={[0, 0.9, 0]} targetHeight={4.8} />

      {/* 7. Plump Olive Oak Trees (FAL sculpted GLB) — shifted right so Matcha Café is unobstructed */}
      <HeroProp slot="oakTree" url="/assets/park-v2/fal-tree-2.glb" position={[16.2, 0, 5.8]} rotation={[0, 0.4, 0]} targetHeight={4.6} />
      <HeroProp slot="oakTree" url="/assets/park-v2/fal-tree-2.glb" position={[-9.8, 0, -23.2]} rotation={[0, 1.8, 0]} targetHeight={4.4} />

      {/* 8. Multi-Puff Bushes & Smooth Stylized Boulders */}
      <HeroProp slot="bush" url="/assets/park-v2/park-bush.glb" position={[8.6, 0, 12.6]} scale={1.75} />
      <HeroProp slot="bush" url="/assets/park-v2/park-bush.glb" position={[-7.6, 0, 4.5]} scale={0.85} />
      <HeroProp slot="bush" url="/assets/park-v2/park-bush.glb" position={[-8.6, 0, 4.9]} scale={0.68} />
      <HeroProp slot="bush" url="/assets/park-v2/park-bush.glb" position={[-15.2, 0, -9.2]} scale={0.92} />

      <HeroProp slot="boulder" url="/assets/park-v2/fal-glossy-rock.glb" position={[-3.06, -0.06, -4.15]} rotation={[0, 0.3, 0]} targetHeight={1.15} />
      <HeroProp slot="boulder" url="/assets/park-v2/fal-glossy-rock.glb" position={[-8.21, -0.06, 9.0]} rotation={[0, 1.1, 0]} targetHeight={1.02} />
      <HeroProp slot="boulder" url="/assets/park-v2/fal-glossy-rock.glb" position={[5.1, -0.06, 12.6]} rotation={[0, 2.2, 0]} targetHeight={1.08} />
      <HeroProp slot="boulder" url="/assets/park-v2/fal-glossy-rock.glb" position={[9.27, -0.06, 5.38]} rotation={[0, 0.7, 0]} targetHeight={1.05} />
      <HeroProp slot="boulder" url="/assets/park-v2/fal-glossy-rock.glb" position={[-13.4, -0.06, -2.5]} rotation={[0, 1.7, 0]} targetHeight={0.78} />

      {/* 9. Vintage Streetlamps with warm glowing pools */}
      {lampPositions.map(([x, z], i) => (
        <group key={`lamp-${i}`}>
          <HeroProp slot="lamp" url="/assets/park-v2/park-lamp.glb" position={[x, 0, z]} scale={0.98} />
          <pointLight position={[x, 2.35, z]} color="#ffd074" intensity={lampIntensity} distance={7.5} decay={2} />
        </group>
      ))}

      {/* 10. River stones, lily pads, swaying reeds & wildflower tufts */}
      <RiverAndGroundDressing />

      {/* 11. Subtle pulsing portal rings */}
      {PORTAL_SPOTS.map((p) => (
        <PortalRing key={p.id} x={p.x} z={p.z} />
      ))}
    </group>
  )
}
