import { describe, expect, it } from 'vitest'
import { grocerCatalog } from '../../grocerCatalog'
import {
  DELIVERY_DESTINATIONS,
  FALLS_X,
  MARKET_CENTER,
  MARKET_STALLS,
  SWING_SITE,
  getBridgeLayout,
  riverRise,
} from './park-geometry'
import {
  BENCH_INTERACT_RADIUS,
  BIKE_INTERACT_RADIUS,
  PARK_BENCHES,
  computeParkContext,
  createInitialPlayerSim,
  findParkPath,
  isParkPointWalkable,
  isPointOnBridge,
  mountOrDismountBike,
} from './park-sim'
import { lineIsWalkable, ParkVisitorSim, VISITOR_EDGES, VISITOR_PLANS, visitorNodes } from './park-visitors'

function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a * 1103515245 + 12345) & 0x7fffffff
    return a / 0x7fffffff
  }
}

describe('park visitors', () => {
  it('walks only on walkable ground, including the smoothed curves', () => {
    const nodes = visitorNodes()
    for (const [a, b] of VISITOR_EDGES) expect(lineIsWalkable(nodes[a], nodes[b], 24), `${a}-${b}`).toBe(true)
    VISITOR_PLANS.forEach((_, plan) => {
      const sim = new ParkVisitorSim(10, seeded(plan + 1), false)
      const v = sim.spawn(plan)
      for (const leg of v.legs) {
        if (leg.kind !== 'walk') continue
        sim.visitors = [v]
        v.leg = v.legs.indexOf(leg)
        ;(sim as unknown as { startLeg: (v: unknown, i: number) => void }).startLeg(v, v.leg)
        for (let i = 0; i <= 200; i++) {
          const p = v.curve!.getPointAt(i / 200)
          expect(isParkPointWalkable(p.x, p.z), `plan ${plan} at ${p.x.toFixed(2)},${p.z.toFixed(2)}`).toBe(true)
        }
      }
    })
  })

  it('keeps at most two visitors and replaces those who leave', () => {
    const sim = new ParkVisitorSim(10, seeded(7))
    const seen = new Set<number>()
    for (let t = 0; t < 400; t += 0.05) {
      sim.step(0.05, { x: 0, z: 10 }, null)
      expect(sim.visitors.length).toBeLessThanOrEqual(2)
      sim.visitors.forEach(v => seen.add(v.id))
    }
    expect(seen.size).toBeGreaterThan(4)
  })

  it('waves back, walks over and stops at a conversational distance', () => {
    const sim = new ParkVisitorSim(10, seeded(3), false)
    const v = sim.spawn(0, 0.4)
    const player = { x: v.actor.x + 3, z: v.actor.z }
    if (!isParkPointWalkable(player.x, player.z)) player.x = v.actor.x - 3
    expect(sim.engage(v.id)).toBe(true)
    let waved = false
    let arrived = false
    for (let t = 0; t < 10 && !arrived; t += 0.05) {
      const events = sim.step(0.05, player, { agentId: v.id, phase: waved ? 'approaching' : 'greeting', npcAnimation: 'listen' })
      waved ||= events.some(e => e.type === 'waved-back')
      arrived = events.some(e => e.type === 'arrived')
    }
    expect(waved && arrived).toBe(true)
    expect(Math.hypot(v.actor.x - player.x, v.actor.z - player.z)).toBeCloseTo(1.35, 1)
  })

  it('categorizes every grocer ingredient across the four Farmer’s Market stalls exactly once', () => {
    expect(MARKET_STALLS).toHaveLength(4)
    const listed = MARKET_STALLS.flatMap(stall => stall.items)
    const catalogIds = grocerCatalog.map(item => item.id).sort()
    expect(listed.length).toBe(catalogIds.length)
    expect([...new Set(listed)].sort()).toEqual(catalogIds)
  })

  it('keeps portal spawns, relocated bridge, market stalls, and swing walkable with localized waterfall rise', () => {
    for (const portal of ['grocer', 'tea', 'garden', null] as const) {
      const sim = createInitialPlayerSim(portal)
      expect(isParkPointWalkable(sim.x, sim.z), `spawn ${portal}`).toBe(true)
    }

    const bridge = getBridgeLayout()
    expect(isPointOnBridge(bridge.center.x, bridge.center.z).onBridge).toBe(true)
    expect(isParkPointWalkable(bridge.westEnd.x, bridge.westEnd.z)).toBe(true)
    expect(isParkPointWalkable(bridge.center.x, bridge.center.z)).toBe(true)
    expect(isParkPointWalkable(bridge.eastEnd.x, bridge.eastEnd.z)).toBe(true)

    for (const stall of MARKET_STALLS) {
      expect(isParkPointWalkable(stall.x, stall.z - 1.5), `approach ${stall.name}`).toBe(true)
    }
    expect(isParkPointWalkable(SWING_SITE.x, SWING_SITE.z - 1.2)).toBe(true)

    // Waterfall elevates the upper river channel east of FALLS_X without lifting the village
    expect(riverRise(FALLS_X + 4, -3)).toBeGreaterThan(3)
    expect(riverRise(FALLS_X - 2, -3)).toBe(0)
    expect(riverRise(FALLS_X + 4, 14)).toBe(0)
  })

  it('places the Farmer’s Market far from the bridge and routes click-to-walk across the bridge with A*', () => {
    const bridge = getBridgeLayout()
    for (const stall of MARKET_STALLS) {
      const distFromBridge = Math.hypot(stall.x - bridge.center.x, stall.z - bridge.center.z)
      expect(distFromBridge, `${stall.name} distance from bridge`).toBeGreaterThan(18)
      // Customer standing zone in front of each stall (+Z facing plaza) is walkable
      expect(isParkPointWalkable(stall.x, stall.z + 1.6), `front of ${stall.name}`).toBe(true)
    }

    // A* route from Café plaza (north bank) to distant southeast Market Square crosses the bridge cleanly
    const cafeSpawn = createInitialPlayerSim('tea')
    const toMarket = findParkPath({ x: cafeSpawn.x, z: cafeSpawn.z }, MARKET_CENTER)
    expect(toMarket.length).toBeGreaterThan(1)
    let crossedBridge = false
    let prev = { x: cafeSpawn.x, z: cafeSpawn.z }
    for (const pt of toMarket) {
      for (let s = 1; s <= 16; s++) {
        const x = prev.x + (pt.x - prev.x) * (s / 16)
        const z = prev.z + (pt.z - prev.z) * (s / 16)
        expect(isParkPointWalkable(x, z), `path sample (${x.toFixed(1)},${z.toFixed(1)})`).toBe(true)
        if (isPointOnBridge(x, z).onBridge) crossedBridge = true
      }
      prev = pt
    }
    expect(crossedBridge).toBe(true)

    // Every bike delivery destination is walkable and reachable by A* from the Café
    for (const dest of DELIVERY_DESTINATIONS) {
      expect(isParkPointWalkable(dest.x, dest.z), `delivery dest ${dest.id}`).toBe(true)
      const route = findParkPath({ x: cafeSpawn.x, z: cafeSpawn.z }, dest)
      expect(route.length, `route to ${dest.id}`).toBeGreaterThan(0)
      const last = route[route.length - 1]
      expect(Math.hypot(last.x - dest.x, last.z - dest.z), `arrival accuracy ${dest.id}`).toBeLessThan(1.2)
    }
  })

  it('parks and picks up the bike anywhere and strictly proximity-gates bike and bench actions', () => {
    const sim = createInitialPlayerSim(null)
    // Far from parked bike & benches: cannot mount and neither Ride Bike nor Sit is exposed
    sim.x = -8.0
    sim.z = 5.0
    const farCtx = computeParkContext(sim)
    expect(farCtx.nearBike).toBe(false)
    expect(farCtx.action).toBeNull()
    expect(mountOrDismountBike(sim, true)).toBe(false)
    expect(sim.riding).toBe(false)

    // Walk next to parked bike: nearBike becomes true and mounting succeeds
    sim.x = sim.bikeX + BIKE_INTERACT_RADIUS * 0.5
    sim.z = sim.bikeZ
    const bikeCtx = computeParkContext(sim)
    expect(bikeCtx.nearBike).toBe(true)
    expect(bikeCtx.action).toBe('bike')
    expect(mountOrDismountBike(sim, true)).toBe(true)
    expect(sim.riding).toBe(true)

    // Ride to the scenic east riverside meadow and dismount anywhere — bike stays parked there!
    sim.x = 14.5
    sim.z = 6.5
    sim.yaw = 0.6
    expect(mountOrDismountBike(sim, false)).toBe(false)
    expect(sim.riding).toBe(false)
    expect(sim.bikeX).toBeCloseTo(14.5, 4)
    expect(sim.bikeZ).toBeCloseTo(6.5, 4)
    expect(isParkPointWalkable(sim.x, sim.z)).toBe(true)
    expect(computeParkContext(sim).nearBike).toBe(true)

    // Walk away from the newly parked bike -> nearBike drops back to false
    sim.x = 14.5 + BIKE_INTERACT_RADIUS + 2.0
    sim.z = 6.5
    expect(computeParkContext(sim).nearBike).toBe(false)

    // Bench sit action only activates within BENCH_INTERACT_RADIUS
    const bench = PARK_BENCHES[0]
    sim.x = bench.x
    sim.z = bench.z + BENCH_INTERACT_RADIUS * 0.6
    expect(computeParkContext(sim).action).toBe('sit')
    sim.x = bench.x - 4.0
    sim.z = bench.z
    expect(computeParkContext(sim).action).not.toBe('sit')
  })
})
