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
  action: 'portal' | 'sit' | 'stand' | 'market' | 'swing' | 'bike' | null
  portalId?: ParkPortalId
  stall?: MarketStall
  benchIndex?: number
  /** True only when the player is standing right beside the parked bicycle. */
  nearBike: boolean
  label: string
}

export const IDLE_PARK_CONTEXT: ParkContextInfo = { action: null, nearBike: false, label: '' }

export const DEFAULT_BIKE_SPOT = { x: 7, z: -3.2, yaw: 1.2 }
export const BIKE_INTERACT_RADIUS = 2.45
export const BENCH_INTERACT_RADIUS = 2.15
const BIKE_SPOT_STORAGE_KEY = 'cozy-park-bike-spot'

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
  { x: 6.2, z: 15.6, rx: 0.6, rz: 0.6 },
  { x: 29.8, z: 16.4, rx: 0.65, rz: 0.65 },
  { x: 29.4, z: 26.2, rx: 0.6, rz: 0.6 },
  { x: 4.8, z: 26.8, rx: 0.6, rz: 0.6 },
  { x: -27.2, z: 11.4, rx: 0.65, rz: 0.65 },
  // Market entrance arch posts
  { x: 14.7, z: 16.0, rx: 0.35, rz: 0.35 },
  { x: 19.3, z: 16.0, rx: 0.35, rz: 0.35 },
]

export interface ParkPlayerSim {
  riding: boolean
  swinging: boolean
  bridgeEntry: number
  crossedByBike: boolean
  /** World coordinates where the bicycle is currently parked when not being ridden. */
  bikeX: number
  bikeZ: number
  bikeYaw: number
  x: number
  y: number
  z: number
  yaw: number
  animationState: AnimationState
  walkSpeed: number
  sittingBench: number | null
  waveTimer: number
  clickTarget: { x: number; z: number } | null
  clickPath: { x: number; z: number }[]
  /** When non-null (third-person bike chase camera), WASD/D-pad steers relative to this heading. */
  steerCameraYaw: number | null
}

function loadSavedBikeSpot(): { x: number; z: number; yaw: number } {
  if (typeof window === 'undefined') return { ...DEFAULT_BIKE_SPOT }
  try {
    const raw = window.sessionStorage.getItem(BIKE_SPOT_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_BIKE_SPOT }
    const parsed = JSON.parse(raw)
    if (
      typeof parsed?.x === 'number' &&
      typeof parsed?.z === 'number' &&
      typeof parsed?.yaw === 'number' &&
      Number.isFinite(parsed.x) &&
      Number.isFinite(parsed.z) &&
      Number.isFinite(parsed.yaw) &&
      isParkPointWalkable(parsed.x, parsed.z)
    ) {
      return { x: parsed.x, z: parsed.z, yaw: parsed.yaw }
    }
  } catch {
    // ignore corrupted sessionStorage
  }
  return { ...DEFAULT_BIKE_SPOT }
}

function persistBikeSpot(x: number, z: number, yaw: number): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(BIKE_SPOT_STORAGE_KEY, JSON.stringify({ x, z, yaw }))
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Mounts or dismounts the park bicycle anywhere in the world.
 * Mounting requires standing within `BIKE_INTERACT_RADIUS` of the parked bike (unless `force` is true,
 * e.g. exiting the Café on a packed delivery). Dismounting parks the bicycle right at the player's
 * current spot and steps the player slightly aside onto walkable ground.
 */
export function mountOrDismountBike(
  sim: ParkPlayerSim,
  nextRiding: boolean,
  force = false,
): boolean {
  if (nextRiding) {
    if (sim.riding) return true
    const dist = Math.hypot(sim.x - sim.bikeX, sim.z - sim.bikeZ)
    if (!force && dist > BIKE_INTERACT_RADIUS) return false
    sim.swinging = false
    sim.sittingBench = null
    sim.clickTarget = null
    sim.clickPath = []
    if (!force) {
      sim.x = sim.bikeX
      sim.z = sim.bikeZ
      sim.yaw = sim.bikeYaw
      sim.y = isPointOnBridge(sim.x, sim.z).y
    } else {
      sim.bikeX = sim.x
      sim.bikeZ = sim.z
      sim.bikeYaw = sim.yaw
    }
    sim.riding = true
    sim.bridgeEntry = 0
    return true
  }

  if (!sim.riding) return false
  // Park the bicycle right where the player stops!
  sim.bikeX = sim.x
  sim.bikeZ = sim.z
  sim.bikeYaw = sim.yaw
  persistBikeSpot(sim.bikeX, sim.bikeZ, sim.bikeYaw)
  sim.riding = false
  sim.bridgeEntry = 0

  // Step gently aside so the player stands beside the parked frame rather than overlapping it
  const rightX = Math.cos(sim.yaw)
  const rightZ = -Math.sin(sim.yaw)
  const fwdX = Math.sin(sim.yaw)
  const fwdZ = Math.cos(sim.yaw)
  const candidates = [
    { x: sim.x + rightX * 0.82, z: sim.z + rightZ * 0.82 },
    { x: sim.x - rightX * 0.82, z: sim.z - rightZ * 0.82 },
    { x: sim.x - fwdX * 0.9, z: sim.z - fwdZ * 0.9 },
    { x: sim.x + fwdX * 0.9, z: sim.z + fwdZ * 0.9 },
  ]
  for (const spot of candidates) {
    if (isParkPointWalkable(spot.x, spot.z)) {
      sim.x = spot.x
      sim.z = spot.z
      sim.y = isPointOnBridge(spot.x, spot.z).y
      break
    }
  }
  return false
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
  let autoBike = false
  if (typeof window !== 'undefined') {
    if (!entry) {
      const stored = window.sessionStorage.getItem('cozy-park-entry-from')
      if (stored === 'grocer' || stored === 'tea' || stored === 'garden') {
        entry = stored
        window.sessionStorage.removeItem('cozy-park-entry-from')
      }
    }
    if (window.sessionStorage.getItem('cozy-park-auto-bike') === '1') {
      autoBike = true
      window.sessionStorage.removeItem('cozy-park-auto-bike')
    }
  }
  const spawn = entry ? PORTAL_EXIT_SPAWNS[entry] : { x: -2.4, z: 0.4, yaw: 0.2 }
  const savedBike = autoBike ? { x: spawn.x, z: spawn.z, yaw: spawn.yaw } : loadSavedBikeSpot()
  return {
    riding: autoBike, swinging: false, bridgeEntry: 0, crossedByBike: false,
    bikeX: savedBike.x,
    bikeZ: savedBike.z,
    bikeYaw: savedBike.yaw,
    x: spawn.x,
    y: sampleParkTerrainY(spawn.x, spawn.z) + 0.04,
    z: spawn.z,
    yaw: spawn.yaw,
    animationState: autoBike ? 'cycle' : 'idle',
    walkSpeed: 0,
    sittingBench: null,
    waveTimer: 0,
    clickTarget: null,
    clickPath: [],
    steerCameraYaw: null,
  }
}

export function isPointOnBridge(x: number, z: number): { onBridge: boolean; y: number } {
  const bridge = getBridgeLayout()
  const dx = x - bridge.center.x
  const dz = z - bridge.center.z
  const along = dx * bridge.crossDir.x + dz * bridge.crossDir.z
  const perp = Math.abs(-dx * bridge.crossDir.z + dz * bridge.crossDir.x)
  const halfSpan = bridge.span * 0.5 + 0.42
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

const WALK_MIN_X = -28.5
const WALK_MAX_X = 31.5
const WALK_MIN_Z = -15.0
const WALK_MAX_Z = 28.5

/** Outside the park or inside a building, tree or other solid object (the river is not counted) */
export function isParkPointBlocked(x: number, z: number): boolean {
  if (x < WALK_MIN_X || x > WALK_MAX_X || z < WALK_MIN_Z || z > WALK_MAX_Z) return true
  return SOLID_OBSTACLES.some(obs => ((x - obs.x) / obs.rx) ** 2 + ((z - obs.z) / obs.rz) ** 2 < 1)
}

export function isParkPointWalkable(x: number, z: number): boolean {
  if (isPointOnBridge(x, z).onBridge) return true
  if (isParkPointBlocked(x, z)) return false

  // Check distance to organic river curve so player crosses ONLY via the wooden bridge
  for (const sample of riverSamples()) {
    const dx = x - sample.x
    const dz = z - sample.z
    if (dx * dx + dz * dz < sample.reachSq) return false
  }
  return true
}

let riverCache: { x: number; z: number; reach: number; reachSq: number }[] | null = null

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
    const reach = parkRiverHalfWidth(t) + 0.35
    riverCache.push({ x: pt.x, z: pt.z, reach, reachSq: reach * reach })
  }
  return riverCache
}

// ── Static Grid A* Pathfinder for Natural Click-to-Walk & Delivery Guidance ──

const GRID_STEP = 0.75
const GRID_COLS = Math.floor((WALK_MAX_X - WALK_MIN_X) / GRID_STEP) + 1
const GRID_ROWS = Math.floor((WALK_MAX_Z - WALK_MIN_Z) / GRID_STEP) + 1

let navGridCache: Uint8Array | null = null

function getNavGrid(): Uint8Array {
  if (navGridCache) return navGridCache
  const grid = new Uint8Array(GRID_COLS * GRID_ROWS)
  for (let r = 0; r < GRID_ROWS; r++) {
    const z = WALK_MIN_Z + r * GRID_STEP
    for (let c = 0; c < GRID_COLS; c++) {
      const x = WALK_MIN_X + c * GRID_STEP
      grid[r * GRID_COLS + c] = isParkPointWalkable(x, z) ? 1 : 0
    }
  }
  navGridCache = grid
  return grid
}

function cellToWorld(c: number, r: number): { x: number; z: number } {
  return { x: WALK_MIN_X + c * GRID_STEP, z: WALK_MIN_Z + r * GRID_STEP }
}

function worldToCell(x: number, z: number): { c: number; r: number } {
  return {
    c: Math.max(0, Math.min(GRID_COLS - 1, Math.round((x - WALK_MIN_X) / GRID_STEP))),
    r: Math.max(0, Math.min(GRID_ROWS - 1, Math.round((z - WALK_MIN_Z) / GRID_STEP))),
  }
}

/** Finds the closest walkable point around (x, z) so clicking on a stall/bench walks smoothly right up to it. */
export function nearestWalkablePoint(x: number, z: number, maxRadius = 4.2): { x: number; z: number } | null {
  const cx = Math.max(WALK_MIN_X + 0.2, Math.min(WALK_MAX_X - 0.2, x))
  const cz = Math.max(WALK_MIN_Z + 0.2, Math.min(WALK_MAX_Z - 0.2, z))
  if (isParkPointWalkable(cx, cz)) return { x: cx, z: cz }
  for (let r = 0.45; r <= maxRadius; r += 0.45) {
    const steps = Math.max(12, Math.ceil((2 * Math.PI * r) / 0.55))
    let best: { x: number; z: number; d: number } | null = null
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2
      const px = cx + Math.cos(a) * r
      const pz = cz + Math.sin(a) * r
      if (!isParkPointWalkable(px, pz)) continue
      const d = (px - cx) ** 2 + (pz - cz) ** 2
      if (!best || d < best.d) best = { x: px, z: pz, d }
    }
    if (best) return { x: best.x, z: best.z }
  }
  return null
}

function hasClearSegment(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  const dist = Math.hypot(b.x - a.x, b.z - a.z)
  const steps = Math.max(2, Math.ceil(dist / 0.35))
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    if (!isParkPointWalkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false
  }
  return true
}

const NEIGHBORS: [number, number, number][] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2],
]

/** Plans a smooth, obstacle- and river-aware route (automatically routing across the wooden bridge!). */
export function findParkPath(
  from: { x: number; z: number },
  to: { x: number; z: number },
): { x: number; z: number }[] {
  const goal = nearestWalkablePoint(to.x, to.z)
  if (!goal) return []
  if (Math.hypot(goal.x - from.x, goal.z - from.z) < 0.22) return []
  if (hasClearSegment(from, goal)) return [goal]

  const grid = getNavGrid()
  const findNearestCell = (pt: { x: number; z: number }) => {
    const base = worldToCell(pt.x, pt.z)
    if (grid[base.r * GRID_COLS + base.c]) return base
    for (let rad = 1; rad <= 5; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nc = base.c + dc
          const nr = base.r + dr
          if (nc >= 0 && nc < GRID_COLS && nr >= 0 && nr < GRID_ROWS && grid[nr * GRID_COLS + nc]) {
            return { c: nc, r: nr }
          }
        }
      }
    }
    return null
  }

  const startCell = findNearestCell(from)
  const goalCell = findNearestCell(goal)
  if (!startCell || !goalCell) return []

  const total = GRID_COLS * GRID_ROWS
  const startIdx = startCell.r * GRID_COLS + startCell.c
  const goalIdx = goalCell.r * GRID_COLS + goalCell.c
  if (startIdx === goalIdx) return [goal]

  const gScore = new Float32Array(total).fill(Infinity)
  const fScore = new Float32Array(total).fill(Infinity)
  const cameFrom = new Int32Array(total).fill(-1)
  const closed = new Uint8Array(total)
  const inOpen = new Uint8Array(total)

  // Compact binary min-heap on fScore
  const heap: number[] = [startIdx]
  gScore[startIdx] = 0
  fScore[startIdx] = Math.hypot(goalCell.c - startCell.c, goalCell.r - startCell.r)
  inOpen[startIdx] = 1

  const heapPush = (idx: number) => {
    let i = heap.length
    heap.push(idx)
    while (i > 0) {
      const p = (i - 1) >> 1
      if (fScore[heap[p]] <= fScore[heap[i]]) break
      const tmp = heap[p]
      heap[p] = heap[i]
      heap[i] = tmp
      i = p
    }
  }
  const heapPop = () => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length > 0) {
      heap[0] = last
      let i = 0
      while (true) {
        const l = i * 2 + 1
        const r = l + 1
        let smallest = i
        if (l < heap.length && fScore[heap[l]] < fScore[heap[smallest]]) smallest = l
        if (r < heap.length && fScore[heap[r]] < fScore[heap[smallest]]) smallest = r
        if (smallest === i) break
        const tmp = heap[i]
        heap[i] = heap[smallest]
        heap[smallest] = tmp
        i = smallest
      }
    }
    return top
  }

  let found = false
  while (heap.length > 0) {
    const cur = heapPop()
    if (cur === goalIdx) {
      found = true
      break
    }
    if (closed[cur]) continue
    closed[cur] = 1
    const cr = Math.floor(cur / GRID_COLS)
    const cc = cur - cr * GRID_COLS
    const curG = gScore[cur]

    for (const [dc, dr, stepCost] of NEIGHBORS) {
      const nc = cc + dc
      const nr = cr + dr
      if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue
      const nIdx = nr * GRID_COLS + nc
      if (closed[nIdx] || !grid[nIdx]) continue
      // Prevent corner cutting diagonally across obstacles or water banks
      if (dc !== 0 && dr !== 0) {
        if (!grid[cr * GRID_COLS + nc] || !grid[nr * GRID_COLS + cc]) continue
      }
      const nextG = curG + stepCost
      if (nextG < gScore[nIdx]) {
        cameFrom[nIdx] = cur
        gScore[nIdx] = nextG
        fScore[nIdx] = nextG + Math.hypot(goalCell.c - nc, goalCell.r - nr)
        if (!inOpen[nIdx]) {
          inOpen[nIdx] = 1
          heapPush(nIdx)
        } else {
          heapPush(nIdx)
        }
      }
    }
  }

  if (!found) return []

  // Reconstruct raw polyline and string-pull to minimal smooth waypoints
  const raw: { x: number; z: number }[] = [goal]
  let node = cameFrom[goalIdx]
  while (node !== -1 && node !== startIdx) {
    const nr = Math.floor(node / GRID_COLS)
    const nc = node - nr * GRID_COLS
    raw.push(cellToWorld(nc, nr))
    node = cameFrom[node]
  }
  raw.push({ x: from.x, z: from.z })
  raw.reverse()

  const smoothed: { x: number; z: number }[] = []
  let anchor = 0
  while (anchor < raw.length - 1) {
    let farthest = anchor + 1
    for (let test = raw.length - 1; test > anchor + 1; test--) {
      if (hasClearSegment(raw[anchor], raw[test])) {
        farthest = test
        break
      }
    }
    smoothed.push(raw[farthest])
    anchor = farthest
  }
  return smoothed
}

export function computeParkContext(sim: ParkPlayerSim): ParkContextInfo {
  const nearBike =
    !sim.riding &&
    !sim.swinging &&
    sim.sittingBench === null &&
    Math.hypot(sim.x - sim.bikeX, sim.z - sim.bikeZ) <= BIKE_INTERACT_RADIUS

  if (sim.swinging) return { action: 'stand', nearBike: false, label: 'Hop off' }
  const stall = MARKET_STALLS.find(s => {
    const frontX = s.x + Math.sin(s.yaw) * 1.38
    const frontZ = s.z + Math.cos(s.yaw) * 1.38
    return Math.hypot(sim.x - frontX, sim.z - frontZ) < 2.25
  })
  if (stall) return { action: 'market', stall, nearBike, label: `Shop · ${stall.name}` }
  if (Math.hypot(sim.x - SWING_SITE.x, sim.z - SWING_SITE.z) < 2.35) {
    return { action: 'swing', nearBike, label: 'Ride swing' }
  }
  if (sim.sittingBench !== null) {
    return { action: 'stand', benchIndex: sim.sittingBench, nearBike: false, label: '🧍 Stand Up' }
  }
  for (const portal of PARK_PORTALS) {
    if (Math.hypot(sim.x - portal.x, sim.z - portal.z) <= portal.radius) {
      return { action: 'portal', portalId: portal.id, nearBike, label: portal.label }
    }
  }
  for (let i = 0; i < PARK_BENCHES.length; i++) {
    const b = PARK_BENCHES[i]
    if (Math.hypot(sim.x - b.x, sim.z - b.z) <= BENCH_INTERACT_RADIUS) {
      return { action: 'sit', benchIndex: i, nearBike, label: '🪑 Sit on Bench' }
    }
  }
  if (nearBike) {
    return { action: 'bike', nearBike: true, label: '🚲 Ride bike' }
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

  const rawX = (movement.right ? 1 : 0) - (movement.left ? 1 : 0)
  const rawZ = (movement.down ? 1 : 0) - (movement.up ? 1 : 0)
  let dx = rawX
  let dz = rawZ

  // When third-person chase cam is active, WASD/D-pad moves naturally relative to the camera view!
  if ((rawX !== 0 || rawZ !== 0) && sim.steerCameraYaw !== null) {
    const fwdX = Math.sin(sim.steerCameraYaw)
    const fwdZ = Math.cos(sim.steerCameraYaw)
    const rightX = -fwdZ
    const rightZ = fwdX
    const fwd = -rawZ
    dx = fwdX * fwd + rightX * rawX
    dz = fwdZ * fwd + rightZ * rawX
  }

  // Manual WASD / DPad input cancels click-to-walk and stands up from bench
  if (rawX !== 0 || rawZ !== 0) {
    sim.clickTarget = null
    sim.clickPath = []
    if (sim.sittingBench !== null) {
      sim.sittingBench = null
    }
  } else if (sim.sittingBench === null) {
    // Advance along planned A* waypoints so clicking anywhere naturally guides around obstacles & across the bridge
    while (sim.clickPath.length > 0) {
      const wp = sim.clickPath[0]
      const arriveDist = sim.clickPath.length === 1 ? 0.18 : 0.42
      if (Math.hypot(wp.x - sim.x, wp.z - sim.z) <= arriveDist) {
        sim.clickPath.shift()
      } else {
        break
      }
    }
    const activeTarget = sim.clickPath[0] ?? sim.clickTarget
    if (activeTarget) {
      const tx = activeTarget.x - sim.x
      const tz = activeTarget.z - sim.z
      const dist = Math.hypot(tx, tz)
      if (dist < 0.18) {
        sim.clickTarget = null
        sim.clickPath = []
      } else {
        dx = tx / dist
        dz = tz / dist
      }
    }
  }

  const len = Math.hypot(dx, dz)
  if (len > 0.001) {
    const nx = dx / len
    const nz = dz / len
    // Ease into the stride rather than starting at full pace; bikes cruise faster across the bigger world!
    const topSpeed = PLAYER_WALK_SPEED * (sim.riding ? 1.85 : 1)
    const speed = sim.walkSpeed + (topSpeed - sim.walkSpeed) * (1 - Math.exp(-clampedDt * 8))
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
      sim.clickPath = []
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
