import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { CanvasTexture, DoubleSide, SRGBColorSpace, type Group, type Mesh } from 'three'
import { Character } from '../characters/character-props'
import { GUEST_PROFILES } from '../characters/character-profiles'
import {
  MARKET_CENTER,
  MARKET_STALLS,
  MILL_SITE,
  SWING_SITE,
  SWING_YAW,
  deliveryDestinationFor,
  sampleParkTerrainY,
  type DeliveryDestId,
  type MarketStall,
} from './park-geometry'
import { PortalRing } from './park-architecture'
import { BIKE_INTERACT_RADIUS, isPointOnBridge, type ParkPlayerSim } from './park-sim'
import { Bicycle } from './Bicycle'

type Point = [number, number, number]
function RiversideSign({ text, height }: { text: string; height: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    ctx.font = 'bold 38px system-ui'
    canvas.width = Math.ceil(ctx.measureText(text).width) + 48
    canvas.height = 72
    ctx.fillStyle = '#fff1cc'
    ctx.roundRect(0, 0, canvas.width, canvas.height, 30)
    ctx.fill()
    ctx.fillStyle = '#255440'
    ctx.font = 'bold 38px system-ui'
    ctx.fillText(text, 24, 50)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    return map
  }, [text])
  useEffect(() => () => texture.dispose(), [texture])
  return <sprite position={[0,height,0]} scale={[texture.image.width / 136, 0.53, 1]}>
    <spriteMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
  </sprite>
}

function Timber({ at, size, color = '#995f38', turn = 0 }: { at: Point; size: Point; color?: string; turn?: number }) {
  return <mesh position={at} rotation={[turn, 0, 0]} castShadow receiveShadow>
    <boxGeometry args={size} /><meshStandardMaterial color={color} />
  </mesh>
}

/** Recognizable sculpted 3D produce & pantry goods arranged in tilted wooden market crates (Grocer-style!). */
function StallCrate({ itemId, position }: { itemId: string; position: Point }) {
  return (
    <group position={position} rotation={[0.14, 0, 0]}>
      {/* Slatted wooden produce crate */}
      <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.13, 0.56]} />
        <meshStandardMaterial color="#d89d58" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.095, 0]}>
        <boxGeometry args={[0.64, 0.07, 0.48]} />
        <meshStandardMaterial color="#b47b3d" roughness={0.9} />
      </mesh>

      {itemId === 'strawberry' && (
        <group position={[0, 0.15, 0]}>
          {[-0.2, 0, 0.2, -0.1, 0.1].map((x, j) => (
            <group key={j} position={[x, j > 2 ? 0.09 : 0, j > 2 ? -0.06 : 0.08]}>
              <mesh scale={[0.9, 1.15, 0.9]} castShadow>
                <sphereGeometry args={[0.075, 10, 8]} />
                <meshStandardMaterial color="#e03d42" roughness={0.42} />
              </mesh>
              <mesh position={[0, 0.075, 0]}>
                <cylinderGeometry args={[0.045, 0.02, 0.03, 6]} />
                <meshStandardMaterial color="#4f8b3c" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {itemId === 'blueberry' && (
        <group position={[0, 0.14, 0]}>
          {[-0.18, 0.18].map((px, p) => (
            <group key={p} position={[px, 0, 0]}>
              <mesh position={[0, 0.02, 0]}>
                <boxGeometry args={[0.26, 0.09, 0.26]} />
                <meshStandardMaterial color="#e5d9bf" roughness={0.8} />
              </mesh>
              {[-0.06, 0, 0.06, -0.03, 0.04].map((bx, b) => (
                <mesh key={b} position={[bx, 0.075 + (b > 2 ? 0.03 : 0), (b % 2 - 0.5) * 0.08]}>
                  <sphereGeometry args={[0.038, 8, 8]} />
                  <meshStandardMaterial color="#4b538e" roughness={0.35} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}

      {itemId === 'peach' && (
        <group position={[0, 0.16, 0]}>
          {[-0.19, 0, 0.19, -0.09, 0.09].map((x, j) => (
            <group key={j} position={[x, j > 2 ? 0.09 : 0, j > 2 ? -0.05 : 0.07]}>
              <mesh castShadow>
                <sphereGeometry args={[0.085, 10, 8]} />
                <meshStandardMaterial color={j % 2 ? '#f3a189' : '#f7ba8d'} roughness={0.62} />
              </mesh>
              <mesh position={[0.04, 0.075, 0]} rotation={[0, 0, -0.5]}>
                <boxGeometry args={[0.06, 0.02, 0.035]} />
                <meshStandardMaterial color="#5c9340" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {itemId === 'matcha' && (
        <group position={[0, 0.18, 0]}>
          {[-0.18, 0, 0.18].map((x, j) => (
            <group key={j} position={[x, 0, (j % 2 - 0.5) * 0.06]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.075, 0.075, 0.2, 12]} />
                <meshStandardMaterial color="#4b7b3e" roughness={0.32} metalness={0.18} />
              </mesh>
              <mesh position={[0, 0.105, 0]}>
                <cylinderGeometry args={[0.078, 0.078, 0.03, 12]} />
                <meshStandardMaterial color="#e8c775" metalness={0.35} roughness={0.35} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {itemId === 'tea' && (
        <group position={[0, 0.17, 0]}>
          {[-0.17, 0.17].map((x, j) => (
            <group key={j} position={[x, 0, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.085, 0.09, 0.18, 12]} />
                <meshStandardMaterial color="#7da254" transparent opacity={0.85} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.1, 0]}>
                <cylinderGeometry args={[0.068, 0.068, 0.04, 10]} />
                <meshStandardMaterial color="#b4834c" roughness={0.75} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {itemId === 'honey' && (
        <group position={[0, 0.18, 0]}>
          {[-0.16, 0.16].map((x, j) => (
            <group key={j} position={[x, 0, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.078, 0.088, 0.19, 10]} />
                <meshStandardMaterial color="#f2a92c" roughness={0.18} metalness={0.05} />
              </mesh>
              <mesh position={[0, 0.11, 0]}>
                <cylinderGeometry args={[0.07, 0.07, 0.038, 10]} />
                <meshStandardMaterial color="#f6e7c6" roughness={0.65} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {itemId === 'sugar' && (
        <group position={[0, 0.15, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.17, 0.12, 0.12, 12]} />
            <meshStandardMaterial color="#f6efe2" roughness={0.5} />
          </mesh>
          {[-0.06, 0.05, 0].map((x, j) => (
            <mesh key={j} position={[x, 0.07 + j * 0.015, (j - 1) * 0.03]} rotation={[0.2, j, 0.15]}>
              <boxGeometry args={[0.065, 0.055, 0.065]} />
              <meshStandardMaterial color="#ffffff" roughness={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {itemId === 'banana' && (
        <group position={[0, 0.16, 0]}>
          {[-0.14, 0, 0.14].map((x, j) => (
            <mesh key={j} position={[x, 0.02, 0]} rotation={[0.2, j * 0.25, 0.55]} castShadow>
              <torusGeometry args={[0.11, 0.036, 8, 14, Math.PI * 0.85]} />
              <meshStandardMaterial color="#f7c83b" roughness={0.45} />
            </mesh>
          ))}
        </group>
      )}

      {itemId === 'mango' && (
        <group position={[0, 0.16, 0]}>
          {[-0.17, 0.02, 0.19].map((x, j) => (
            <mesh key={j} position={[x, 0.01, (j % 2 - 0.5) * 0.08]} rotation={[0.2, j * 0.6, 0.35]} scale={[0.82, 1.22, 0.85]} castShadow>
              <sphereGeometry args={[0.088, 10, 8]} />
              <meshStandardMaterial color={j === 1 ? '#f06e3e' : '#f69e32'} roughness={0.38} />
            </mesh>
          ))}
        </group>
      )}

      {itemId === 'watermelon' && (
        <group position={[0, 0.19, 0]}>
          {[-0.16, 0.16].map((x, j) => (
            <group key={j} position={[x, 0, 0]}>
              <mesh scale={[1.18, 0.96, 0.96]} castShadow>
                <sphereGeometry args={[0.135, 12, 10]} />
                <meshStandardMaterial color="#3c7a3e" roughness={0.48} />
              </mesh>
              <mesh scale={[1.2, 0.98, 0.32]}>
                <sphereGeometry args={[0.135, 10, 8]} />
                <meshStandardMaterial color="#73ad54" roughness={0.5} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {itemId === 'milk' && (
        <group position={[0, 0.2, 0]}>
          {[-0.18, 0, 0.18].map((x, j) => (
            <group key={j} position={[x, 0, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.052, 0.074, 0.25, 12]} />
                <meshStandardMaterial color="#fcf7ec" roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.14, 0]}>
                <cylinderGeometry args={[0.044, 0.044, 0.03, 10]} />
                <meshStandardMaterial color="#67a6c2" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {itemId === 'ice' && (
        <group position={[0, 0.16, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.2, 0.16, 0.15, 12]} />
            <meshStandardMaterial color="#8ebbd1" roughness={0.45} metalness={0.2} />
          </mesh>
          {[-0.07, 0.06, 0, -0.02].map((x, j) => (
            <mesh key={j} position={[x, 0.09 + (j % 2) * 0.04, (j - 1.5) * 0.04]} rotation={[0.3 * j, 0.5 * j, 0.2]}>
              <boxGeometry args={[0.085, 0.085, 0.085]} />
              <meshStandardMaterial color="#d8f4ff" transparent opacity={0.86} roughness={0.1} />
            </mesh>
          ))}
        </group>
      )}

      {itemId === 'water' && (
        <group position={[0, 0.2, 0]}>
          {[-0.16, 0.16].map((x, j) => (
            <group key={j} position={[x, 0, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.055, 0.085, 0.24, 12]} />
                <meshStandardMaterial color="#7bd2e6" transparent opacity={0.84} roughness={0.12} />
              </mesh>
              <mesh position={[0, 0.13, 0]}>
                <cylinderGeometry args={[0.046, 0.046, 0.03, 10]} />
                <meshStandardMaterial color="#c4955e" />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  )
}

function MarketEntranceArch() {
  const x = MARKET_CENTER.x
  const z = MARKET_CENTER.z - 6.8
  const y = sampleParkTerrainY(x, z)
  return (
    <group position={[x, y, z]}>
      {[-2.3, 2.3].map(px => (
        <Timber key={px} at={[px, 1.5, 0]} size={[0.22, 3.0, 0.22]} color="#6f4428" />
      ))}
      <Timber at={[0, 2.92, 0]} size={[5.2, 0.22, 0.26]} color="#8c5532" />
      <Timber at={[0, 3.24, 0]} size={[4.1, 0.36, 0.16]} color="#f6e6be" />
      {[-1.4, 0, 1.4].map(lx => (
        <mesh key={lx} position={[lx, 2.68, 0.14]}>
          <sphereGeometry args={[0.11, 10, 8]} />
          <meshStandardMaterial color="#ffe79e" emissive="#ffb940" emissiveIntensity={1.6} />
        </mesh>
      ))}
      <RiversideSign height={3.85} text="Farmer’s Market Square" />
    </group>
  )
}

function DeliveryBeacon({ x, z, customer, onClick }: { x: number; z: number; customer: string; onClick?: () => void }) {
  const ringRef = useRef<Mesh>(null)
  const beamRef = useRef<Mesh>(null)
  const y = sampleParkTerrainY(x, z)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 3.4) * 0.14
      ringRef.current.scale.set(s, s, 1)
    }
    if (beamRef.current) {
      ;(beamRef.current.material as { opacity: number }).opacity = 0.18 + Math.sin(t * 2.8) * 0.07
    }
  })
  return (
    <group
      position={[x, y, z]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.delta > 6 || !onClick) return
        e.stopPropagation()
        onClick()
      }}
    >
      {/* Glowing vertical arrival beam visible across the expanded riverside */}
      <mesh ref={beamRef} position={[0, 3.6, 0]}>
        <cylinderGeometry args={[0.55, 0.85, 7.2, 18, 1, true]} />
        <meshBasicMaterial color="#ffd966" transparent opacity={0.22} side={DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 1.24, 32]} />
        <meshBasicMaterial color="#ffcf44" transparent opacity={0.88} depthWrite={false} toneMapped={false} />
      </mesh>
      <group rotation={[0, Math.PI, 0]}>
        <Character profile={GUEST_PROFILES[3]} animationState="wave" scale={0.96} />
      </group>
      <RiversideSign height={2.12} text={`${customer} · Delivery!`} />
    </group>
  )
}

function Farm() {
  const blades = useRef<Group>(null)
  useFrame((_, dt) => { if (blades.current) blades.current.rotation.z += dt * 0.38 })
  return <group position={[MILL_SITE.x, sampleParkTerrainY(MILL_SITE.x, MILL_SITE.z), MILL_SITE.z]} rotation={[0, 0.55, 0]}>
    <mesh position={[0, 1.9, 0]} castShadow><cylinderGeometry args={[0.85,1.4,3.8,12]} /><meshStandardMaterial color="#ffe1ac" /></mesh>
    <mesh position={[0, 4.37, 0]} castShadow><coneGeometry args={[1.3,1.65,12]} /><meshStandardMaterial color="#a54c37" /></mesh>
    <Timber at={[0,0.7,1.26]} size={[0.78,1.4,0.2]} color="#6b4028" />
    <group ref={blades} position={[0,3.4,1.41]}>
      {[0,1,2,3].map(i => <group key={i} rotation={[0,0,i*Math.PI/2]}>
        <Timber at={[0,1.37,0]} size={[0.115,2.75,0.12]} />
        <Timber at={[0.27,1.81,0]} size={[0.47,1.75,0.08]} color="#fff2c5" />
        {[1,1.54,2.08,2.62].map(y => <Timber key={y} at={[0.26,y,0.05]} size={[0.52,0.06,0.04]} />)}
      </group>)}
      <mesh><sphereGeometry args={[0.24,12,10]} /><meshStandardMaterial color="#734629" /></mesh>
    </group>
    {[0,1,2,3].map(i => <group key={i} position={[i*0.55-1,0,-2.8]}>
      <Timber at={[0,0.12,0]} size={[0.4,0.22,2.2]} color="#945534" />
      {[0,1,2,3,4].map(j => <mesh key={j} position={[0,0.28,j*0.43-0.86]} castShadow>
        <dodecahedronGeometry args={[0.26]} /><meshStandardMaterial color={i % 2 ? '#adc263' : '#7b9a43'} />
      </mesh>)}
    </group>)}
  </group>
}

export function Riverside({
  player,
  open,
  delivery,
  deliveryDest,
  deliveryCustomer,
  pro,
  onSelectStall,
  onSelectDelivery,
  onSelectBike,
}: {
  player: RefObject<ParkPlayerSim>
  open: boolean
  delivery: boolean
  deliveryDest?: DeliveryDestId
  deliveryCustomer?: string
  pro: boolean
  onSelectStall?: (stall: MarketStall) => void
  onSelectDelivery?: () => void
  onSelectBike?: () => void
}) {
  const swing = useRef<Group>(null)
  const parked = useRef<Group>(null)
  const bikeRing = useRef<Group>(null)
  const dest = deliveryDestinationFor(deliveryDest)
  useFrame(({ clock }) => {
    const sim = player.current
    if (parked.current) {
      parked.current.visible = !sim.riding
      if (!sim.riding) {
        const bikeY = isPointOnBridge(sim.bikeX, sim.bikeZ).y - 0.04
        parked.current.position.set(sim.bikeX, bikeY, sim.bikeZ)
        parked.current.rotation.set(0, sim.bikeYaw, 0)
        if (bikeRing.current) {
          const dist = Math.hypot(sim.x - sim.bikeX, sim.z - sim.bikeZ)
          bikeRing.current.visible = !sim.swinging && sim.sittingBench === null && dist <= BIKE_INTERACT_RADIUS
        }
      }
    }
    if (!swing.current) return
    const angle = Math.sin(clock.elapsedTime * 2.5) * (sim.swinging ? 0.54 : 0.06)
    swing.current.rotation.x = angle
    if (sim.swinging) {
      const localDz = -Math.sin(angle) * 1.75
      sim.x = SWING_SITE.x + localDz * Math.sin(SWING_YAW)
      sim.z = SWING_SITE.z + localDz * Math.cos(SWING_YAW)
      sim.y = sampleParkTerrainY(SWING_SITE.x, SWING_SITE.z) + 2.07 - 1.75 * Math.cos(angle)
      sim.yaw = Math.PI + SWING_YAW
    }
  })
  return <>
    <Farm />
    <MarketEntranceArch />
    <group
      ref={parked}
      position={[player.current.bikeX, sampleParkTerrainY(player.current.bikeX, player.current.bikeZ), player.current.bikeZ]}
      rotation={[0, player.current.bikeYaw, 0]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.delta > 6 || !onSelectBike) return
        e.stopPropagation()
        onSelectBike()
      }}
    >
      <Bicycle speed={0} />
      {/* Golden indicator ring lights up ONLY when the player walks close to the parked bicycle */}
      <group ref={bikeRing} visible={false}>
        <PortalRing position={[0, 0.08, 0]} scale={0.78} />
      </group>
    </group>
    <group
      position={[SWING_SITE.x, sampleParkTerrainY(SWING_SITE.x, SWING_SITE.z), SWING_SITE.z]}
      rotation={[0, SWING_YAW, 0]}
    >
      {[-1,1].flatMap(x => [-1,1].map(d => <Timber key={`${x}-${d}`} at={[x,1.22,d*0.4]} size={[0.14,2.58,0.14]} turn={-d*0.32} />))}
      <Timber at={[0,2.44,0]} size={[2.5,0.18,0.18]} color="#b04b3b" />
      <group ref={swing} position={[0,2.4,0]}>
        {[-0.44,0.44].map(x => <Timber key={x} at={[x,-0.875,0]} size={[0.032,1.75,0.032]} color="#705031" />)}
        <Timber at={[0,-1.75,0]} size={[1,0.1,0.46]} color="#eaac4f" />
      </group>
    </group>
    {delivery && (
      <DeliveryBeacon
        x={dest.x}
        z={dest.z}
        customer={deliveryCustomer ?? 'Sora'}
        onClick={onSelectDelivery}
      />
    )}
    {MARKET_STALLS.map((stall, index) => {
      const { x, z, yaw, name, stripe, items } = stall
      const crateSpacing = items.length === 4 ? 0.78 : 0.96
      return (
        <group
          key={name}
          position={[x, sampleParkTerrainY(x, z), z]}
          rotation={[0, yaw, 0]}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            if (e.delta > 6 || !onSelectStall) return
            e.stopPropagation()
            onSelectStall(stall)
          }}
        >
          {/* Pulsing golden indicator ring at the front counter of each Farmer's Market stall */}
          <PortalRing position={[0, 0.08, 1.38]} scale={0.94} dimmed={!open} />
          {/* Tiered wooden Grocer-style counter & rear shelf */}
          <Timber at={[0, 0.42, 0.36]} size={[3.6, 0.84, 0.78]} color="#9d633b" />
          <Timber at={[0, 0.85, 0.36]} size={[3.72, 0.08, 0.86]} color="#c98e54" />
          <Timber at={[0, 0.95, -0.58]} size={[3.4, 0.08, 0.34]} color="#b57a44" />
          {[-1.68, 1.68].map(px => <Timber key={px} at={[px, 1.05, 0]} size={[0.12, 2.1, 0.12]} color="#6f4327" />)}
          {[-1.68, 1.68].map(px => <Timber key={`b-${px}`} at={[px, 1.05, -0.68]} size={[0.1, 2.1, 0.1]} color="#6f4327" />)}
          {/* Striped canvas awning */}
          {Array.from({ length: 11 }, (_, i) => (
            <group key={i} position={[(i - 5) * 0.34, 2.12, 0.04]}>
              <Timber at={[0, 0, 0]} size={[0.345, 0.09, 1.98]} color={i % 2 ? '#fff2d0' : stripe} turn={0.22} />
              <mesh position={[0, -0.23, 0.96]} scale={[1, 1, 0.36]}>
                <sphereGeometry args={[0.17, 10, 8]} />
                <meshStandardMaterial color={i % 2 ? '#fff2d0' : stripe} />
              </mesh>
            </group>
          ))}
          {/* Warm stall lanterns */}
          {[-1.15, 1.15].map(lx => (
            <mesh key={lx} position={[lx, 1.88, 0.78]}>
              <sphereGeometry args={[0.09, 10, 8]} />
              <meshStandardMaterial color="#ffe9a6" emissive="#ffb938" emissiveIntensity={open ? 1.4 : 0.4} />
            </mesh>
          ))}
          {/* Sculpted 3D ingredients displayed on the counter (visible whenever open, softly shuttered at night) */}
          {open ? (
            <>
              <group position={[0, 0.17, -0.24]}>
                <Character profile={GUEST_PROFILES[1 + index * 2]} animationState="idle" scale={1.08} />
              </group>
              {items.map((itemId, i) => (
                <StallCrate
                  key={itemId}
                  itemId={itemId}
                  position={[(i - (items.length - 1) / 2) * crateSpacing, 0.89, 0.42]}
                />
              ))}
            </>
          ) : (
            <Timber at={[0, 1.32, 0.2]} size={[3.36, 1.05, 0.1]} color="#5f7e65" />
          )}
          <RiversideSign height={2.92} text={`${pro ? '' : 'PRO · '}${name}${open ? '' : ' · 8 AM–6 PM'}`} />
        </group>
      )
    })}
  </>
}
