import { MathUtils } from 'three'
import type { Movement } from './Hud'
import { newActor, type Actor } from './ParkCharacter'
import { benches, findPath, isWalkable, npcDefs, playerStart, portals, seatFor, toWorld, type Portal, type Seat, type Vec2 } from './parkLayout'

export const WALK_SPEED = 2.3
export const WAVE_RANGE = 3
const WAVE_TIME = 1.7
const SIT_TIME = 0.95
const SEAT_REACH = 2.6

export type Context = { action: 'sit' | 'stand' | 'enter' | null; label: string; portal: Portal['id'] | null; canWave: boolean }
export const idleContext: Context = { action: null, label: '', portal: null, canWave: false }

type Npc = {
  actor: Actor
  group?: string
  speed: number
  route: Vec2[]
  index: number
  waveT: number
  waveDelay: number
  waveCd: number
  pause: number
  fixed: boolean
  face?: Vec2
}

type Mode = 'free' | 'toSeat' | 'sitting-down' | 'sitting' | 'standing'

export const angleDelta = (from: number, to: number) => MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI
const turn = (actor: Actor, target: number, dt: number, rate = 10) => {
  const d = angleDelta(actor.yaw, target)
  actor.yaw += Math.sign(d) * Math.min(Math.abs(d), rate * dt)
}
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z)
const yawTo = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, to.z - from.z)

export class ParkSim {
  player = newActor('player', 'player', 0, 0, 0)
  npcs: Npc[] = []
  seats: Seat[] = benches.map(seatFor)
  mode: Mode = 'free'
  path: Vec2[] = []
  /** Where a click-to-move run ends, for the pulsing marker. */
  destination: Vec2 | null = null
  arrival: { portal?: Portal['id']; seat?: Seat } | null = null
  seat: Seat | null = null
  private modeT = 0
  private from: Vec2 = { x: 0, z: 0 }
  private playerWaveT = 0
  onPortal: (id: Portal['id']) => void = () => {}

  constructor() {
    const start = playerStart()
    Object.assign(this.player, { x: start.x, z: start.z })
    const looks: Record<string, string> = { 'kids-a': 'kids-a-boy', 'kids-b': 'kids-a-girl', hiker: 'hiker', gardener: 'gardener', reader: 'reader' }
    for (const def of npcDefs) {
      const p = toWorld(def.start)
      const actor = newActor(def.id, looks[def.id], p.x, p.z, def.id === 'gardener' ? -1.9 : 0)
      const route: Vec2[] = []
      if (def.route) {
        const nodes = def.route.map(toWorld)
        for (let i = 0; i < nodes.length; i++) route.push(...(findPath(nodes[i], nodes[(i + 1) % nodes.length]) ?? [nodes[(i + 1) % nodes.length]]))
      }
      if (def.seat) {
        const seat = this.seats.find(s => s.id === def.seat)!
        Object.assign(actor, { x: seat.x, z: seat.z, yaw: seat.yaw, sit: 1 })
      }
      if (def.work) actor.work = 1
      this.npcs.push({ actor, group: def.id.startsWith('kids') ? 'kids' : undefined, speed: def.speed, route, index: 0, waveT: 0, waveDelay: 0, waveCd: 2 + Math.random() * 4, pause: 0, fixed: !def.route })
    }
  }

  get actors(): Actor[] { return [this.player, ...this.npcs.map(n => n.actor)] }

  walkTo(target: Vec2, arrival: ParkSim['arrival'] = null) {
    if (this.mode === 'sitting') { this.stand(); return }
    if (this.mode !== 'free' && this.mode !== 'toSeat') return
    const route = findPath(this.player, target)
    if (!route) return
    this.path = route
    this.destination = route.length ? route[route.length - 1] : null
    this.arrival = arrival
    this.mode = arrival?.seat ? 'toSeat' : 'free'
  }

  /** Click on the world: a portal ring, a free bench, or plain ground. */
  clickGround(x: number, z: number) {
    const target = { x, z }
    for (const portal of portals) {
      const c = toWorld([portal.u, portal.v])
      if (dist(c, target) < portal.radius) { this.walkTo(c, { portal: portal.id }); return }
    }
    for (const seat of this.seats) {
      if (!this.isOccupied(seat) && dist(seat, target) < 1.3) { this.walkTo(seat.front, { seat }); return }
    }
    this.walkTo(target)
  }

  isOccupied(seat: Seat) { return benches.find(b => b.id === seat.id)?.occupiedBy !== undefined || (this.seat === seat && this.mode !== 'free') }

  nearestSeat(): Seat | null {
    let best: Seat | null = null
    let bestD = SEAT_REACH
    for (const seat of this.seats) {
      const d = dist(seat, this.player)
      if (!this.isOccupied(seat) && d < bestD) { best = seat; bestD = d }
    }
    return best
  }

  nearPortal(): Portal | null {
    return portals.find(p => dist(toWorld([p.u, p.v]), this.player) < p.radius) ?? null
  }

  interact() {
    if (this.mode === 'sitting') { this.stand(); return }
    if (this.mode !== 'free') return
    const seat = this.nearestSeat()
    if (seat) { this.walkTo(seat.front, { seat }); return }
    const portal = this.nearPortal()
    if (portal) this.onPortal(portal.id)
  }

  stand() {
    if (this.mode !== 'sitting') return
    this.mode = 'standing'
    this.modeT = 0
    this.from = { x: this.player.x, z: this.player.z }
  }

  wave() {
    this.playerWaveT = WAVE_TIME
    const near = this.nearestNpc()
    if (near) {
      if (this.mode === 'free' && this.path.length === 0) this.player.yaw = yawTo(this.player, near.actor)
      if (near.waveT <= 0) { near.waveDelay = 0.35; near.waveCd = 8; near.face = this.player }
    }
  }

  nearestNpc(): Npc | null {
    let best: Npc | null = null
    let bestD = WAVE_RANGE
    for (const npc of this.npcs) {
      const d = dist(npc.actor, this.player)
      if (d < bestD) { best = npc; bestD = d }
    }
    return best
  }

  context(): Context {
    if (this.mode === 'sitting') return { action: 'stand', label: 'Get up', portal: null, canWave: this.nearestNpc() !== null }
    const canWave = this.nearestNpc() !== null
    if (this.mode !== 'free') return { ...idleContext, canWave }
    const seat = this.nearestSeat()
    if (seat) return { action: 'sit', label: 'Sit', portal: null, canWave }
    const portal = this.nearPortal()
    if (portal) return { action: 'enter', label: `Enter ${portal.label}`, portal: portal.id, canWave }
    return { ...idleContext, canWave }
  }

  update(dt: number, input: Movement) {
    dt = Math.min(dt, 0.05)
    this.updatePlayer(dt, input)
    this.updateNpcs(dt)
  }

  private updatePlayer(dt: number, input: Movement) {
    const p = this.player
    const dx = Number(input.right) - Number(input.left)
    const dz = Number(input.down) - Number(input.up)
    const manual = dx !== 0 || dz !== 0
    let moving = false
    this.playerWaveT = Math.max(0, this.playerWaveT - dt)
    p.wave = MathUtils.damp(p.wave, this.playerWaveT > 0 ? 1 : 0, 12, dt)

    if (manual && this.mode === 'sitting') this.stand()
    if (manual && (this.mode === 'free' || this.mode === 'toSeat')) { this.path = []; this.destination = null; this.arrival = null; this.mode = 'free' }

    if (this.mode === 'free' || this.mode === 'toSeat') {
      let step: Vec2 | null = null
      if (manual) {
        const len = Math.hypot(dx, dz)
        step = { x: dx / len, z: dz / len }
      } else if (this.path.length) {
        const next = this.path[0]
        const d = dist(p, next)
        if (d < 0.1) {
          this.path.shift()
          if (!this.path.length) this.finishPath()
        } else step = { x: (next.x - p.x) / d, z: (next.z - p.z) / d }
      }
      if (step) {
        const move = WALK_SPEED * dt
        const nx = p.x + step.x * move
        const nz = p.z + step.z * move
        const before = { x: p.x, z: p.z }
        if (isWalkable(nx, nz)) { p.x = nx; p.z = nz } else if (isWalkable(nx, p.z)) p.x = nx
        else if (isWalkable(p.x, nz)) p.z = nz
        moving = dist(before, p) > move * 0.2
        if (moving) turn(p, Math.atan2(step.x, step.z), dt)
        p.phase += dist(before, p) * 4.2
      }
    } else if (this.mode === 'sitting-down' && this.seat) {
      this.modeT = Math.min(1, this.modeT + dt / SIT_TIME)
      const e = MathUtils.smoothstep(this.modeT, 0, 1)
      p.sit = e
      p.x = MathUtils.lerp(this.from.x, this.seat.x, e)
      p.z = MathUtils.lerp(this.from.z, this.seat.z, e)
      turn(p, this.seat.yaw, dt, 8)
      if (this.modeT >= 1) this.mode = 'sitting'
    } else if (this.mode === 'sitting' && this.seat) {
      p.yaw = this.seat.yaw
    } else if (this.mode === 'standing' && this.seat) {
      this.modeT = Math.min(1, this.modeT + dt / SIT_TIME)
      const e = MathUtils.smoothstep(this.modeT, 0, 1)
      p.sit = 1 - e
      p.x = MathUtils.lerp(this.from.x, this.seat.front.x, e)
      p.z = MathUtils.lerp(this.from.z, this.seat.front.z, e)
      turn(p, this.seat.yaw, dt, 8)
      if (this.modeT >= 1) { this.mode = 'free'; this.seat = null }
    }
    p.walk = MathUtils.damp(p.walk, moving ? 1 : 0, 10, dt)
  }

  private finishPath() {
    const arrival = this.arrival
    this.arrival = null
    this.destination = null
    if (arrival?.portal) this.onPortal(arrival.portal)
    if (arrival?.seat) {
      this.seat = arrival.seat
      this.mode = 'sitting-down'
      this.modeT = 0
      this.from = { x: this.player.x, z: this.player.z }
    } else this.mode = 'free'
  }

  private updateNpcs(dt: number) {
    for (const npc of this.npcs) {
      const a = npc.actor
      a.walk = MathUtils.damp(a.walk, 0, 10, dt)
      npc.waveCd -= dt
      if (npc.waveDelay > 0) {
        npc.waveDelay = Math.max(0, npc.waveDelay - dt)
        if (npc.waveDelay === 0 && npc.waveT <= 0) npc.waveT = WAVE_TIME
      }
      if (npc.waveT <= 0 && npc.waveCd <= 0 && npc.waveDelay <= 0) {
        for (const other of [this.player, ...this.npcs.filter(n => n !== npc && (!n.group || n.group !== npc.group)).map(n => n.actor)]) {
          if (dist(a, other) < WAVE_RANGE) {
            npc.waveT = WAVE_TIME
            npc.waveCd = 9 + Math.random() * 4
            npc.face = other
            const partner = this.npcs.find(n => n.actor === other)
            if (partner && partner.waveT <= 0 && partner.waveDelay <= 0) { partner.waveDelay = 0.4; partner.waveCd = 9; partner.face = a }
            break
          }
        }
      }
      npc.waveT = Math.max(0, npc.waveT - dt)
      if (npc.face && (npc.waveT > 0 || npc.waveDelay > 0) && a.sit < 0.5) turn(a, yawTo(a, npc.face), dt, 9)
      a.wave = MathUtils.damp(a.wave, npc.waveT > 0 ? 1 : 0, 12, dt)
      if (npc.fixed || npc.waveT > 0 || npc.route.length === 0) continue
      const target = npc.route[npc.index]
      const d = dist(a, target)
      if (d < 0.12) { npc.index = (npc.index + 1) % npc.route.length; continue }
      const step = Math.min(d, npc.speed * dt)
      a.x += ((target.x - a.x) / d) * step
      a.z += ((target.z - a.z) / d) * step
      turn(a, Math.atan2(target.x - a.x, target.z - a.z), dt, 7)
      a.phase += step * 4.2
      a.walk = MathUtils.damp(a.walk, 1, 10, dt)
    }
  }
}
