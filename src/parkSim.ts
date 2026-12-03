import { MathUtils } from 'three'
import type { Movement } from './Hud'
import { CHAR_SCALE, newActor, type Actor } from './ParkCharacter'
import { benches, findPath, groundHeight, isWalkable, nearestWalkable, npcDefs, playerStart, portals, seatFor, toWorld, type Portal, type Px, type Seat, type Vec2 } from './parkLayout'

export const WALK_SPEED = 2.3
export const WAVE_RANGE = 3
const WAVE_TIME = 1.7
const SIT_TIME = 0.95
const SEAT_REACH = 2.6

export type Context = { action: 'sit' | 'stand' | 'enter' | null; label: string; portal: Portal['id'] | null; canWave: boolean }
export const idleContext: Context = { action: null, label: '', portal: null, canWave: false }

export type NpcStage = 'to-grocer' | 'shopping' | 'to-park' | 'waiting' | 'to-seat' | 'settling' | 'resting' | 'rising' | 'leaving' | 'away'
type Npc = {
  actor: Actor
  group?: string
  speed: number
  route: Vec2[]
  index: number
  waveT: number
  waveDelay: number
  waveCd: number
  stage: NpcStage
  timer: number
  seat: Seat | null
  from: Vec2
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
const visitPoint = (px: Px) => {
  const point = nearestWalkable(toWorld(px))
  if (!point) throw new Error(`No walkable visit point at ${px.join(',')}`)
  return point
}
const shopEntrance = visitPoint([255, 185])
const parkArrival = visitPoint([600, 200])
const parkExit = visitPoint([30, 690])
const seatedHeight = (actor: Actor, seat: Seat | null) => groundHeight(actor.x, actor.z) + (seat ? actor.sit * (seat.height + 0.07 - (0.42 - 0.05) * CHAR_SCALE) : 0)

export class ParkSim {
  player = newActor('player', 'player', 0, 0, 0)
  readonly actors: Actor[] = [this.player]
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
  private routeCache = new Map<string, Vec2[]>()
  onPortal: (id: Portal['id']) => void = () => {}

  constructor() {
    const start = playerStart()
    Object.assign(this.player, { x: start.x, z: start.z })
    this.cachedRoute(shopEntrance, parkArrival)
    this.cachedRoute(parkExit, shopEntrance)
    for (const seat of this.seats) {
      this.cachedRoute(parkArrival, seat.front)
      this.cachedRoute(seat.front, parkExit)
    }
    const looks: Record<string, string> = { 'kids-a': 'kids-a-boy', 'kids-b': 'kids-a-girl', hiker: 'hiker', gardener: 'gardener', reader: 'reader' }
    for (const def of npcDefs) {
      const p = nearestWalkable(toWorld(def.start))
      if (!p) throw new Error(`No walkable spawn for ${def.id}`)
      const actor = newActor(def.id, looks[def.id], p.x, p.z, def.id === 'gardener' ? -1.9 : 0)
      const npc: Npc = { actor, group: def.id.startsWith('kids') ? 'kids' : undefined, speed: def.speed || 1.2, route: [], index: 0, waveT: 0, waveDelay: 0, waveCd: 3 + this.npcs.length * 1.7, stage: 'to-grocer', timer: 0, seat: null, from: p }
      if (def.seat) {
        const seat = this.seats.find(s => s.id === def.seat)!
        Object.assign(actor, { x: seat.x, z: seat.z, yaw: seat.yaw, sit: 1 })
        npc.seat = seat
        npc.stage = 'resting'
        npc.timer = 18
      } else {
        this.routeNpc(npc, shopEntrance, 'to-grocer')
      }
      actor.y = seatedHeight(actor, npc.seat)
      this.npcs.push(npc)
      this.actors.push(actor)
    }
  }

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

  isOccupied(seat: Seat) { return this.npcs.some(n => n.seat === seat) || this.arrival?.seat === seat || (this.seat === seat && this.mode !== 'free') }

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
      if (!npc.actor.visible) continue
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
      p.sit = MathUtils.smoothstep(this.modeT, 0.12, 0.8)
      const slide = MathUtils.smoothstep(this.modeT, 0.3, 1)
      p.x = MathUtils.lerp(this.from.x, this.seat.x, slide)
      p.z = MathUtils.lerp(this.from.z, this.seat.z, slide)
      turn(p, this.seat.yaw, dt, 8)
      if (this.modeT >= 1) this.mode = 'sitting'
    } else if (this.mode === 'sitting' && this.seat) {
      p.yaw = this.seat.yaw
    } else if (this.mode === 'standing' && this.seat) {
      this.modeT = Math.min(1, this.modeT + dt / SIT_TIME)
      const e = MathUtils.smoothstep(this.modeT, 0, 0.7)
      p.sit = 1 - MathUtils.smoothstep(this.modeT, 0.25, 1)
      p.x = MathUtils.lerp(this.from.x, this.seat.front.x, e)
      p.z = MathUtils.lerp(this.from.z, this.seat.front.z, e)
      turn(p, this.seat.yaw, dt, 8)
      if (this.modeT >= 1) { this.mode = 'free'; this.seat = null }
    }
    p.walk = MathUtils.damp(p.walk, moving ? 1 : 0, 10, dt)
    p.y = seatedHeight(p, this.seat)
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
      if (npc.stage === 'shopping' || npc.stage === 'away') {
        npc.timer -= dt
        a.wave = 0
        if (npc.timer <= 0) {
          a.visible = true
          this.routeNpc(npc, npc.stage === 'shopping' ? parkArrival : shopEntrance, npc.stage === 'shopping' ? 'to-park' : 'to-grocer')
        }
        continue
      }
      npc.waveCd -= dt
      if (npc.waveDelay > 0) {
        npc.waveDelay = Math.max(0, npc.waveDelay - dt)
        if (npc.waveDelay === 0 && npc.waveT <= 0) npc.waveT = WAVE_TIME
      }
      if (npc.waveT <= 0 && npc.waveCd <= 0 && npc.waveDelay <= 0) {
        for (const other of this.actors) {
          if (other === a || !other.visible || (npc.group === 'kids' && other.id.startsWith('kids'))) continue
          if (dist(a, other) < WAVE_RANGE) {
            npc.waveT = WAVE_TIME
            npc.waveCd = 12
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
      if (npc.stage === 'waiting') {
        npc.timer -= dt
        if (npc.timer <= 0) this.chooseNpcSeat(npc)
        continue
      }
      if (npc.stage === 'resting') {
        npc.timer -= dt
        if (npc.timer <= 0) { npc.stage = 'rising'; npc.timer = 0; npc.from = { x: a.x, z: a.z } }
        continue
      }
      if ((npc.stage === 'settling' || npc.stage === 'rising') && npc.seat) {
        npc.timer = Math.min(1, npc.timer + dt / SIT_TIME)
        const sitting = npc.stage === 'settling'
        const e = MathUtils.smoothstep(npc.timer, sitting ? 0.3 : 0, sitting ? 1 : 0.7)
        a.sit = sitting ? MathUtils.smoothstep(npc.timer, 0.12, 0.8) : 1 - MathUtils.smoothstep(npc.timer, 0.25, 1)
        const to = sitting ? npc.seat : npc.seat.front
        a.x = MathUtils.lerp(npc.from.x, to.x, e)
        a.z = MathUtils.lerp(npc.from.z, to.z, e)
        turn(a, npc.seat.yaw, dt, 8)
        a.y = seatedHeight(a, npc.seat)
        if (npc.timer >= 1) {
          if (sitting) { npc.stage = 'resting'; npc.timer = 12 + this.npcs.indexOf(npc) * 2 }
          else { npc.seat = null; this.routeNpc(npc, parkExit, 'leaving') }
        }
        continue
      }
      if (npc.waveT > 0 || npc.route.length === 0) continue
      const target = npc.route[npc.index]
      const d = dist(a, target)
      if (d < 0.08) {
        a.x = target.x; a.z = target.z
        if (++npc.index === npc.route.length) this.arriveNpc(npc)
        continue
      }
      const step = Math.min(d, npc.speed * dt)
      a.x += ((target.x - a.x) / d) * step
      a.z += ((target.z - a.z) / d) * step
      turn(a, Math.atan2(target.x - a.x, target.z - a.z), dt, 7)
      a.phase += step * 4.2
      a.walk = MathUtils.damp(a.walk, 1, 10, dt)
      a.y = groundHeight(a.x, a.z)
    }
  }

  private routeNpc(npc: Npc, target: Vec2, stage: NpcStage) {
    npc.route = this.cachedRoute(npc.actor, target)
    npc.index = 0
    npc.stage = stage
  }

  private cachedRoute(from: Vec2, to: Vec2) {
    const key = `${from.x.toFixed(5)},${from.z.toFixed(5)}:${to.x.toFixed(5)},${to.z.toFixed(5)}`
    let path = this.routeCache.get(key)
    if (!path) {
      path = findPath(from, to) ?? undefined
      if (!path) throw new Error(`No park visit route: ${key}`)
      this.routeCache.set(key, path)
    }
    return path
  }

  private chooseNpcSeat(npc: Npc) {
    const seat = this.seats.find(s => !this.isOccupied(s))
    if (!seat) { npc.stage = 'waiting'; npc.timer = 2; return }
    npc.seat = seat
    this.routeNpc(npc, seat.front, 'to-seat')
  }

  private arriveNpc(npc: Npc) {
    npc.route = []
    npc.index = 0
    if (npc.stage === 'to-grocer') {
      npc.stage = 'shopping'; npc.timer = 5 + this.npcs.indexOf(npc)
      npc.actor.visible = false
    } else if (npc.stage === 'to-park') this.chooseNpcSeat(npc)
    else if (npc.stage === 'to-seat') {
      npc.stage = 'settling'; npc.timer = 0
      npc.from = { x: npc.actor.x, z: npc.actor.z }
    } else if (npc.stage === 'leaving') {
      npc.stage = 'away'; npc.timer = 12 + this.npcs.indexOf(npc) * 3
      npc.actor.visible = false
    }
  }
}
