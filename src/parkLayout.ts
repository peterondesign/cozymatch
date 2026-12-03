import { PerspectiveCamera, Vector3 } from 'three'

/** Park.webp is the source of truth: everything is authored in its pixel space and projected onto the ground. */
export const REF_W = 1365
export const REF_H = 768
export const CAMERA_FOV = 26
export const CAMERA_POSITION: [number, number, number] = [0, 24, 20]
export const CAMERA_TARGET: [number, number, number] = [0, 0, 0]
// Lower play camera; CAMERA_* stays the reference projection used to author the layout
export const VIEW_FOV = 30
export const VIEW_POSITION: [number, number, number] = [1.2, 15, 24]
export const VIEW_TARGET: [number, number, number] = [1.2, 0.5, -1.5]

const referenceCamera = new PerspectiveCamera(CAMERA_FOV, REF_W / REF_H, 1, 200)
referenceCamera.position.set(...CAMERA_POSITION)
referenceCamera.lookAt(...CAMERA_TARGET)
referenceCamera.updateMatrixWorld()
referenceCamera.updateProjectionMatrix()

export type Vec2 = { x: number; z: number }
export type Px = [number, number]

const ray = new Vector3()
const origin = new Vector3()

export function pixelToWorld(u: number, v: number): Vec2 {
  origin.copy(referenceCamera.position)
  ray.set((u / REF_W) * 2 - 1, -((v / REF_H) * 2 - 1), 0.5).unproject(referenceCamera).sub(origin).normalize()
  const t = -origin.y / ray.y
  return { x: origin.x + ray.x * t, z: origin.z + ray.z * t }
}

export function worldToPixel(x: number, z: number): Px {
  const p = new Vector3(x, 0, z).project(referenceCamera)
  return [(p.x + 1) / 2 * REF_W, (1 - p.y) / 2 * REF_H]
}

/** World units covered by one reference pixel at row `v`. */
export function unitsPerPixel(u: number, v: number): number {
  const a = pixelToWorld(u, v)
  const b = pixelToWorld(u + 1, v)
  return Math.hypot(a.x - b.x, a.z - b.z)
}

export const toWorld = ([u, v]: Px) => pixelToWorld(u, v)

export const PATH_HALF_WIDTH = 0.66

export const pathCenterlines: Px[][] = [
  [[255, 185], [330, 205], [380, 235], [360, 290], [290, 325], [235, 350], [255, 390], [350, 425], [480, 450], [620, 485], [760, 510], [860, 520]],
  [[330, 205], [420, 175], [500, 165], [540, 200], [520, 260], [515, 330], [545, 400], [610, 450], [700, 490], [780, 515]],
  [[500, 165], [600, 200], [720, 215], [850, 215], [930, 215], [960, 175], [1040, 165], [1130, 175], [1200, 230], [1260, 270], [1250, 320], [1180, 350], [1080, 375], [980, 405], [910, 430], [880, 460], [880, 505]],
  [[930, 215], [1000, 260], [1060, 320], [1080, 345]],
  [[320, 625], [420, 650], [520, 645], [610, 610], [700, 570], [800, 535], [900, 520], [960, 535], [1000, 560], [1060, 575], [1150, 600], [1260, 650], [1330, 690]],
  [[860, 520], [900, 520]],
  [[440, 125], [470, 150], [500, 165]],
  [[235, 175], [255, 185]],
  [[1180, 225], [1150, 235], [1130, 175]],
]

export const waterPolygon: Px[] = [[650, 768], [860, 735], [990, 690], [1005, 640], [1110, 630], [1230, 560], [1365, 495], [1365, 768]]
export const bridgePolygon: Px[] = [[985, 555], [1110, 565], [1300, 625], [1345, 690], [1280, 735], [1180, 690], [1050, 620]]
export const playBounds = { minU: 25, maxU: 1335, minV: 115, maxV: 745 }

export type Obstacle = { u: number; v: number; r: number }
/** Radius `r` is in reference pixels. */
export const obstacles: Obstacle[] = [
  { u: 205, v: 150, r: 62 }, // stall
  { u: 1195, v: 195, r: 78 }, // tea house
  { u: 1010, v: 92, r: 22 }, // cherry tree
  { u: 85, v: 335, r: 28 }, // cherry tree
  { u: 372, v: 112, r: 10 }, { u: 738, v: 200, r: 10 }, { u: 453, v: 420, r: 10 }, { u: 924, v: 600, r: 10 }, { u: 1125, v: 525, r: 10 }, // lamps
  { u: 795, v: 330, r: 62 }, // flower bed
  { u: 870, v: 273, r: 24 }, { u: 898, v: 342, r: 24 }, // free benches (reachable through the seat spot)
  { u: 690, v: 337, r: 24 }, // reader's bench
  { u: 105, v: 640, r: 22 }, { u: 205, v: 372, r: 14 }, { u: 495, v: 267, r: 14 }, { u: 1312, v: 330, r: 18 }, { u: 745, v: 612, r: 14 }, { u: 1018, v: 520, r: 12 }, // bushes
  { u: 1030, v: 505, r: 36 }, // arch posts handled by corridor, keeps the arch itself clear
  { u: 220, v: 575, r: 8 }, // fence corner
]

export const gardenFence: Px[] = [[20, 520], [190, 437], [385, 548], [250, 648], [215, 625], [20, 535]]

function inPolygon(u: number, v: number, polygon: Px[]) {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ui, vi] = polygon[i]
    const [uj, vj] = polygon[j]
    if (vi > v !== vj > v && u < ((uj - ui) * (v - vi)) / (vj - vi) + ui) inside = !inside
  }
  return inside
}

/** A fence segment as a thin wall: pixel-space distance to the polyline. */
function nearPolyline(u: number, v: number, line: Px[], radius: number) {
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i]
    const [bx, by] = line[i + 1]
    const dx = bx - ax
    const dy = by - ay
    const t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1)))
    if (Math.hypot(u - (ax + dx * t), v - (ay + dy * t)) < radius) return true
  }
  return false
}

/** Fence is open at the gate. */
const gardenGate: Obstacle = { u: 325, v: 590, r: 38 }

export function isBlockedPx(u: number, v: number): boolean {
  if (u < playBounds.minU || u > playBounds.maxU || v < playBounds.minV || v > playBounds.maxV) return true
  if (inPolygon(u, v, waterPolygon) && !inPolygon(u, v, bridgePolygon)) return true
  for (const o of obstacles) if (Math.hypot(u - o.u, v - o.v) < o.r) return true
  if (nearPolyline(u, v, gardenFence, 7) && Math.hypot(u - gardenGate.u, v - gardenGate.v) > gardenGate.r) return true
  return false
}

export const GRID = 0.4
const corners = [[0, 0], [REF_W, 0], [0, REF_H], [REF_W, REF_H]].map(([u, v]) => pixelToWorld(u, v))
const minX = Math.floor(Math.min(...corners.map(c => c.x)) / GRID) - 1
const maxX = Math.ceil(Math.max(...corners.map(c => c.x)) / GRID) + 1
const minZ = Math.floor(Math.min(...corners.map(c => c.z)) / GRID) - 1
const maxZ = Math.ceil(Math.max(...corners.map(c => c.z)) / GRID) + 1
const cols = maxX - minX + 1
const rows = maxZ - minZ + 1

const pathWorld = pathCenterlines.map(line => line.map(toWorld))

function distanceToPath(x: number, z: number) {
  let best = Infinity
  for (const line of pathWorld) {
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i]
      const b = line[i + 1]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)))
      best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)))
    }
  }
  return best
}

export function isBlocked(x: number, z: number): boolean {
  const [u, v] = worldToPixel(x, z)
  return isBlockedPx(u, v)
}

const blockedCells = new Uint8Array(cols * rows)
const costCells = new Float32Array(cols * rows)
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    const x = (c + minX) * GRID
    const z = (r + minZ) * GRID
    blockedCells[r * cols + c] = isBlocked(x, z) ? 1 : 0
    costCells[r * cols + c] = distanceToPath(x, z) <= PATH_HALF_WIDTH ? 1 : 2.4
  }
}

const cellOf = (x: number, z: number): [number, number] => [Math.round(x / GRID) - minX, Math.round(z / GRID) - minZ]
const cellBlocked = (c: number, r: number) => c < 0 || r < 0 || c >= cols || r >= rows || blockedCells[r * cols + c] === 1

export function isWalkable(x: number, z: number): boolean {
  const [c, r] = cellOf(x, z)
  return !cellBlocked(c, r)
}

function nearestOpen(c: number, r: number): [number, number] | null {
  if (!cellBlocked(c, r)) return [c, r]
  for (let radius = 1; radius < 12; radius++) {
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) === radius && !cellBlocked(c + dc, r + dr)) return [c + dc, r + dr]
      }
    }
  }
  return null
}

function lineClear(a: Vec2, b: Vec2) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (GRID / 2))
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    if (!isWalkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false
  }
  return true
}

/** A* over the walkable grid; paths are cheaper than grass so walkers prefer the sandy trails. */
export function findPath(from: Vec2, to: Vec2): Vec2[] | null {
  const start = nearestOpen(...cellOf(from.x, from.z))
  const goal = nearestOpen(...cellOf(to.x, to.z))
  if (!start || !goal) return null
  const index = (c: number, r: number) => r * cols + c
  const g = new Float32Array(cols * rows).fill(Infinity)
  const parent = new Int32Array(cols * rows).fill(-1)
  const closed = new Uint8Array(cols * rows)
  const open: { i: number; f: number }[] = [{ i: index(...start), f: 0 }]
  g[index(...start)] = 0
  const goalIndex = index(...goal)
  while (open.length) {
    let best = 0
    for (let k = 1; k < open.length; k++) if (open[k].f < open[best].f) best = k
    const { i } = open.splice(best, 1)[0]
    if (closed[i]) continue
    closed[i] = 1
    if (i === goalIndex) break
    const c = i % cols
    const r = Math.floor(i / cols)
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dc && !dr) continue
        const nc = c + dc
        const nr = r + dr
        if (cellBlocked(nc, nr)) continue
        if (dc && dr && (cellBlocked(c + dc, r) || cellBlocked(c, r + dr))) continue
        const ni = index(nc, nr)
        const cost = g[i] + (dc && dr ? 1.414 : 1) * costCells[ni]
        if (cost < g[ni]) {
          g[ni] = cost
          parent[ni] = i
          open.push({ i: ni, f: cost + Math.hypot(goal[0] - nc, goal[1] - nr) })
        }
      }
    }
  }
  if (parent[goalIndex] === -1 && goalIndex !== index(...start)) return null
  const cells: Vec2[] = []
  for (let i = goalIndex; i !== -1; i = parent[i]) cells.push({ x: ((i % cols) + minX) * GRID, z: (Math.floor(i / cols) + minZ) * GRID })
  cells.reverse()
  cells[0] = { ...from }
  cells[cells.length - 1] = isWalkable(to.x, to.z) ? { ...to } : cells[cells.length - 1]
  const smooth: Vec2[] = [cells[0]]
  let anchor = 0
  for (let i = 2; i < cells.length; i++) {
    if (!lineClear(cells[anchor], cells[i])) {
      smooth.push(cells[i - 1])
      anchor = i - 1
    }
  }
  smooth.push(cells[cells.length - 1])
  return smooth.slice(1)
}

export type Bench = { id: string; u: number; v: number; occupiedBy?: string }
export const flowerBed: Px = [795, 315]
export const benches: Bench[] = [
  { id: 'north', u: 868, v: 270 },
  { id: 'east', u: 902, v: 340 },
  { id: 'reader', u: 692, v: 337, occupiedBy: 'reader' },
]

export type Seat = { id: string; x: number; z: number; yaw: number; front: Vec2 }

/** Benches face the flower bed, so seat yaw points from the bench towards it. */
export function seatFor(bench: Bench): Seat {
  const pos = pixelToWorld(bench.u, bench.v)
  const centre = toWorld(flowerBed)
  const yaw = Math.atan2(centre.x - pos.x, centre.z - pos.z)
  return { id: bench.id, x: pos.x, z: pos.z, yaw, front: { x: pos.x + Math.sin(yaw) * 1.1, z: pos.z + Math.cos(yaw) * 1.1 } }
}

export type Portal = { id: 'grocer' | 'tea' | 'garden'; label: string; u: number; v: number; radius: number }
export const portals: Portal[] = [
  { id: 'grocer', label: 'Grocer', u: 215, v: 178, radius: 1.9 },
  { id: 'tea', label: 'Tea house', u: 1190, v: 232, radius: 2.1 },
  { id: 'garden', label: 'Garden', u: 300, v: 535, radius: 2.4 },
]

export const playerStart = (): Vec2 => pixelToWorld(543, 548)

export type NpcKind = 'kids-a' | 'kids-b' | 'hiker' | 'gardener' | 'reader'
export type NpcDef = {
  id: NpcKind
  route?: Px[]
  speed: number
  start: Px
  seat?: string
  work?: boolean
}

export const npcDefs: NpcDef[] = [
  { id: 'kids-a', start: [625, 192], speed: 1.5, route: [[625, 192], [820, 215], [930, 215], [820, 215], [600, 195], [520, 185]] },
  { id: 'kids-b', start: [702, 195], speed: 1.5, route: [[702, 197], [850, 217], [940, 217], [850, 217], [620, 198], [530, 188]] },
  { id: 'hiker', start: [1070, 322], speed: 1.35, route: [[1070, 322], [1180, 350], [1250, 318], [1200, 245], [1130, 178], [1040, 168], [970, 190], [1030, 280]] },
  { id: 'gardener', start: [292, 500], speed: 0, work: true },
  { id: 'reader', start: [692, 337], speed: 0, seat: 'reader' },
]
