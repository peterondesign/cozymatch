import { describe, expect, it } from 'vitest'
import { grocerCatalog } from '../../grocerCatalog'
import { FALLS_X, MARKET_STALLS, SWING_SITE, getBridgeLayout, riverRise } from './park-geometry'
import { createInitialPlayerSim, isParkPointWalkable, isPointOnBridge } from './park-sim'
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
})
