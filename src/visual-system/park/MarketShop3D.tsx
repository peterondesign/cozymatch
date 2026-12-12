import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Character } from '../characters/character-props'
import { GUEST_PROFILES } from '../characters/character-profiles'
import { createProduce, type ProduceId } from '../grocer/shop/produce'
import { createPovHandMaterials, createPovHandRigGeometries } from '../povHand'
import { MARKET_STOCK, marketPrice } from '../../game/riverside'
import { grocerCatalog } from '../../grocerCatalog'
import { MARKET_STALLS, type MarketStall } from './park-geometry'

export interface MarketFlightEvent {
  seq: number
  kind: 'pick' | 'return' | 'checkout'
  itemId?: string
  items?: string[]
}

export interface MarketShop3DProps {
  stall: MarketStall
  basket: Record<string, number>
  open: boolean
  pro: boolean
  remainingFor: (id: string) => number
  onPickItem: (id: string) => void
  onReturnItem: (id: string) => void
  onHoverItem: (id: string | null) => void
  flightEvent: MarketFlightEvent | null
}

/** Auto-scale a cloned Grocer produce group to fit cleanly inside target width & depth. */
function buildFittedProduce(id: ProduceId, maxW: number, maxD: number, maxH: number): THREE.Group {
  const g = createProduce(id)
  g.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(g)
  const size = box.getSize(new THREE.Vector3())
  const scale = Math.min(
    maxW / Math.max(size.x, 1e-3),
    maxD / Math.max(size.z, 1e-3),
    maxH / Math.max(size.y, 1e-3),
  )
  g.scale.setScalar(scale)
  // Re-center X/Z and rest bottom flush on y = 0
  g.updateMatrixWorld(true)
  const fitted = new THREE.Box3().setFromObject(g)
  const center = fitted.getCenter(new THREE.Vector3())
  g.position.set(-center.x, -fitted.min.y, -center.z)
  const wrap = new THREE.Group()
  wrap.add(g)
  return wrap
}

/** High-DPI handcrafted wooden market price plaque showing item name, half-off savings, and stock. */
function makeMarketPlaqueTexture(
  name: string,
  grocerPrice: number,
  salePrice: number,
  left: number,
  stripe: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 224
  const ctx = c.getContext('2d')!

  // Warm parchment-cream board with timber rim
  ctx.fillStyle = '#5f3b1e'
  ctx.beginPath()
  ctx.roundRect(0, 0, 512, 224, 24)
  ctx.fill()

  ctx.fillStyle = '#fff6df'
  ctx.beginPath()
  ctx.roundRect(10, 10, 492, 204, 18)
  ctx.fill()

  // Stall accent top band
  ctx.fillStyle = stripe
  ctx.beginPath()
  ctx.roundRect(18, 18, 476, 36, 10)
  ctx.fill()

  ctx.fillStyle = '#fffaf0'
  ctx.font = '800 22px "Nunito", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(left > 0 ? `${left} LEFT · HALF-OFF MARKET` : 'SOLD OUT TODAY', 256, 36)

  // Ingredient title
  ctx.fillStyle = '#3c2514'
  ctx.font = '900 44px "Nunito", system-ui, sans-serif'
  ctx.fillText(name, 256, 98)

  // Crossed-out Grocer price + bold half-off gold price
  ctx.font = '700 32px "Nunito", system-ui, sans-serif'
  ctx.fillStyle = '#9c8369'
  const oldTxt = `${grocerPrice}g`
  ctx.fillText(oldTxt, 152, 166)
  const oldW = ctx.measureText(oldTxt).width
  ctx.strokeStyle = '#c84b3c'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(152 - oldW / 2 - 4, 168)
  ctx.lineTo(152 + oldW / 2 + 4, 164)
  ctx.stroke()

  // Arrow & bold price pill
  ctx.fillStyle = '#2d6a47'
  ctx.beginPath()
  ctx.roundRect(210, 136, 178, 58, 16)
  ctx.fill()
  ctx.fillStyle = '#fff7d4'
  ctx.font = '900 38px "Nunito", system-ui, sans-serif'
  ctx.fillText(`✦ ${salePrice}g`, 299, 167)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeStallSignTexture(title: string, stripe: string, open: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 160
  const ctx = c.getContext('2d')!

  ctx.fillStyle = '#623c20'
  ctx.beginPath()
  ctx.roundRect(0, 0, 768, 160, 26)
  ctx.fill()

  ctx.fillStyle = '#fff5dc'
  ctx.beginPath()
  ctx.roundRect(12, 12, 744, 136, 20)
  ctx.fill()

  ctx.strokeStyle = stripe
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.roundRect(20, 20, 728, 120, 14)
  ctx.stroke()

  ctx.fillStyle = '#332012'
  ctx.font = '900 54px "Nunito", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, 384, 68)

  ctx.fillStyle = stripe
  ctx.font = '800 24px "Nunito", system-ui, sans-serif'
  ctx.fillText(open ? 'FRESH FROM THE RIVERSIDE · 50% OFF GROCER' : 'CLOSED · RESTOCKS FRESH AT 8:00 AM', 384, 118)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Single interactive Grocer-style wooden produce crate sitting on the market counter. */
function MarketProduceCrate({
  itemId,
  name,
  grocerPrice,
  salePrice,
  left,
  inBasket,
  stripe,
  position,
  canInteract,
  bounceTrigger,
  onPick,
  onHover,
}: {
  itemId: ProduceId
  name: string
  grocerPrice: number
  salePrice: number
  left: number
  inBasket: number
  stripe: string
  position: [number, number, number]
  canInteract: boolean
  bounceTrigger: number
  onPick: () => void
  onHover: (hovering: boolean) => void
}) {
  const [hovered, setHovered] = useState(false)
  const crateRef = useRef<THREE.Group>(null)
  const pileRef = useRef<THREE.Group>(null)
  const outlineMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const bounceRef = useRef(0)

  const available = Math.max(0, left - inBasket)

  useEffect(() => {
    if (bounceTrigger > 0) bounceRef.current = 1
  }, [bounceTrigger])

  const produceModel = useMemo(() => buildFittedProduce(itemId, 0.88, 0.72, 0.56), [itemId])
  const plaqueTex = useMemo(
    () => makeMarketPlaqueTexture(name, grocerPrice, salePrice, available, stripe),
    [name, grocerPrice, salePrice, available, stripe],
  )
  useEffect(() => () => plaqueTex.dispose(), [plaqueTex])

  const crateWood = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b97b42', roughness: 0.72 }), [])
  const crateTrim = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8f592b', roughness: 0.78 }), [])
  const crateLiner = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5c381c', roughness: 0.92 }), [])
  useEffect(() => () => {
    crateWood.dispose()
    crateTrim.dispose()
    crateLiner.dispose()
  }, [crateWood, crateTrim, crateLiner])

  useFrame(({ clock }, dt) => {
    const clamped = Math.min(dt, 0.05)
    if (bounceRef.current > 0) {
      bounceRef.current = Math.max(0, bounceRef.current - clamped * 4.2)
    }
    const spring = 1 + Math.sin(bounceRef.current * Math.PI) * 0.12

    if (crateRef.current) {
      const targetY = position[1] + (hovered && canInteract && available > 0 ? 0.045 : 0)
      crateRef.current.position.y = THREE.MathUtils.lerp(crateRef.current.position.y, targetY, 1 - Math.exp(-clamped * 14))
    }

    if (pileRef.current) {
      const stockRatio = available <= 0 ? 0.001 : 0.48 + 0.52 * (available / MARKET_STOCK)
      const sy = THREE.MathUtils.lerp(pileRef.current.scale.y, stockRatio * spring, 1 - Math.exp(-clamped * 10))
      const sxz = THREE.MathUtils.lerp(pileRef.current.scale.x, spring, 1 - Math.exp(-clamped * 12))
      pileRef.current.scale.set(sxz, sy, sxz)
    }

    if (outlineMatRef.current) {
      const active = hovered && canInteract && available > 0
      outlineMatRef.current.opacity = active
        ? 0.62 + 0.36 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 7.5))
        : 0
    }
  })

  return (
    <group
      ref={crateRef}
      position={position}
      rotation={[0.24, 0, 0]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        setHovered(true)
        onHover(true)
      }}
      onPointerOut={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        setHovered(false)
        onHover(false)
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        onPick()
      }}
    >
      {/* Slanted wooden crate floor & slatted walls */}
      <mesh position={[0, 0.03, 0]} material={crateLiner} castShadow receiveShadow>
        <boxGeometry args={[1.04, 0.05, 0.86]} />
      </mesh>
      {/* Front & back cedar slats */}
      <mesh position={[0, 0.14, 0.42]} material={crateWood} castShadow receiveShadow>
        <boxGeometry args={[1.08, 0.22, 0.055]} />
      </mesh>
      <mesh position={[0, 0.19, -0.42]} material={crateWood} castShadow receiveShadow>
        <boxGeometry args={[1.08, 0.32, 0.055]} />
      </mesh>
      {/* Side walls + corner posts */}
      {[-0.515, 0.515].map(sx => (
        <group key={sx}>
          <mesh position={[sx, 0.16, 0]} material={crateWood} castShadow receiveShadow>
            <boxGeometry args={[0.055, 0.26, 0.86]} />
          </mesh>
          <mesh position={[sx, 0.17, 0.41]} material={crateTrim} castShadow>
            <boxGeometry args={[0.075, 0.28, 0.075]} />
          </mesh>
          <mesh position={[sx, 0.20, -0.41]} material={crateTrim} castShadow>
            <boxGeometry args={[0.075, 0.34, 0.075]} />
          </mesh>
        </group>
      ))}

      {/* Real Grocer-grade sculpted 3D produce pile */}
      <group ref={pileRef} position={[0, 0.06, -0.02]}>
        <primitive object={produceModel} />
      </group>

      {/* Pulsing golden hover outline around the crate (exact Grocer visual language!) */}
      <mesh position={[0, 0.22, 0]} visible={hovered && canInteract && available > 0}>
        <boxGeometry args={[1.14, 0.46, 0.94]} />
        <meshBasicMaterial
          ref={outlineMatRef}
          color="#ffe066"
          wireframe={false}
          transparent
          opacity={0}
          side={THREE.BackSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {hovered && canInteract && available > 0 && (
        <mesh position={[0, 0.27, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.56, 0.62, 32]} />
          <meshBasicMaterial color="#ffe57f" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
        </mesh>
      )}

      {/* Handcrafted angled price plaque on front lip */}
      <mesh position={[0, 0.07, 0.49]} rotation={[-0.22, 0, 0]} castShadow>
        <boxGeometry args={[0.92, 0.40, 0.035]} />
        <meshStandardMaterial color="#6e4423" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.07, 0.51]} rotation={[-0.22, 0, 0]}>
        <planeGeometry args={[0.89, 0.38]} />
        <meshStandardMaterial map={plaqueTex} roughness={0.62} />
      </mesh>
    </group>
  )
}

const BASKET_SLOTS: [number, number, number][] = [
  [-0.36, 0.06, -0.08],
  [0.0, 0.06, -0.10],
  [0.36, 0.06, -0.08],
  [-0.22, 0.06, 0.14],
  [0.22, 0.06, 0.14],
  [-0.34, 0.22, 0.04],
  [0.0, 0.24, 0.02],
  [0.34, 0.22, 0.04],
  [-0.18, 0.34, -0.06],
  [0.18, 0.34, -0.06],
  [0.0, 0.38, 0.10],
  [-0.28, 0.38, 0.12],
]

function BasketItemMesh({
  itemId,
  slotIndex,
  onReturn,
}: {
  itemId: ProduceId
  slotIndex: number
  onReturn: () => void
}) {
  const [hover, setHover] = useState(false)
  const model = useMemo(() => buildFittedProduce(itemId, 0.34, 0.30, 0.24), [itemId])
  const slot = BASKET_SLOTS[slotIndex % BASKET_SLOTS.length]
  const yaw = ((slotIndex * 1.618) % 1) * Math.PI * 2
  const ref = useRef<THREE.Group>(null)

  useFrame((_, dt) => {
    if (!ref.current) return
    const targetScale = hover ? 1.14 : 1.0
    const s = THREE.MathUtils.lerp(ref.current.scale.x, targetScale, 1 - Math.exp(-Math.min(dt, 0.05) * 14))
    ref.current.scale.setScalar(s)
  })

  return (
    <group
      ref={ref}
      position={[slot[0], slot[1], slot[2]]}
      rotation={[0, yaw, 0]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        setHover(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        setHover(false)
        document.body.style.cursor = ''
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        onReturn()
      }}
    >
      <primitive object={model} />
    </group>
  )
}

interface ActiveFlight {
  id: number
  mesh: THREE.Group
  from: THREE.Vector3
  to: THREE.Vector3
  t: number
  dur: number
  arc: number
  spin: number
  scaleFrom: number
  scaleTo: number
}

const BASKET_BASE_POS = new THREE.Vector3(0, 0.72, 2.38)

/** First-person 3D Farmer's Market stall stage with Grocer produce crates, POV hands + wicker basket & flying items. */
function MarketStageContent({
  stall,
  basket,
  open,
  pro,
  remainingFor,
  onPickItem,
  onReturnItem,
  onHoverItem,
  flightEvent,
}: MarketShop3DProps) {
  const { camera } = useThree()
  const basketGroupRef = useRef<THREE.Group>(null)
  const flightsGroupRef = useRef<THREE.Group>(null)
  const activeFlightsRef = useRef<ActiveFlight[]>([])
  const flightCounterRef = useRef(0)
  const basketDipRef = useRef(0)
  const keeperWaveRef = useRef(0)
  const stallTransitionRef = useRef(0)
  const prevStallIdRef = useRef(stall.id)
  const [bounceCounts, setBounceCounts] = useState<Record<string, number>>({})
  const [keeperAnim, setKeeperAnim] = useState<'idle' | 'wave'>('idle')

  const stallIndex = useMemo(
    () => Math.max(0, MARKET_STALLS.findIndex(s => s.id === stall.id)),
    [stall.id],
  )
  const stallItems = useMemo(
    () => grocerCatalog.filter(item => stall.items.includes(item.id)),
    [stall],
  )
  const cratePositions = useMemo<[number, number, number][]>(() => {
    const n = stallItems.length
    const spacing = n === 4 ? 1.18 : 1.38
    return stallItems.map((_, i) => [(i - (n - 1) / 2) * spacing, 1.07, 0.24])
  }, [stallItems])

  // Sculpted anatomical POV hands holding the sides of the woven market basket
  const leftHandGeo = useMemo(() => createPovHandRigGeometries(-1, 'basket', 1.1), [])
  const rightHandGeo = useMemo(() => createPovHandRigGeometries(1, 'basket', 1.1), [])
  const handMats = useMemo(() => createPovHandMaterials(false), [])
  const signTex = useMemo(() => makeStallSignTexture(stall.name, stall.stripe, open), [stall.name, stall.stripe, open])
  const wickerMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#c68a46', roughness: 0.74, sheen: 0.25, sheenColor: new THREE.Color('#f7d59c') }), [])
  const wickerRimMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8f5827', roughness: 0.68 }), [])
  const clothLinerMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff4da', roughness: 0.88 }), [])
  const basketBodyGeo = useMemo(() => new RoundedBoxGeometry(1.22, 0.36, 0.74, 3, 0.08), [])

  useEffect(() => () => {
    for (const geo of [leftHandGeo, rightHandGeo]) {
      geo.skin.dispose(); geo.sleeve.dispose(); geo.cuff.dispose(); geo.nails.dispose()
    }
    handMats.skin.dispose(); handMats.sleeve.dispose(); handMats.cuff.dispose(); handMats.nail.dispose()
    signTex.dispose()
    wickerMat.dispose(); wickerRimMat.dispose(); clothLinerMat.dispose()
    basketBodyGeo.dispose()
  }, [leftHandGeo, rightHandGeo, handMats, signTex, wickerMat, wickerRimMat, clothLinerMat, basketBodyGeo])

  // Smooth swoop when hopping between the 4 Market Square stalls
  useEffect(() => {
    if (prevStallIdRef.current !== stall.id) {
      prevStallIdRef.current = stall.id
      stallTransitionRef.current = 1
      keeperWaveRef.current = 1.6
      setKeeperAnim('wave')
    }
  }, [stall.id])

  // Flat list of items currently resting inside the 3D wicker basket (up to 12 visible meshes)
  const basketEntries = useMemo(() => {
    const list: { key: string; id: ProduceId; slot: number }[] = []
    let slot = 0
    for (const [id, qty] of Object.entries(basket)) {
      const cap = Math.min(qty, 4)
      for (let i = 0; i < cap; i++) {
        if (list.length >= BASKET_SLOTS.length) break
        list.push({ key: `${id}-${i}`, id: id as ProduceId, slot })
        slot += 1
      }
    }
    return list
  }, [basket])

  // Spawn real 3D parabolic produce flights on pick / return / checkout
  useEffect(() => {
    if (!flightEvent || !flightsGroupRef.current) return
    const spawnFlight = (itemId: string, from: THREE.Vector3, to: THREE.Vector3, dur: number, arc: number, scaleTo: number) => {
      const mesh = buildFittedProduce(itemId as ProduceId, 0.42, 0.38, 0.34)
      mesh.position.copy(from)
      flightsGroupRef.current?.add(mesh)
      flightCounterRef.current += 1
      activeFlightsRef.current.push({
        id: flightCounterRef.current,
        mesh,
        from: from.clone(),
        to: to.clone(),
        t: 0,
        dur,
        arc,
        spin: (Math.random() - 0.5) * 4.5,
        scaleFrom: 1,
        scaleTo,
      })
    }

    if (flightEvent.kind === 'pick' && flightEvent.itemId) {
      const idx = stallItems.findIndex(i => i.id === flightEvent.itemId)
      const cratePos = idx >= 0 ? cratePositions[idx] : [0, 1.2, 0.2]
      const slot = BASKET_SLOTS[Math.min(basketEntries.length, BASKET_SLOTS.length - 1)]
      const from = new THREE.Vector3(cratePos[0], cratePos[1] + 0.35, cratePos[2])
      const to = BASKET_BASE_POS.clone().add(new THREE.Vector3(slot[0], slot[1] + 0.14, slot[2]))
      spawnFlight(flightEvent.itemId, from, to, 0.54, 1.15, 0.84)
      setBounceCounts(prev => ({ ...prev, [flightEvent.itemId!]: (prev[flightEvent.itemId!] ?? 0) + 1 }))
      keeperWaveRef.current = 1.2
      setKeeperAnim('wave')
    } else if (flightEvent.kind === 'return' && flightEvent.itemId) {
      const idx = stallItems.findIndex(i => i.id === flightEvent.itemId)
      const cratePos = idx >= 0 ? cratePositions[idx] : [0, 1.2, 0.2]
      const from = BASKET_BASE_POS.clone().add(new THREE.Vector3(0, 0.18, 0))
      const to = new THREE.Vector3(cratePos[0], cratePos[1] + 0.28, cratePos[2])
      spawnFlight(flightEvent.itemId, from, to, 0.48, 0.95, 0.75)
      setBounceCounts(prev => ({ ...prev, [flightEvent.itemId!]: (prev[flightEvent.itemId!] ?? 0) + 1 }))
    } else if (flightEvent.kind === 'checkout' && flightEvent.items?.length) {
      const sample = flightEvent.items.slice(0, 8)
      sample.forEach((id, i) => {
        const slot = BASKET_SLOTS[i % BASKET_SLOTS.length]
        const from = BASKET_BASE_POS.clone().add(new THREE.Vector3(slot[0], slot[1] + 0.15, slot[2]))
        const to = new THREE.Vector3((i - (sample.length - 1) / 2) * 0.16, 1.65, -0.55)
        spawnFlight(id, from, to, 0.52 + i * 0.05, 1.1, 0.18)
      })
      keeperWaveRef.current = 2.4
      setKeeperAnim('wave')
    }
  }, [flightEvent, stallItems, cratePositions, basketEntries.length])

  useFrame(({ clock, pointer }, dt) => {
    const clamped = Math.min(dt, 0.05)
    const t = clock.elapsedTime

    // Subtle first-person gaze parallax + gentle stall-hop camera glide
    if (stallTransitionRef.current > 0) {
      stallTransitionRef.current = Math.max(0, stallTransitionRef.current - clamped * 3.2)
    }
    const hopOffset = stallTransitionRef.current * stallTransitionRef.current * 0.85
    const desiredCamX = pointer.x * 0.34 + hopOffset
    const desiredCamY = 1.96 + pointer.y * 0.12 + Math.sin(t * 1.4) * 0.015
    const desiredCamZ = 3.68
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, 1 - Math.exp(-clamped * 6))
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, 1 - Math.exp(-clamped * 6))
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, 1 - Math.exp(-clamped * 6))
    camera.lookAt(pointer.x * 0.22, 1.18 + pointer.y * 0.08, -0.25)

    // First-person wicker basket breathing + catch-dip recoil
    if (basketDipRef.current > 0) {
      basketDipRef.current = Math.max(0, basketDipRef.current - clamped * 5.2)
    }
    if (basketGroupRef.current) {
      const dip = Math.sin(basketDipRef.current * Math.PI) * 0.085
      basketGroupRef.current.position.set(
        BASKET_BASE_POS.x + pointer.x * 0.11,
        BASKET_BASE_POS.y + Math.sin(t * 2.1) * 0.014 - dip,
        BASKET_BASE_POS.z,
      )
      basketGroupRef.current.rotation.set(
        0.16 + dip * 0.9,
        -pointer.x * 0.06,
        Math.sin(t * 1.3) * 0.012,
      )
    }

    // Stallkeeper wave timer
    if (keeperWaveRef.current > 0) {
      keeperWaveRef.current = Math.max(0, keeperWaveRef.current - clamped)
      if (keeperWaveRef.current === 0) setKeeperAnim('idle')
    }

    // Advance parabolic 3D produce flights
    const flights = activeFlightsRef.current
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i]
      f.t += clamped / f.dur
      if (f.t >= 1) {
        flightsGroupRef.current?.remove(f.mesh)
        flights.splice(i, 1)
        basketDipRef.current = 1
        continue
      }
      const u = f.t
      const eased = u * u * (3 - 2 * u)
      f.mesh.position.lerpVectors(f.from, f.to, eased)
      f.mesh.position.y += Math.sin(u * Math.PI) * f.arc
      f.mesh.rotation.y += f.spin * clamped
      f.mesh.rotation.x = Math.sin(u * Math.PI) * 0.45
      const sc = THREE.MathUtils.lerp(f.scaleFrom, f.scaleTo, eased)
      f.mesh.scale.setScalar(sc)
    }
  })

  const canInteract = open && pro

  return (
    <>
      <color attach="background" args={[open ? '#f6dfb2' : '#30435b']} />
      <fog attach="fog" args={[open ? '#f4dcb0' : '#2c3d54', 10, 32]} />

      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.7} color="#fff7e2" position={[0, 10, 6]} target={[0, 1, 0]} scale={[18, 10, 1]} />
        <Lightformer form="rect" intensity={0.95} color="#ffd99a" position={[-8, 5, 4]} target={[0, 1, 0]} scale={[10, 8, 1]} />
      </Environment>

      <hemisphereLight args={[open ? '#fff3d6' : '#85a2cc', open ? '#90a968' : '#3c4a3e', open ? 1.1 : 0.65]} />
      <directionalLight
        castShadow
        position={[4.5, 8.5, 5.5]}
        intensity={open ? 2.1 : 0.75}
        color={open ? '#fff0cd' : '#b7cff0'}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      />
      {/* Warm under-awning market lantern point light */}
      <pointLight position={[0, 2.55, 0.85]} intensity={open ? 2.6 : 1.5} distance={8} color="#ffcf77" />

      {/* Sunny Market Square cobble ground + distant riverside green hills */}
      <mesh position={[0, 0, -2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[42, 34]} />
        <meshStandardMaterial color={open ? '#d8c39b' : '#57584d'} roughness={0.92} />
      </mesh>
      <mesh position={[-5.5, 0.8, -11]} scale={[1.6, 0.55, 1]}>
        <sphereGeometry args={[6.5, 18, 12]} />
        <meshStandardMaterial color={open ? '#86b565' : '#3d5446'} roughness={0.95} />
      </mesh>
      <mesh position={[6.5, 1.1, -13]} scale={[1.8, 0.65, 1]}>
        <sphereGeometry args={[7.2, 18, 12]} />
        <meshStandardMaterial color={open ? '#74a356' : '#34493d'} roughness={0.95} />
      </mesh>

      {/* Festive bunting garland strung behind the stall */}
      {Array.from({ length: 11 }, (_, i) => {
        const u = (i - 5) / 5
        const x = u * 4.4
        const y = 3.25 - (1 - u * u) * 0.35
        return (
          <mesh key={i} position={[x, y, -1.9]} rotation={[0, 0, Math.PI]}>
            <coneGeometry args={[0.2, 0.32, 3]} />
            <meshStandardMaterial color={i % 2 === 0 ? stall.stripe : '#fff2cf'} roughness={0.8} />
          </mesh>
        )
      })}

      {/* ═══ Full 3D Farmer's Market Wooden Stall Counter & Striped Awning ═══ */}
      <group position={[0, 0, 0]}>
        {/* Heavy cedar stall counter base & warm polished counter slab */}
        <mesh position={[0, 0.5, 0.16]} castShadow receiveShadow>
          <boxGeometry args={[5.4, 1.0, 1.24]} />
          <meshStandardMaterial color="#9c6238" roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.03, 0.18]} castShadow receiveShadow>
          <boxGeometry args={[5.62, 0.09, 1.36]} />
          <meshPhysicalMaterial color="#c88d52" roughness={0.52} clearcoat={0.18} />
        </mesh>
        {/* Decorative timber front apron trim */}
        <mesh position={[0, 0.52, 0.79]} receiveShadow>
          <boxGeometry args={[5.1, 0.76, 0.04]} />
          <meshStandardMaterial color="#834e29" roughness={0.85} />
        </mesh>
        {/* Rear shelf behind stallkeeper */}
        <mesh position={[0, 1.18, -1.32]} castShadow receiveShadow>
          <boxGeometry args={[4.9, 0.09, 0.55]} />
          <meshStandardMaterial color="#b37742" roughness={0.78} />
        </mesh>
        {/* Four sturdy timber stall posts */}
        {[-2.58, 2.58].map(px => (
          <group key={px}>
            <mesh position={[px, 1.55, 0.45]} castShadow>
              <boxGeometry args={[0.16, 3.1, 0.16]} />
              <meshStandardMaterial color="#6e4326" roughness={0.82} />
            </mesh>
            <mesh position={[px, 1.55, -1.35]} castShadow>
              <boxGeometry args={[0.14, 3.1, 0.14]} />
              <meshStandardMaterial color="#6e4326" roughness={0.82} />
            </mesh>
          </group>
        ))}

        {/* Striped scalloped canvas awning overhead */}
        {Array.from({ length: 15 }, (_, i) => {
          const x = (i - 7) * 0.39
          const color = i % 2 === 0 ? stall.stripe : '#fff3d4'
          return (
            <group key={i} position={[x, 3.06, -0.35]}>
              <mesh rotation={[0.24, 0, 0]} castShadow>
                <boxGeometry args={[0.395, 0.1, 2.55]} />
                <meshStandardMaterial color={color} roughness={0.85} />
              </mesh>
              <mesh position={[0, -0.30, 1.24]} scale={[1, 1, 0.38]}>
                <sphereGeometry args={[0.195, 10, 8]} />
                <meshStandardMaterial color={color} roughness={0.85} />
              </mesh>
            </group>
          )
        })}

        {/* Glowing warm hanging market lanterns */}
        {[-1.78, 1.78].map(lx => (
          <group key={lx} position={[lx, 2.66, 0.72]}>
            <mesh position={[0, 0.16, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.32, 6]} />
              <meshStandardMaterial color="#4e321a" />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.13, 14, 12]} />
              <meshStandardMaterial color="#ffebb0" emissive="#ffb938" emissiveIntensity={open ? 1.55 : 0.7} toneMapped={false} />
            </mesh>
          </group>
        ))}

        {/* Wooden Stall Signboard */}
        <mesh position={[0, 2.58, -1.15]} castShadow>
          <boxGeometry args={[3.1, 0.66, 0.08]} />
          <meshStandardMaterial color="#623c20" roughness={0.78} />
        </mesh>
        <mesh position={[0, 2.58, -1.10]}>
          <planeGeometry args={[3.02, 0.62]} />
          <meshStandardMaterial map={signTex} roughness={0.6} />
        </mesh>

        {/* Smiling 3D Stallkeeper standing behind the counter (matching Riverside.tsx profile!) */}
        {open && (
          <group position={[0, 0.18, -0.68]} rotation={[0, 0, 0]}>
            <Character profile={GUEST_PROFILES[1 + stallIndex * 2]} animationState={keeperAnim} scale={1.48} />
          </group>
        )}

        {/* Interactive Grocer-Grade Wooden Produce Crates on the counter */}
        {stallItems.map((item, i) => (
          <MarketProduceCrate
            key={`${stall.id}-${item.id}`}
            itemId={item.id as ProduceId}
            name={item.name}
            grocerPrice={item.price}
            salePrice={marketPrice(item.price)}
            left={remainingFor(item.id)}
            inBasket={basket[item.id] ?? 0}
            stripe={stall.stripe}
            position={cratePositions[i]}
            canInteract={canInteract}
            bounceTrigger={bounceCounts[item.id] ?? 0}
            onPick={() => onPickItem(item.id)}
            onHover={h => {
              document.body.style.cursor = h && canInteract ? 'pointer' : ''
              onHoverItem(h ? item.id : null)
            }}
          />
        ))}
      </group>

      {/* Active parabolic 3D produce flights */}
      <group ref={flightsGroupRef} />

      {/* ═══ First-Person Woven Wicker Market Basket + Anatomically Connected POV Hands ═══ */}
      <group ref={basketGroupRef} position={[BASKET_BASE_POS.x, BASKET_BASE_POS.y, BASKET_BASE_POS.z]}>
        {/* Woven wicker outer body */}
        <mesh geometry={basketBodyGeo} position={[0, -0.02, 0]} material={wickerMat} castShadow receiveShadow />
        {/* Warm cream linen basket liner inside */}
        <mesh position={[0, 0.08, 0]} material={clothLinerMat} receiveShadow>
          <boxGeometry args={[1.10, 0.20, 0.62]} />
        </mesh>
        {/* Braided upper rim */}
        <mesh position={[0, 0.17, 0.35]} material={wickerRimMat} castShadow>
          <boxGeometry args={[1.28, 0.07, 0.07]} />
        </mesh>
        <mesh position={[0, 0.17, -0.35]} material={wickerRimMat} castShadow>
          <boxGeometry args={[1.28, 0.07, 0.07]} />
        </mesh>
        {[-0.61, 0.61].map(sx => (
          <mesh key={sx} position={[sx, 0.17, 0]} material={wickerRimMat} castShadow>
            <boxGeometry args={[0.07, 0.07, 0.76]} />
          </mesh>
        ))}

        {/* Anatomically connected Left & Right POV Hands + Linen Sleeves gripping the wicker basket */}
        <group position={[-0.64, 0.21, 0.16]} rotation={[0.14, 0.28, -0.22]} scale={3.65}>
          <mesh geometry={leftHandGeo.skin} material={handMats.skin} castShadow />
          <mesh geometry={leftHandGeo.nails} material={handMats.nail} />
          <mesh geometry={leftHandGeo.cuff} material={handMats.cuff} castShadow />
          <mesh geometry={leftHandGeo.sleeve} material={handMats.sleeve} castShadow />
        </group>
        <group position={[0.64, 0.21, 0.16]} rotation={[0.14, -0.28, 0.22]} scale={3.65}>
          <mesh geometry={rightHandGeo.skin} material={handMats.skin} castShadow />
          <mesh geometry={rightHandGeo.nails} material={handMats.nail} />
          <mesh geometry={rightHandGeo.cuff} material={handMats.cuff} castShadow />
          <mesh geometry={rightHandGeo.sleeve} material={handMats.sleeve} castShadow />
        </group>

        {/* Real 3D produce resting inside the wicker basket (click any item to fly it back!) */}
        {basketEntries.map(entry => (
          <BasketItemMesh
            key={entry.key}
            itemId={entry.id}
            slotIndex={entry.slot}
            onReturn={() => onReturnItem(entry.id)}
          />
        ))}
      </group>
    </>
  )
}

export function MarketShop3D(props: MarketShop3DProps) {
  useEffect(() => () => { document.body.style.cursor = '' }, [])
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 1.96, 3.68], fov: 44, near: 0.1, far: 60 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.04 }}
      className="river-market-canvas"
    >
      <MarketStageContent {...props} />
    </Canvas>
  )
}
