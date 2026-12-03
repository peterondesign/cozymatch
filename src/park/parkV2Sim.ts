import type { Movement } from '../Hud'

export type CharacterLookId = 'player' | 'mina' | 'ren' | 'kenji' | 'hana'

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
  { x: 2.31, z: -6.92, yaw: 0.35, seatX: 2.31, seatZ: -6.82 },
  { x: 10.53, z: 6.53, yaw: -0.45, seatX: 10.45, seatZ: 6.45 },
] as const

export const PORTAL_SPOTS: { id: PortalId; x: number; z: number; radius: number; label: string }[] = [
  { id: 'grocer', x: -11.4, z: -10.8, radius: 2.8, label: '🛒 Enter Grocer' },
  { id: 'tea', x: 13.4, z: -6.8, radius: 2.6, label: '🍵 Enter Matcha Café' },
  { id: 'garden', x: -10.86, z: 3.0, radius: 2.9, label: '🌱 Inspect Garden' },
]

// Bridge centerline & dimensions matching Park_v2.webp
export const BRIDGE = {
  cx: 4.14,
  cz: 3.19,
  yaw: -0.34,
  halfSpan: 2.8,
  halfWidth: 1.15,
  archHeight: 0.94,
}

const OBSTACLES: { x: number; z: number; rx: number; rz: number }[] = [
  { x: -13.78, z: -13.76, rx: 3.8, rz: 2.5 }, // Grocer building
  { x: 14.5, z: -8.99, rx: 2.2, rz: 1.8 },    // Matcha kiosk
  { x: -10.86, z: 3.0, rx: 2.1, rz: 1.6 },    // Garden fence
  { x: -3.06, z: -4.15, rx: 1.0, rz: 0.8 },   // Central island boulder
  { x: -8.21, z: 9.0, rx: 0.9, rz: 0.7 },     // Bottom-left boulder
  { x: 5.1, z: 13.19, rx: 1.0, rz: 0.8 },     // Bottom-right boulder
  { x: 9.27, z: 5.38, rx: 0.9, rz: 0.7 },     // Riverbank boulder
]

// Approximate river polygon capsules for fast deterministic walkability checks
const WATER_ZONES: { x: number; z: number; rx: number; rz: number }[] = [
  { x: 14.5, z: 0.2, rx: 4.2, rz: 1.6 },
  { x: 9.2, z: 1.2, rx: 3.8, rz: 1.7 },
  { x: 4.8, z: 3.2, rx: 2.4, rz: 2.1 },
  { x: 2.4, z: 6.2, rx: 2.9, rz: 2.1 },
  { x: -0.6, z: 8.2, rx: 3.0, rz: 1.7 },
  { x: 4.5, z: 8.6, rx: 3.8, rz: 1.7 },
  { x: 9.5, z: 10.6, rx: 4.0, rz: 1.8 },
  { x: 14.2, z: 12.6, rx: 3.6, rz: 1.9 },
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

export function isWalkable(x: number, z: number): boolean {
  if (x < -19 || x > 19 || z < -18 || z > 14.5) return false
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

const NPC_ROUTES: { id: string; look: CharacterLookId; speed: number; waypoints: [number, number][] }[] = [
  {
    id: 'mina',
    look: 'mina',
    speed: 1.65,
    waypoints: [[-8.6, -5.8], [-5.2, -9.8], [-1.0, -9.2], [-3.8, -0.5], [-8.8, -1.8]],
  },
  {
    id: 'ren',
    look: 'ren',
    speed: 1.45,
    waypoints: [[-1.5, -13.2], [3.5, -11.5], [0.5, -9.8], [-5.2, -11.2]],
  },
  {
    id: 'kenji',
    look: 'kenji',
    speed: 1.55,
    waypoints: [[4.5, -10.8], [9.2, -8.5], [5.8, -5.2], [2.4, -8.2]],
  },
  {
    id: 'hana',
    look: 'hana',
    speed: 1.7,
    waypoints: [[9.6, -6.5], [12.8, -6.8], [8.8, -4.5], [5.2, -4.2], [6.4, -7.8]],
  },
]

const PLAYER_SPEED = 4.6

export class ParkV2Sim {
  public player: ParkActor
  public npcs: { actor: ParkActor; routeIndex: number; speed: number; waypoints: [number, number][]; waitTimer: number }[]
  public clickTarget: { x: number; z: number; benchIndex?: number } | null = null
  public seatedBench: number | null = null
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
    }
    this.npcs = NPC_ROUTES.map((r) => ({
      actor: {
        id: r.id,
        look: r.look,
        x: r.waypoints[0][0],
        y: 0,
        z: r.waypoints[0][1],
        yaw: 0,
        walk: 0,
        sit: 0,
        wave: 0,
        phase: Math.random() * 6,
      },
      routeIndex: 1 % r.waypoints.length,
      speed: r.speed,
      waypoints: r.waypoints,
      waitTimer: 0,
    }))
  }

  public wave() {
    this.waveTimer = 1.6
    for (const npc of this.npcs) {
      if (Math.hypot(npc.actor.x - this.player.x, npc.actor.z - this.player.z) < 6.5) {
        npc.actor.wave = 1
        npc.waitTimer = Math.max(npc.waitTimer, 1.4)
      }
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
      this.seatedBench = null
      return
    }
    if (benchIndex !== undefined && BENCH_SPOTS[benchIndex]) {
      const b = BENCH_SPOTS[benchIndex]
      this.player.x = b.seatX
      this.player.z = b.seatZ
      this.player.yaw = b.yaw
      this.seatedBench = benchIndex
      this.clickTarget = null
    }
  }

  public step(dt: number, movement: Movement): ParkContext {
    const clampedDt = Math.min(0.05, dt)
    let dx = (movement.right ? 1 : 0) - (movement.left ? 1 : 0)
    let dz = (movement.down ? 1 : 0) - (movement.up ? 1 : 0)

    if (dx !== 0 || dz !== 0) {
      this.clickTarget = null
      this.seatedBench = null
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
      const nx = this.player.x + dx * PLAYER_SPEED * clampedDt
      const nz = this.player.z + dz * PLAYER_SPEED * clampedDt
      if (isWalkable(nx, nz)) {
        this.player.x = nx
        this.player.z = nz
      } else if (isWalkable(nx, this.player.z)) {
        this.player.x = nx
      } else if (isWalkable(this.player.x, nz)) {
        this.player.z = nz
      } else {
        this.clickTarget = null
      }
      this.player.yaw = Math.atan2(dx, dz)
      this.player.phase += clampedDt * 9.5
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

    // Update strolling NPCs
    let canWave = false
    for (const npc of this.npcs) {
      const distToPlayer = Math.hypot(npc.actor.x - this.player.x, npc.actor.z - this.player.z)
      if (distToPlayer < 5.5) canWave = true

      if (npc.waitTimer > 0) {
        npc.waitTimer = Math.max(0, npc.waitTimer - clampedDt)
        npc.actor.walk = Math.max(0, npc.actor.walk - clampedDt * 8)
        npc.actor.yaw = Math.atan2(this.player.x - npc.actor.x, this.player.z - npc.actor.z)
        if (npc.waitTimer === 0) npc.actor.wave = 0
        continue
      }

      npc.actor.wave = Math.max(0, npc.actor.wave - clampedDt * 5)
      const [wx, wz] = npc.waypoints[npc.routeIndex]
      const ndx = wx - npc.actor.x
      const ndz = wz - npc.actor.z
      const ndist = Math.hypot(ndx, ndz)
      if (ndist < 0.35) {
        npc.routeIndex = (npc.routeIndex + 1) % npc.waypoints.length
      } else {
        const vx = (ndx / ndist) * npc.speed * clampedDt
        const vz = (ndz / ndist) * npc.speed * clampedDt
        npc.actor.x += vx
        npc.actor.z += vz
        npc.actor.y = groundElevation(npc.actor.x, npc.actor.z)
        npc.actor.yaw = Math.atan2(ndx, ndz)
        npc.actor.walk = Math.min(1, npc.actor.walk + clampedDt * 8)
        npc.actor.phase += clampedDt * 7.2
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
      const b = BENCH_SPOTS[i]
      if (Math.hypot(this.player.x - b.x, this.player.z - b.z) <= 2.2) {
        return { action: 'sit', benchIndex: i, label: '🪑 Sit on Bench', canWave }
      }
    }
    return { action: null, label: '', canWave }
  }
}
