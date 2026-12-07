import * as THREE from 'three'
import type { AnimationState } from '../characters/character-animations'
import { getBridgeLayout } from './park-geometry'
import { isParkPointWalkable, isPointOnBridge, PARK_BENCHES } from './park-sim'

/**
 * Park visitors: never more than two at once, each on a purposeful walk through the park (to the
 * café, over the bridge and away, a turn of the loop into the grocer, a rest on a bench). They enter
 * and leave at the park's edges and doorways, keep to the paths and step around the player.
 */

export type VisitorNode =
  | 'W' | 'E1' | 'E2'
  | 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'L5'
  | 'G1' | 'GD' | 'K1' | 'CD'
  | 'BW' | 'BC' | 'BE'
  | 'EP1' | 'EP2' | 'EX'
  | 'S0' | 'S1'

interface Point {
  x: number
  z: number
}

const EDGES: [VisitorNode, VisitorNode][] = [
  ['W', 'E1'], ['E1', 'E2'], ['E2', 'L4'],
  ['L0', 'L1'], ['L1', 'L2'], ['L2', 'L3'], ['L3', 'L4'], ['L4', 'L5'], ['L5', 'L0'],
  ['L5', 'G1'], ['G1', 'GD'],
  ['L1', 'K1'], ['K1', 'CD'],
  // The bridge lands beside the kiosk spur on the north bank and in the east meadow on the south
  ['K1', 'BW'], ['L2', 'BW'], ['BW', 'BC'], ['BC', 'BE'], ['BE', 'EP1'], ['EP1', 'EP2'], ['EP2', 'EX'],
  ['S0', 'L1'], ['S0', 'L2'], ['S1', 'EP1'], ['S1', 'EP2'],
]

/** Exits: the west gate, the east meadow edge, the grocer and the café */
const EXITS: VisitorNode[] = ['W', 'EX', 'GD']

let nodeCache: Record<VisitorNode, Point> | null = null

function benchFront(index: number): Point {
  const bench = PARK_BENCHES[index]
  return { x: bench.seatX + Math.sin(bench.yaw) * 1.05, z: bench.seatZ + Math.cos(bench.yaw) * 1.05 }
}

export function visitorNodes(): Record<VisitorNode, Point> {
  if (nodeCache) return nodeCache
  const bridge = getBridgeLayout()
  const west = bridge.westEnd.clone().addScaledVector(bridge.crossDir, -1.2)
  const east = bridge.eastEnd.clone().addScaledVector(bridge.crossDir, 1.3)
  nodeCache = {
    W: { x: -19.2, z: 7.55 },
    E1: { x: -12.2, z: 6.2 },
    E2: { x: -7.6, z: 3.4 },
    L0: { x: -0.6, z: -4.45 },
    L1: { x: 4.35, z: -3.1 },
    // The loop's southern edge hugs the river bank, so visitors keep to its dry inner side
    L2: { x: 4.05, z: -0.95 },
    L3: { x: -1.85, z: 1.05 },
    L4: { x: -5.65, z: 0.95 },
    L5: { x: -5.85, z: -2.85 },
    G1: { x: -8.2, z: -3.4 },
    GD: { x: -10.0, z: -5.0 },
    K1: { x: 7.45, z: -3.15 },
    CD: { x: 10.2, z: -4.2 },
    BW: { x: west.x, z: west.z },
    BC: { x: bridge.center.x, z: bridge.center.z },
    BE: { x: east.x, z: east.z },
    EP1: { x: 8.6, z: 6.4 },
    EP2: { x: 13.8, z: 6.5 },
    EX: { x: 19.2, z: 5.3 },
    S0: benchFront(0),
    S1: benchFront(1),
  }
  return nodeCache
}

export const VISITOR_EDGES = EDGES

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

/** Shortest walk between two nodes along the park's paths */
export function findRoute(from: VisitorNode, to: VisitorNode): VisitorNode[] {
  const nodes = visitorNodes()
  const best = new Map<VisitorNode, number>([[from, 0]])
  const prev = new Map<VisitorNode, VisitorNode>()
  const open = new Set<VisitorNode>([from])
  while (open.size) {
    let current: VisitorNode | null = null
    for (const n of open) if (current === null || best.get(n)! < best.get(current)!) current = n
    if (!current || current === to) break
    open.delete(current)
    for (const [a, b] of EDGES) {
      const next = a === current ? b : b === current ? a : null
      if (!next) continue
      const cost = best.get(current)! + dist(nodes[current], nodes[next])
      if (cost < (best.get(next) ?? Infinity)) {
        best.set(next, cost)
        prev.set(next, current)
        open.add(next)
      }
    }
  }
  const path: VisitorNode[] = [to]
  while (path[0] !== from) {
    const p = prev.get(path[0])
    if (!p) return [from, to]
    path.unshift(p)
  }
  return path
}

function nearestNode(p: Point, exclude: VisitorNode[] = []): VisitorNode {
  const nodes = visitorNodes()
  let best: VisitorNode = 'L0'
  let bestD = Infinity
  for (const id of Object.keys(nodes) as VisitorNode[]) {
    if (exclude.includes(id) || id === 'S0' || id === 'S1') continue
    const d = dist(p, nodes[id])
    if (d < bestD && lineIsWalkable(p, nodes[id])) {
      bestD = d
      best = id
    }
  }
  return best
}

export function lineIsWalkable(a: Point, b: Point, samples = 8): boolean {
  for (let i = 1; i < samples; i++) {
    const t = i / samples
    if (!isParkPointWalkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false
  }
  return true
}

interface VisitorPlan {
  from: VisitorNode
  to: VisitorNode
  via?: VisitorNode[]
  bench?: number
}

export const VISITOR_PLANS: VisitorPlan[] = [
  // In through the west gate and straight to the café
  { from: 'W', to: 'CD' },
  // Out of the grocer, over the bridge and away east
  { from: 'GD', via: ['BC'], to: 'EX' },
  // In from the east meadow, a turn of the loop, then into the grocer
  { from: 'EX', via: ['BC', 'L2', 'L0'], to: 'GD' },
  // A rest on the meadow bench before shopping
  { from: 'W', bench: 0, to: 'GD' },
  // Café drink in hand, over the bridge to sit by the east bench, then home
  { from: 'CD', via: ['BC'], bench: 1, to: 'EX' },
]

type Leg = { kind: 'walk'; points: Point[] } | { kind: 'sit'; bench: number; duration: number }

function routePoints(nodes: VisitorNode[]): Point[] {
  const all = visitorNodes()
  return nodes.map(id => all[id])
}

function joinRoute(stops: VisitorNode[]): VisitorNode[] {
  const out: VisitorNode[] = [stops[0]]
  for (let i = 1; i < stops.length; i++) out.push(...findRoute(stops[i - 1], stops[i]).slice(1))
  return out
}

function legsForPlan(plan: VisitorPlan, rng: () => number): Leg[] {
  if (plan.bench === undefined) return [{ kind: 'walk', points: routePoints(joinRoute([plan.from, ...(plan.via ?? []), plan.to])) }]
  const benchNode: VisitorNode = plan.bench === 0 ? 'S0' : 'S1'
  const seat = { x: PARK_BENCHES[plan.bench].seatX, z: PARK_BENCHES[plan.bench].seatZ }
  return [
    { kind: 'walk', points: [...routePoints(joinRoute([plan.from, ...(plan.via ?? []), benchNode])), seat] },
    { kind: 'sit', bench: plan.bench, duration: 9 + rng() * 9 },
    { kind: 'walk', points: [seat, ...routePoints(joinRoute([benchNode, plan.to]))] },
  ]
}

export interface VisitorActor {
  x: number
  y: number
  z: number
  yaw: number
  animationState: AnimationState
  pace: number
  visible: boolean
}

type EngageStage = 'stand' | 'turn' | 'wave' | 'wait' | 'approach' | 'talk'

export interface ParkVisitor {
  id: number
  profileIndex: number
  actor: VisitorActor
  legs: Leg[]
  leg: number
  curve: THREE.CatmullRomCurve3 | null
  length: number
  travelled: number
  sitTimer: number
  sitting: number | null
  waitTimer: number
  sideOffset: number
  talkedTo: boolean
  engaged: { stage: EngageStage; t: number; meet: Point | null } | null
}

export interface VisitorEngagement {
  agentId: number
  /** Conversation phase, as far as the visitor needs to know */
  phase: 'greeting' | 'approaching' | 'talking' | 'outcome'
  npcAnimation: AnimationState
}

export type VisitorEvent = { type: 'waved-back' | 'arrived'; agentId: number }

export const VISITOR_SPEED = 1.05
/** Comfortable conversational distance between the two characters */
export const CONVERSATION_DISTANCE = 1.35
export const WAVE_RANGE = 5.2
const MAX_VISITORS = 2

const tmp = new THREE.Vector3()
const tan = new THREE.Vector3()

function groundY(x: number, z: number) {
  return isPointOnBridge(x, z).y + 0.015
}

function faceYaw(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, to.z - from.z)
}

export class ParkVisitorSim {
  visitors: ParkVisitor[] = []
  private nextId = 1
  private spawnTimer = 0
  private recentlyMet: number[] = []
  private profileCount: number
  private rng: () => number

  constructor(profileCount: number, rng: () => number = Math.random, populate = true) {
    this.profileCount = profileCount
    this.rng = rng
    if (populate) {
      // Start mid-walk so the park is already lived in
      const first = Math.floor(rng() * VISITOR_PLANS.length)
      this.spawn(first, 0.2 + rng() * 0.35)
      this.spawn((first + 1 + Math.floor(rng() * (VISITOR_PLANS.length - 1))) % VISITOR_PLANS.length, 0.25 + rng() * 0.4)
    }
  }

  private pickProfile(): number {
    const present = new Set(this.visitors.map(v => v.profileIndex))
    const options = Array.from({ length: this.profileCount }, (_, i) => i).filter(i => !present.has(i) && !this.recentlyMet.includes(i))
    const pool = options.length ? options : Array.from({ length: this.profileCount }, (_, i) => i).filter(i => !present.has(i))
    return pool[Math.floor(this.rng() * pool.length) % pool.length]
  }

  spawn(planIndex: number, startFraction = 0): ParkVisitor {
    const plan = VISITOR_PLANS[planIndex % VISITOR_PLANS.length]
    const legs = legsForPlan(plan, this.rng)
    const start = (legs[0] as { points: Point[] }).points[0]
    const visitor: ParkVisitor = {
      id: this.nextId++,
      profileIndex: this.pickProfile(),
      actor: { x: start.x, y: groundY(start.x, start.z), z: start.z, yaw: 0, animationState: 'walk', pace: 1.1, visible: true },
      legs,
      leg: -1,
      curve: null,
      length: 0,
      travelled: 0,
      sitTimer: 0,
      sitting: null,
      waitTimer: 0,
      sideOffset: 0,
      talkedTo: false,
      engaged: null,
    }
    this.startLeg(visitor, 0)
    visitor.travelled = visitor.length * startFraction
    this.placeOnCurve(visitor, 0)
    this.visitors.push(visitor)
    return visitor
  }

  private startLeg(v: ParkVisitor, index: number) {
    v.leg = index
    v.travelled = 0
    v.sitting = null
    const leg = v.legs[index]
    if (!leg) return
    if (leg.kind === 'walk') {
      const pts = leg.points.map(p => new THREE.Vector3(p.x, 0, p.z))
      v.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5)
      v.length = v.curve.getLength()
    } else {
      v.curve = null
      v.sitTimer = leg.duration
      v.sitting = leg.bench
    }
  }

  private placeOnCurve(v: ParkVisitor, dt: number) {
    if (!v.curve) return
    const u = Math.min(1, v.travelled / Math.max(0.001, v.length))
    v.curve.getPointAt(u, tmp)
    v.curve.getTangentAt(Math.min(0.999, u), tan)
    const nx = tan.z
    const nz = -tan.x
    let x = tmp.x + nx * v.sideOffset
    let z = tmp.z + nz * v.sideOffset
    if (!isParkPointWalkable(x, z)) {
      x = tmp.x
      z = tmp.z
    }
    // Ease rather than jump if the side-step changes
    const k = dt > 0 ? 1 - Math.exp(-dt * 10) : 1
    v.actor.x += (x - v.actor.x) * k
    v.actor.z += (z - v.actor.z) * k
    v.actor.y = groundY(v.actor.x, v.actor.z)
    v.actor.yaw = Math.atan2(tan.x, tan.z)
  }

  /** The nearest visitor close enough, unhurried enough and in plain view to wave to */
  waveTarget(player: Point): ParkVisitor | null {
    let best: ParkVisitor | null = null
    let bestD = WAVE_RANGE
    for (const v of this.visitors) {
      if (v.talkedTo || v.engaged) continue
      const leg = v.legs[v.leg]
      if (!leg || (leg.kind === 'walk' && v.leg === v.legs.length - 1 && v.length - v.travelled < 2)) continue
      const d = dist(player, v.actor)
      if (d < bestD && lineIsWalkable(player, v.actor, 10)) {
        best = v
        bestD = d
      }
    }
    return best
  }

  engage(id: number): boolean {
    const v = this.visitors.find(visitor => visitor.id === id)
    if (!v || v.engaged || v.talkedTo) return false
    v.engaged = { stage: v.sitting !== null ? 'stand' : 'turn', t: 0, meet: null }
    v.talkedTo = true
    return true
  }

  /** After the conversation: off to the café if they were won over, otherwise on their way out */
  release(id: number, headsToCafe: boolean) {
    const v = this.visitors.find(visitor => visitor.id === id)
    if (!v) return
    this.recentlyMet = [...this.recentlyMet, v.profileIndex].slice(-4)
    const here = { x: v.actor.x, z: v.actor.z }
    const start = nearestNode(here)
    let destination: VisitorNode = 'CD'
    if (!headsToCafe) {
      const options = EXITS.filter(exit => exit !== start)
      destination = options[Math.floor(this.rng() * options.length) % options.length]
    }
    const points = [here, ...routePoints(findRoute(start, destination))]
    v.engaged = null
    v.legs = [{ kind: 'walk', points: points.length > 1 ? points : [here, visitorNodes()[destination]] }]
    this.startLeg(v, 0)
  }

  step(dt: number, player: Point, engagement: VisitorEngagement | null): VisitorEvent[] {
    const events: VisitorEvent[] = []
    const step = Math.min(dt, 0.05)

    for (const v of this.visitors) {
      if (engagement && engagement.agentId === v.id && v.engaged) {
        this.stepEngaged(v, step, player, engagement, events)
        continue
      }

      const leg = v.legs[v.leg]
      if (!leg) continue
      if (leg.kind === 'sit') {
        const bench = PARK_BENCHES[leg.bench]
        v.actor.x = bench.seatX
        v.actor.z = bench.seatZ
        v.actor.y = groundY(bench.seatX, bench.seatZ) + 0.225
        v.actor.yaw = bench.yaw
        v.actor.animationState = 'sit'
        v.sitTimer -= step
        if (v.sitTimer <= 0) this.startLeg(v, v.leg + 1)
        continue
      }

      // Let the player pass, and give a conversation in progress a wide berth
      const talking = engagement ? this.visitors.find(o => o.id === engagement.agentId) : null
      const avoid = talking
        ? { x: (player.x + talking.actor.x) / 2, z: (player.z + talking.actor.z) / 2, reach: 3.4, offset: 2.4 }
        : { x: player.x, z: player.z, reach: 1.6, offset: 0.95 }
      let targetOffset = 0
      if (dist(avoid, v.actor) < avoid.reach) {
        v.curve!.getTangentAt(Math.min(0.999, v.travelled / v.length), tan)
        const side = (avoid.x - v.actor.x) * tan.z - (avoid.z - v.actor.z) * tan.x
        targetOffset = side > 0 ? -avoid.offset : avoid.offset
      }
      v.sideOffset += (targetOffset - v.sideOffset) * (1 - Math.exp(-step * 3))

      // Two visitors never walk through each other: the later one waits a moment
      const blocked = this.visitors.some(o => o.id < v.id && dist(o.actor, v.actor) < 0.8)
      if (blocked && v.waitTimer < 1.4) {
        v.waitTimer += step
        v.actor.animationState = 'idle'
        continue
      }
      v.waitTimer = 0

      v.travelled += VISITOR_SPEED * step
      v.actor.animationState = 'walk'
      v.actor.pace = 1.1
      this.placeOnCurve(v, step)
      if (v.travelled >= v.length) this.startLeg(v, v.leg + 1)
    }

    // Visitors who reached a doorway or the park's edge leave; someone new arrives a little later
    const before = this.visitors.length
    this.visitors = this.visitors.filter(v => v.engaged || v.leg < v.legs.length)
    if (this.visitors.length < before) this.spawnTimer = 5 + this.rng() * 7
    if (this.visitors.length < MAX_VISITORS) {
      this.spawnTimer -= step
      if (this.spawnTimer <= 0) {
        this.spawn(Math.floor(this.rng() * VISITOR_PLANS.length))
        this.spawnTimer = 5 + this.rng() * 7
      }
    }
    return events
  }

  private stepEngaged(v: ParkVisitor, dt: number, player: Point, engagement: VisitorEngagement, events: VisitorEvent[]) {
    const e = v.engaged!
    e.t += dt
    const a = v.actor
    const toPlayer = faceYaw(a, player)

    if (e.stage === 'stand') {
      // Up off the bench and a step forward before anything else
      const bench = PARK_BENCHES[v.sitting ?? 0]
      const front = { x: bench.seatX + Math.sin(bench.yaw) * 0.45, z: bench.seatZ + Math.cos(bench.yaw) * 0.45 }
      const k = Math.min(1, e.t / 0.7)
      a.x = bench.seatX + (front.x - bench.seatX) * k
      a.z = bench.seatZ + (front.z - bench.seatZ) * k
      a.y = groundY(a.x, a.z) + 0.225 * (1 - k)
      a.animationState = k < 0.5 ? 'sit' : 'idle'
      if (k >= 1) {
        v.sitting = null
        e.stage = 'turn'
        e.t = 0
      }
      return
    }

    if (engagement.phase === 'greeting') {
      a.yaw = toPlayer
      a.pace = 1
      if (e.stage === 'turn') {
        a.animationState = 'idle'
        if (e.t > 0.45) {
          e.stage = 'wave'
          e.t = 0
        }
      } else if (e.stage === 'wave') {
        a.animationState = 'wave'
        if (e.t > 1.5) {
          e.stage = 'wait'
          events.push({ type: 'waved-back', agentId: v.id })
        }
      }
      return
    }

    if (engagement.phase === 'approaching') {
      if (!e.meet) {
        // Meet at a comfortable distance on their side of the player, turning a little if that spot is taken
        const base = Math.atan2(a.x - player.x, a.z - player.z)
        e.meet = { x: a.x, z: a.z }
        for (const turn of [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4]) {
          const meet = { x: player.x + Math.sin(base + turn) * CONVERSATION_DISTANCE, z: player.z + Math.cos(base + turn) * CONVERSATION_DISTANCE }
          if (isParkPointWalkable(meet.x, meet.z) && lineIsWalkable(a, meet, 6)) {
            e.meet = meet
            break
          }
        }
        e.stage = 'approach'
      }
      const remaining = dist(a, e.meet)
      if (remaining > 0.03) {
        const move = Math.min(remaining, VISITOR_SPEED * dt)
        a.x += ((e.meet.x - a.x) / remaining) * move
        a.z += ((e.meet.z - a.z) / remaining) * move
        a.y = groundY(a.x, a.z)
        a.yaw = faceYaw(a, e.meet)
        a.animationState = 'walk'
        a.pace = 1.1
      } else if (e.stage === 'approach') {
        a.yaw = toPlayer
        a.animationState = 'idle'
        e.stage = 'talk'
        events.push({ type: 'arrived', agentId: v.id })
      }
      return
    }

    // Talking and reacting: face the player and follow the conversation's gestures
    a.yaw = toPlayer
    a.y = groundY(a.x, a.z)
    a.animationState = engagement.npcAnimation
  }
}
