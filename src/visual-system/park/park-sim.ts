import { CAFE_SITE, GARDEN_SITE, GROCER_SITE, MARKET_STALLS, MILL_SITE, SWING_SITE, getBridgeLayout, getParkRiverCurve, parkRiverHalfWidth, sampleParkTerrainY, type MarketStall } from './park-geometry'
import type { Movement } from '../../Hud'
import type { AnimationState } from '../characters/character-animations'

export type ParkPortalId = 'grocer' | 'tea' | 'garden'

export interface ParkPortalSpot {
  id: ParkPortalId
  x: number
  z: number
  radius: number
  label: string
}

export interface ParkBenchSpot {
  x: number
  z: number
  yaw: number
  seatX: number
  seatZ: number
}

export interface ParkContextInfo {
  action: 'portal' | 'sit' | 'stand' | 'market' | 'swing' | 'rack' | null
  portalId?: ParkPortalId
  stall?: MarketStall
  benchIndex?: number
  label: string
}

export const IDLE_PARK_CONTEXT: ParkContextInfo = { action: null, label: '' }

export const PARK_PORTALS: ParkPortalSpot[] = [
  { id: 'grocer', x: -13, z: -7.4, radius: 2.8, label: '🛒 Enter Grocer' },
  { id: 'tea', x: 13.8, z: -6, radius: 2.8, label: '🍵 Enter Matcha Café' },
  { id: 'garden', x: -13.2, z: 3.9, radius: 2.7, label: '🌱 Inspect Garden' },
]

export const PARK_BENCHES: ParkBenchSpot[] = [
  { x: 1.4, z: -2.9, yaw: -0.25, seatX: 1.36, seatZ: -2.70 },
  { x: 11.5, z: 3.8, yaw: -0.42, seatX: 11.35, seatZ: 3.60 },
]

const SOLID_OBSTACLES: { x: number; z: number; rx: number; rz: number }[] = [
  ...MARKET_STALLS.map(({x,z}) => ({ x, z, rx: 2.05, rz: 1.04 })),
  { ...SWING_SITE, rx: 1.2, rz: 0.5 },
  { ...MILL_SITE, rx: 1.5, rz: 1.5 },
  { ...GROCER_SITE, rx: 4.2, rz: 2.9 },
  { ...CAFE_SITE, rx: 2.4, rz: 2.0 },
  { ...GARDEN_SITE, rx: 1.6, rz: 1.4 },
  { x: -0.9, z: -0.4, rx: 0.9, rz: 0.8 },  // Meadow boulder
  { x: 10.1, z: 2.6, rx: 0.8, rz: 0.7 },   // East boulder
  { x: 0.25, z: -7.65, rx: 1.5, rz: 0.85 }, // Park ad noticeboard between grocer & café
  // Park benches (solid backrest/body so players cannot pass through, while leaving seatZ reachable)
  { x: 1.4, z: -3.02, rx: 0.88, rz: 0.24 },
  { x: 11.5, z: 3.35, rx: 0.88, rz: 0.22 },
  // Lamp posts
  { x: -4.6, z: -4.4, rx: 0.32, rz: 0.32 },
  { x: 5.4, z: -3.8, rx: 0.32, rz: 0.32 },
  { x: 0.25, z: 1.95, rx: 0.32, rz: 0.32 },
  { x: -7.6, z: 0.9, rx: 0.32, rz: 0.32 },
  { x: -6.8, z: 5.1, rx: 0.32, rz: 0.32 },
  // Tree trunks
  { x: -3.6, z: -9.8, rx: 0.55, rz: 0.55 },
  { x: 4.2, z: -9.2, rx: 0.55, rz: 0.55 },
  { x: -16.2, z: -0.8, rx: 0.55, rz: 0.55 },
  { x: 21, z: -9, rx: 0.55, rz: 0.55 },
  { x: -10, z: 10.6, rx: 0.55, rz: 0.55 },
  { x: -20, z: -12, rx: 0.6, rz: 0.6 },
  { x: 1.2, z: -13.6, rx: 0.5, rz: 0.5 },
]

export interface ParkPlayerSim {
  riding: boolean
  swinging: boolean
  bridgeEntry: number
  crossedByBike: boolean
  x: number
  y: number
  z: number
  yaw: number
  animationState: AnimationState
  walkSpeed: number
  sittingBench: number | null
  waveTimer: number
  clickTarget: { x: number; z: number } | null
}

const PORTAL_EXIT_SPAWNS: Record<ParkPortalId, { x: number; z: number; yaw: number }> = {
  // Right outside the Grocer door, facing outward into the park
  grocer: { x: -12.7, z: -6.9, yaw: 0.3 },
  // Right outside the Matcha Café kiosk, facing outward into the park
  tea: { x: 13.5, z: -5.6, yaw: -0.45 },
  // Right beside the Herb Garden entrance, facing outward toward the meadow
  garden: { x: -12.7, z: 4, yaw: 1.4 },
}

export function createInitialPlayerSim(fromPortal?: ParkPortalId | null): ParkPlayerSim {
  let entry = fromPortal ?? null
  if (!entry && typeof window !== 'undefined') {
    const stored = window.sessionStorage.getItem('cozy-park-entry-from')
    if (stored === 'grocer' || stored === 'tea' || stored === 'garden') {
      entry = stored
      window.sessionStorage.removeItem('cozy-park-entry-from')
    }
  }
  const spawn = entry ? PORTAL_EXIT_SPAWNS[entry] : { x: -2.4, z: 0.4, yaw: 0.2 }
  return {
    riding: false, swinging: false, bridgeEntry: 0, crossedByBike: false,
    x: spawn.x,
    y: sampleParkTerrainY(spawn.x, spawn.z) + 0.04,
    z: spawn.z,
    yaw: spawn.yaw,
    animationState: 'idle',
    walkSpeed: 0,
    sittingBench: null,
    waveTimer: 0,
    clickTarget: null,
  }
}

export function isPointOnBridge(x: number, z: number): { onBridge: boolean; y: number } {
  const bridge = getBridgeLayout()
  const dx = x - bridge.center.x
  const dz = z - bridge.center.z
  const along = dx * bridge.crossDir.x + dz * bridge.crossDir.z
  const perp = Math.abs(-dx * bridge.crossDir.z + dz * bridge.crossDir.x)
  const halfSpan = bridge.span * 0.5 + 0.35
  if (Math.abs(along) <= halfSpan && perp <= 1.25) {
    const t = Math.max(0, Math.min(1, (along + bridge.span * 0.5) / bridge.span))
    const baseY = Math.max(
      sampleParkTerrainY(bridge.westEnd.x, bridge.westEnd.z),
      sampleParkTerrainY(bridge.eastEnd.x, bridge.eastEnd.z),
    )
    return { onBridge: true, y: baseY + Math.sin(t * Math.PI) * 0.72 + 0.11 }
  }
  return { onBridge: false, y: sampleParkTerrainY(x, z) + 0.04 }
}

/** Outside the park or inside a building, tree or other solid object (the river is not counted) */
export function isParkPointBlocked(x: number, z: number): boolean {
  if (x < -25 || x > 22.8 || z < -15 || z > 15.5) return true
  return SOLID_OBSTACLES.some(obs => ((x - obs.x) / obs.rx) ** 2 + ((z - obs.z) / obs.rz) ** 2 < 1)
}

export function isParkPointWalkable(x: number, z: number): boolean {
  if (isPointOnBridge(x, z).onBridge) return true
  if (isParkPointBlocked(x, z)) return false

  // Check distance to organic river curve so player crosses ONLY via the wooden bridge
  for (const sample of riverSamples()) {
    if (Math.hypot(x - sample.x, z - sample.z) < sample.reach) return false
  }
  return true
}

let riverCache: { x: number; z: number; reach: number }[] | null = null

/** The river never moves, so its outline is sampled once rather than on every walkability check */
function riverSamples() {
  if (riverCache) return riverCache
  const curve = getParkRiverCurve()
  const pt = curve.getPoint(0)
  const samples = 160
  riverCache = []
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    curve.getPointAt(t, pt)
    riverCache.push({ x: pt.x, z: pt.z, reach: parkRiverHalfWidth(t) + 0.35 })
  }
  return riverCache
}

export function computeParkContext(sim: ParkPlayerSim): ParkContextInfo {
  if (sim.swinging) return { action: 'stand', label: 'Hop off' }
  const stall = MARKET_STALLS.find(s => Math.hypot(sim.x - s.x, sim.z - s.z - 0.3) < 2.18)
  if (stall) return { action: 'market', stall, label: `Shop · ${stall.name}` }
  if (Math.hypot(sim.x - SWING_SITE.x, sim.z - SWING_SITE.z + 0.4) < 2.35) return { action: 'swing', label: 'Ride swing' }
  if (Math.hypot(sim.x - 7, sim.z + 3.2) < 1.9) return { action: 'rack', label: 'Bike deliveries' }
  if (sim.sittingBench !== null) {
    return { action: 'stand', benchIndex: sim.sittingBench, label: '🧍 Stand Up' }
  }
  for (const portal of PARK_PORTALS) {
    if (Math.hypot(sim.x - portal.x, sim.z - portal.z) <= portal.radius) {
      return { action: 'portal', portalId: portal.id, label: portal.label }
    }
  }
  for (let i = 0; i < PARK_BENCHES.length; i++) {
    const b = PARK_BENCHES[i]
    if (Math.hypot(sim.x - b.x, sim.z - b.z) <= 2.3) {
      return { action: 'sit', benchIndex: i, label: '🪑 Sit on Bench' }
    }
  }
  return IDLE_PARK_CONTEXT
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  return a + diff * t
}

/** A relaxed stroll: unhurried enough to take in the park, quick enough to get places */
export const PLAYER_WALK_SPEED = 3.2

export function stepPlayerSim(sim: ParkPlayerSim, movement: Movement, dt: number): void {
  if (sim.swinging) {
    sim.walkSpeed = 0
    sim.animationState = 'sit'
    return
  }
  const clampedDt = Math.min(dt, 0.05)

  if (sim.waveTimer > 0) {
    sim.waveTimer = Math.max(0, sim.waveTimer - clampedDt)
  }

  let dx = (movement.right ? 1 : 0) - (movement.left ? 1 : 0)
  let dz = (movement.down ? 1 : 0) - (movement.up ? 1 : 0)

  // Manual WASD / DPad input cancels click-to-walk and stands up from bench
  if (dx !== 0 || dz !== 0) {
    sim.clickTarget = null
    if (sim.sittingBench !== null) {
      sim.sittingBench = null
    }
  } else if (sim.clickTarget && sim.sittingBench === null) {
    const tx = sim.clickTarget.x - sim.x
    const tz = sim.clickTarget.z - sim.z
    const dist = Math.hypot(tx, tz)
    if (dist < 0.25) {
      sim.clickTarget = null
    } else {
      dx = tx / dist
      dz = tz / dist
    }
  }

  const len = Math.hypot(dx, dz)
  if (len > 0.001) {
    const nx = dx / len
    const nz = dz / len
    // Ease into the stride rather than starting at full pace
    const speed = sim.walkSpeed + (PLAYER_WALK_SPEED * (sim.riding ? 1.6 : 1) - sim.walkSpeed) * (1 - Math.exp(-clampedDt * 8))
    const nextX = sim.x + nx * speed * clampedDt
    const nextZ = sim.z + nz * speed * clampedDt

    // Smooth wall sliding along X or Z if diagonal hits an obstacle/bank
    if (isParkPointWalkable(nextX, nextZ)) {
      sim.x = nextX
      sim.z = nextZ
    } else if (isParkPointWalkable(nextX, sim.z)) {
      sim.x = nextX
    } else if (isParkPointWalkable(sim.x, nextZ)) {
      sim.z = nextZ
    } else {
      sim.clickTarget = null
    }

    const targetYaw = Math.atan2(nx, nz)
    sim.yaw = lerpAngle(sim.yaw, targetYaw, 1 - Math.exp(-clampedDt * 10))
    sim.y = isPointOnBridge(sim.x, sim.z).y
    sim.walkSpeed = speed
    sim.animationState = sim.waveTimer > 0 ? 'wave' : 'walk'
  } else if (sim.sittingBench !== null) {
    const b = PARK_BENCHES[sim.sittingBench]
    sim.x = b.seatX
    sim.z = b.seatZ
    sim.y = sampleParkTerrainY(b.seatX, b.seatZ) + 0.24
    sim.yaw = b.yaw
    sim.walkSpeed = 0
    sim.animationState = sim.waveTimer > 0 ? 'wave' : 'sit'
  } else {
    sim.y = isPointOnBridge(sim.x, sim.z).y
    sim.walkSpeed = 0
    sim.animationState = sim.waveTimer > 0 ? 'wave' : 'idle'
  }
  if (!sim.riding) {
    sim.bridgeEntry = 0
    return
  }
  sim.animationState = 'cycle'
  const bridge = getBridgeLayout()
  const along = (sim.x - bridge.center.x) * bridge.crossDir.x + (sim.z - bridge.center.z) * bridge.crossDir.z
  if (!isPointOnBridge(sim.x, sim.z).onBridge) sim.bridgeEntry = 0
  else if (Math.abs(along) >= bridge.span * 0.44) {
    if (sim.bridgeEntry && sim.bridgeEntry !== Math.sign(along)) sim.crossedByBike = true
    sim.bridgeEntry = Math.sign(along)
  }
}
