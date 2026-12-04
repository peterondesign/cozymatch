import type { Movement } from '../Hud'

export type CharacterLookId = 'player' | 'mina' | 'ren' | 'kenji' | 'hana' | 'aya' | 'sora'

export type ParkActor = {
  id: string
  look: CharacterLookId
  x: number
  y: number
  z: number
  yaw: number
  walk: number
  sit: number
  wave: number
  phase: number
  visible?: boolean
  opacity?: number
}

export type PortalId = 'grocer' | 'tea' | 'garden'

export type ParkContext = {
  action: 'portal' | 'sit' | 'stand' | null
  portalId?: PortalId
  benchIndex?: number
  label: string
  canWave: boolean
}

export const IDLE_CONTEXT: ParkContext = { action: null, label: '', canWave: false }

export const BENCH_SPOTS = [
  { x: 2.31, z: -6.92, yaw: 0.35, seatX: 2.38, seatZ: -6.58 },
  { x: 10.53, z: 6.53, yaw: -0.45, seatX: 10.28, seatZ: 6.24 },
] as const

export const PORTAL_SPOTS: { id: PortalId; x: number; z: number; radius: number; label: string }[] = [
  { id: 'grocer', x: -11.4, z: -10.8, radius: 2.8, label: '🛒 Enter Grocer' },
  { id: 'tea', x: 13.4, z: -6.8, radius: 2.6, label: '🍵 Enter Matcha Café' },
  { id: 'garden', x: -8.5, z: 3.6, radius: 2.8, label: '🌱 Inspect Garden' },
]

// Bridge centerline & dimensions matching Park_v2.webp (generous ramps for effortless climbing)
export const BRIDGE = {
  cx: 4.14,
  cz: 3.19,
  yaw: -0.34,
  halfSpan: 3.8,
  halfWidth: 1.7,
  archHeight: 0.94,
}

const OBSTACLES: { x: number; z: number; rx: number; rz: number }[] = [
  { x: -13.78, z: -13.76, rx: 3.0, rz: 2.1 }, // Grocer building
  { x: 14.5, z: -8.99, rx: 2.8, rz: 2.2 },    // Matcha kiosk + chalkboard (prevents clipping into cafe)
  { x: -10.86, z: 3.0, rx: 1.8, rz: 1.4 },    // Garden fence
  { x: -3.06, z: -4.15, rx: 0.65, rz: 0.55 }, // Central island boulder
  { x: -8.21, z: 9.0, rx: 0.6, rz: 0.5 },     // Bottom-left boulder
  { x: 5.1, z: 13.19, rx: 0.65, rz: 0.55 },   // Bottom-right boulder
  { x: 9.27, z: 5.38, rx: 0.6, rz: 0.5 },     // Riverbank boulder
]

// Sealed river polygon capsules — zero gaps so players can ONLY cross via the wooden bridge
const WATER_ZONES: { x: number; z: number; rx: number; rz: number }[] = [
  { x: 16.5, z: -0.2, rx: 4.5, rz: 2.3 },
  { x: 12.2, z: 0.6, rx: 4.2, rz: 2.4 },
  { x: 8.4, z: 1.5, rx: 4.0, rz: 2.4 },
  { x: 5.0, z: 3.1, rx: 3.2, rz: 2.5 },
  { x: 2.4, z: 6.2, rx: 3.4, rz: 2.4 },
  { x: -0.6, z: 8.2, rx: 3.5, rz: 2.1 },
  { x: 4.5, z: 8.6, rx: 4.2, rz: 2.1 },
  { x: 9.5, z: 10.6, rx: 4.4, rz: 2.2 },
  { x: 14.5, z: 12.6, rx: 4.2, rz: 2.3 },
]

export function bridgeLocal(x: number, z: number): { along: number; across: number } {
  const dx = x - BRIDGE.cx
  const dz = z - BRIDGE.cz
  const c = Math.cos(-BRIDGE.yaw)
  const s = Math.sin(-BRIDGE.yaw)
  return { along: dx * c - dz * s, across: dx * s + dz * c }
}

export function isOnBridge(x: number, z: number): boolean {
  const { along, across } = bridgeLocal(x, z)
  return Math.abs(along) <= BRIDGE.halfSpan && Math.abs(across) <= BRIDGE.halfWidth
}

export function groundElevation(x: number, z: number): number {
  const { along, across } = bridgeLocal(x, z)
  if (Math.abs(along) <= BRIDGE.halfSpan && Math.abs(across) <= BRIDGE.halfWidth) {
    const u = along / BRIDGE.halfSpan
    return Math.max(0, BRIDGE.archHeight * (1 - u * u))
  }
  return 0
}

export function surfaceAt(x: number, z: number): 'bridge' | 'road' | 'grass' {
  if (isOnBridge(x, z)) return 'bridge'
  // Central plaza ring around (-3.0, -4.1) and main connecting dirt paths
  const distPlaza = Math.hypot(x + 3.0, z + 4.1)
  if (distPlaza > 3.6 && distPlaza < 6.4) return 'road'
  if (Math.abs(z + 10.2) < 1.3 && x > -12 && x < 12) return 'road'
  if (Math.abs(z + 6.8) < 1.3 && x > 4 && x < 14) return 'road'
  return 'grass'
}

export function isWalkable(x: number, z: number): boolean {
  // Keep characters comfortably inside the visible park frame (never off-screen)
  if (x < -16.2 || x > 16.2 || z < -15.2 || z > 12.2) return false
  if (isOnBridge(x, z)) return true
  for (const obs of OBSTACLES) {
    const nx = (x - obs.x) / obs.rx
    const nz = (z - obs.z) / obs.rz
    if (nx * nx + nz * nz < 1) return false
  }
  for (const wz of WATER_ZONES) {
    const nx = (x - wz.x) / wz.rx
    const nz = (z - wz.z) / wz.rz
    if (nx * nx + nz * nz < 1) return false
  }
  return true
}

type NpcWaypoint = { x: number; z: number; goal?: 'sit0' | 'enterGrocer' }

// Natural park destinations: stays on the plaza & paths, never crosses the river or enters the café
const PARK_DESTINATIONS: NpcWaypoint[] = [
  { x: -10.8, z: -10.4, goal: 'enterGrocer' },
  { x: 2.31, z: -6.78, goal: 'sit0' },
  { x: -5.2, z: -9.8 },
  { x: -6.4, z: -4.2 },
  { x: -8.2, z: -5.8 },
  { x: -1.5, z: -12.6 },
  { x: 3.5, z: -11.2 },
  { x: 0.5, z: -9.8 },
  { x: 4.5, z: -10.4 },
  { x: 8.8, z: -8.2 },
  { x: 10.6, z: -6.4 }, // Stroll around the café plaza without entering it
  { x: 6.4, z: -7.8 },
  { x: -4.8, z: 1.8 },
]

function makeRandomRoute(seed: number): NpcWaypoint[] {
  const pool = [...PARK_DESTINATIONS]
  // Deterministic-ish shuffle mixed with Math.random() so each visit feels alive
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(((Math.random() + seed * 0.13) % 1) * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, 6)
}

const NPC_SEEDS: { id: string; look: CharacterLookId; speed: number; startInside: boolean }[] = [
  { id: 'mina', look: 'mina', speed: 1.15, startInside: false },
  { id: 'ren', look: 'ren', speed: 1.05, startInside: false },
  { id: 'kenji', look: 'kenji', speed: 1.1, startInside: false },
  { id: 'hana', look: 'hana', speed: 1.2, startInside: true },
  { id: 'aya', look: 'aya', speed: 1.12, startInside: true },
  { id: 'sora', look: 'sora', speed: 1.08, startInside: true },
]

const PLAYER_SPEED = 3.4

export class ParkV2Sim {
  public player: ParkActor
  public npcs: { actor: ParkActor; routeIndex: number; speed: number; waypoints: NpcWaypoint[]; waitTimer: number; goalState: 'walk' | 'sit' | 'inside' }[]
  public clickTarget: { x: number; z: number; benchIndex?: number } | null = null
  public seatedBench: number | null = null
  public benchOccupants: (string | null)[] = BENCH_SPOTS.map(() => null)
  private waveTimer = 0

  constructor() {
    this.player = {
      id: 'player',
      look: 'player',
      x: -5.0,
      y: 0,
      z: 3.39,
      yaw: 0.4,
      walk: 0,
      sit: 0,
      wave: 0,
      phase: 0,
      visible: true,
    }
    // Randomize which 2–3 NPCs appear on screen initially
    const shuffled = [...NPC_SEEDS].sort(() => Math.random() - 0.5)
    const initialVisible = Math.random() < 0.5 ? 2 : 3
    this.npcs = shuffled.map((r, idx) => {
      const waypoints = makeRandomRoute(idx + 1)
      const startInside = idx >= initialVisible
      return {
        actor: {
          id: r.id,
          look: r.look,
          x: waypoints[0].x,
          y: 0,
          z: waypoints[0].z,
          yaw: 0,
          walk: 0,
          sit: 0,
          wave: 0,
          phase: Math.random() * 6,
          visible: !startInside,
          opacity: startInside ? 0 : 1,
        },
        routeIndex: 1 % waypoints.length,
        speed: r.speed,
        waypoints,
        waitTimer: startInside ? 5 + idx * 2.5 : 0,
        goalState: startInside ? 'inside' : 'walk',
      }
    })
  }

  public wave() {
    this.waveTimer = 1.6
    // Only the single nearest visible NPC waves back at a time
    let nearest: (typeof this.npcs)[number] | null = null
    let bestDist = 6.5
    for (const npc of this.npcs) {
      if (npc.actor.visible === false) continue
      const d = Math.hypot(npc.actor.x - this.player.x, npc.actor.z - this.player.z)
      if (d < bestDist) {
        bestDist = d
        nearest = npc
      }
    }
    if (nearest) {
      nearest.actor.wave = 1
      nearest.waitTimer = Math.max(nearest.waitTimer, 1.5)
    }
  }

  public setClickTarget(x: number, z: number) {
    // Check if clicking near a bench
    for (let i = 0; i < BENCH_SPOTS.length; i++) {
      const b = BENCH_SPOTS[i]
      if (Math.hypot(x - b.x, z - b.z) < 1.6) {
        this.clickTarget = { x: b.seatX, z: b.seatZ, benchIndex: i }
        this.seatedBench = null
        return
      }
    }
    if (isWalkable(x, z)) {
      this.clickTarget = { x, z }
      this.seatedBench = null
    }
  }

  public sitOrStand(benchIndex?: number) {
    if (this.seatedBench !== null) {
      if (this.benchOccupants[this.seatedBench] === 'player') this.benchOccupants[this.seatedBench] = null
      this.seatedBench = null
      return
    }
    if (benchIndex !== undefined && BENCH_SPOTS[benchIndex]) {
      // Never allow two characters to sit on top of each other on the same bench
      if (this.benchOccupants[benchIndex] !== null) return
      const b = BENCH_SPOTS[benchIndex]
      this.player.x = b.seatX
      this.player.z = b.seatZ
      this.player.yaw = b.yaw
      this.seatedBench = benchIndex
      this.benchOccupants[benchIndex] = 'player'
      this.clickTarget = null
    }
  }

  public step(dt: number, movement: Movement, playerSpeed = PLAYER_SPEED, npcSpeedScale = 1): ParkContext {
    const clampedDt = Math.min(0.05, dt)
    let dx = (movement.right ? 1 : 0) - (movement.left ? 1 : 0)
    let dz = (movement.down ? 1 : 0) - (movement.up ? 1 : 0)

    if (dx !== 0 || dz !== 0) {
      this.clickTarget = null
      if (this.seatedBench !== null) {
        if (this.benchOccupants[this.seatedBench] === 'player') this.benchOccupants[this.seatedBench] = null
        this.seatedBench = null
      }
      const len = Math.hypot(dx, dz)
      dx /= len
      dz /= len
    } else if (this.clickTarget) {
      const tx = this.clickTarget.x - this.player.x
      const tz = this.clickTarget.z - this.player.z
      const dist = Math.hypot(tx, tz)
      if (dist < 0.25) {
        if (this.clickTarget.benchIndex !== undefined) {
          this.sitOrStand(this.clickTarget.benchIndex)
        }
        this.clickTarget = null
      } else {
        dx = tx / dist
        dz = tz / dist
      }
    }

    const moving = dx !== 0 || dz !== 0
    if (moving) {
      const stepDist = playerSpeed * clampedDt
      const nx = this.player.x + dx * stepDist
      const nz = this.player.z + dz * stepDist
      let moved = false
      if (isWalkable(nx, nz)) {
        this.player.x = nx
        this.player.z = nz
        moved = true
      } else {
        // Gentle tangent slide-guidance around boulders, banks, and onto the bridge
        const baseAngle = Math.atan2(dz, dx)
        for (const deg of [25, -25, 50, -50, 75, -75, 90, -90]) {
          const a = baseAngle + (deg * Math.PI) / 180
          const tx = this.player.x + Math.cos(a) * stepDist * 0.85
          const tz = this.player.z + Math.sin(a) * stepDist * 0.85
          if (isWalkable(tx, tz)) {
            this.player.x = tx
            this.player.z = tz
            dx = Math.cos(a)
            dz = Math.sin(a)
            moved = true
            break
          }
        }
      }
      if (!moved) this.clickTarget = null
      this.player.yaw = Math.atan2(dx, dz)
      this.player.phase += clampedDt * (playerSpeed * 2.05)
    }

    this.player.y = groundElevation(this.player.x, this.player.z)
    this.player.walk += ((moving ? 1 : 0) - this.player.walk) * Math.min(1, clampedDt * 12)
    this.player.sit += ((this.seatedBench !== null ? 1 : 0) - this.player.sit) * Math.min(1, clampedDt * 10)
    if (this.waveTimer > 0) {
      this.waveTimer = Math.max(0, this.waveTimer - clampedDt)
      this.player.wave = Math.min(1, this.player.wave + clampedDt * 8)
    } else {
      this.player.wave = Math.max(0, this.player.wave - clampedDt * 6)
    }

    // Update goal-driven NPCs (strolling, sitting on benches, smoothly fading in/out of stores)
    let canWave = false
    for (const npc of this.npcs) {
      const targetOp = npc.goalState === 'inside' ? 0 : 1
      const curOp = npc.actor.opacity ?? (npc.actor.visible === false ? 0 : 1)
      npc.actor.opacity = curOp + (targetOp - curOp) * Math.min(1, clampedDt * 3.5)
      npc.actor.visible = npc.actor.opacity > 0.02

      const distToPlayer = Math.hypot(npc.actor.x - this.player.x, npc.actor.z - this.player.z)
      if (npc.actor.visible && distToPlayer < 5.5) canWave = true

      if (npc.waitTimer > 0) {
        npc.waitTimer = Math.max(0, npc.waitTimer - clampedDt)
        npc.actor.walk = Math.max(0, npc.actor.walk - clampedDt * 8)
        npc.actor.sit += ((npc.goalState === 'sit' ? 1 : 0) - npc.actor.sit) * Math.min(1, clampedDt * 8)
        if (npc.goalState === 'walk') {
          npc.actor.yaw = Math.atan2(this.player.x - npc.actor.x, this.player.z - npc.actor.z)
        }
        if (npc.waitTimer === 0) {
          npc.actor.wave = 0
          // Keep 1–3 NPCs visible on screen at a time
          const visibleCount = this.npcs.filter((n) => n.actor.visible !== false).length
          if (npc.goalState === 'inside' && visibleCount >= 3) {
            npc.waitTimer = 3.0
            continue
          }
          npc.actor.visible = true
          if (npc.goalState === 'sit') {
            for (let bi = 0; bi < this.benchOccupants.length; bi++) {
              if (this.benchOccupants[bi] === npc.actor.id) this.benchOccupants[bi] = null
            }
          }
          npc.goalState = 'walk'
        }
        continue
      }

      npc.actor.sit = Math.max(0, npc.actor.sit - clampedDt * 5)
      npc.actor.wave = Math.max(0, npc.actor.wave - clampedDt * 3)
      const wp = npc.waypoints[npc.routeIndex]
      const ndx = wp.x - npc.actor.x
      const ndz = wp.z - npc.actor.z
      const ndist = Math.hypot(ndx, ndz)
      if (ndist < 0.45) {
        const visibleCount = this.npcs.filter((n) => n.actor.visible !== false).length
        if (wp.goal === 'sit0') {
          if (this.benchOccupants[0] === null) {
            const bench = BENCH_SPOTS[0]
            npc.actor.x = bench.seatX
            npc.actor.z = bench.seatZ
            npc.actor.yaw = bench.yaw
            npc.goalState = 'sit'
            this.benchOccupants[0] = npc.actor.id
            npc.waitTimer = 7.5
          }
        } else if (wp.goal === 'enterGrocer' && visibleCount > 1) {
          npc.actor.visible = false
          npc.goalState = 'inside'
          npc.waitTimer = 6.0
        }
        npc.routeIndex = (npc.routeIndex + 1) % npc.waypoints.length
      } else {
        const speed = npc.speed * npcSpeedScale
        const step = speed * clampedDt
        const dirX = ndx / ndist
        const dirZ = ndz / ndist
        const tx = npc.actor.x + dirX * step
        const tz = npc.actor.z + dirZ * step
        if (isWalkable(tx, tz)) {
          npc.actor.x = tx
          npc.actor.z = tz
          npc.actor.yaw = Math.atan2(dirX, dirZ)
        } else {
          // Steer smoothly around boulders, benches, and water instead of clipping through them
          const baseA = Math.atan2(dirZ, dirX)
          let steered = false
          for (const deg of [35, -35, 65, -65, 95, -95]) {
            const a = baseA + (deg * Math.PI) / 180
            const sx = npc.actor.x + Math.cos(a) * step
            const sz = npc.actor.z + Math.sin(a) * step
            if (isWalkable(sx, sz)) {
              npc.actor.x = sx
              npc.actor.z = sz
              npc.actor.yaw = Math.atan2(Math.cos(a), Math.sin(a))
              steered = true
              break
            }
          }
          if (!steered) npc.routeIndex = (npc.routeIndex + 1) % npc.waypoints.length
        }
        npc.actor.y = groundElevation(npc.actor.x, npc.actor.z)
        npc.actor.walk = Math.min(1, npc.actor.walk + clampedDt * 8)
        npc.actor.phase += clampedDt * (speed * 4.4)
      }
    }

    return this.getContext(canWave)
  }

  public getContext(canWave = false): ParkContext {
    if (this.seatedBench !== null) {
      return { action: 'stand', label: 'Stand Up', canWave }
    }
    for (const p of PORTAL_SPOTS) {
      if (Math.hypot(this.player.x - p.x, this.player.z - p.z) <= p.radius) {
        return { action: 'portal', portalId: p.id, label: p.label, canWave }
      }
    }
    for (let i = 0; i < BENCH_SPOTS.length; i++) {
      if (this.benchOccupants[i] !== null) continue
      const b = BENCH_SPOTS[i]
      if (Math.hypot(this.player.x - b.x, this.player.z - b.z) <= 2.2) {
        return { action: 'sit', benchIndex: i, label: '🪑 Sit on Bench', canWave }
      }
    }
    return { action: null, label: '', canWave }
  }
}
