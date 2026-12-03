import { describe, expect, it } from 'vitest'
import { emptyMovement } from './Hud'
import { bridgeBarrierDistance, bridgeDirection, bridgeEnd, bridgeLanding, bridgeLength, bridgeStart, bridgeCoordinates, findPath, groundHeight, isWalkable, pixelToWorld, toWorld, worldToPixel } from './parkLayout'
import { ParkSim, WAVE_RANGE, type NpcStage } from './parkSim'

const run = (sim: ParkSim, seconds: number, input = emptyMovement()) => { for (let t = 0; t < seconds; t += 1 / 30) sim.update(1 / 30, input) }

describe('park layout', () => {
  it('round-trips reference pixels through the ground projection', () => {
    const [u, v] = worldToPixel(...(Object.values(pixelToWorld(700, 400)) as [number, number]))
    expect(u).toBeCloseTo(700, 3)
    expect(v).toBeCloseTo(400, 3)
  })
  it('routes around blocked scenery and keeps water off limits', () => {
    expect(isWalkable(...(Object.values(toWorld([1100, 700])) as [number, number]))).toBe(false)
    const path = findPath(toWorld([543, 548]), toWorld([1100, 350]))
    expect(path?.length).toBeGreaterThan(0)
    path?.forEach(p => expect(isWalkable(p.x, p.z)).toBe(true))
  })
  it('connects the bridge to a small landing and blocks the force field and water beside it', () => {
    expect(findPath(bridgeStart, bridgeLanding)).not.toBeNull()
    expect(isWalkable(bridgeLanding.x, bridgeLanding.z)).toBe(true)
    expect(isWalkable(bridgeEnd.x + bridgeDirection.x * 2.1, bridgeEnd.z + bridgeDirection.z * 2.1)).toBe(false)
    expect(isWalkable(bridgeLanding.x + bridgeDirection.z * 2.4, bridgeLanding.z - bridgeDirection.x * 2.4)).toBe(false)
    expect(groundHeight((bridgeStart.x + bridgeEnd.x) / 2, (bridgeStart.z + bridgeEnd.z) / 2)).toBeCloseTo(0.7)
  })
})

describe('park simulation', () => {
  it('walks in eight directions at the same speed', () => {
    const speeds = [[1, 0], [1, 1]].map(([x, y]) => {
      const sim = new ParkSim()
      const start = { x: sim.player.x, z: sim.player.z }
      run(sim, 0.5, { ...emptyMovement(), right: x > 0, up: y > 0 })
      return Math.hypot(sim.player.x - start.x, sim.player.z - start.z)
    })
    expect(speeds[1]).toBeCloseTo(speeds[0], 1)
  })
  it('click-to-sit walks to the bench, sits facing the flower bed, then stands up', () => {
    const sim = new ParkSim()
    const seat = sim.seats.find(s => s.id === 'east')!
    sim.clickGround(seat.x, seat.z)
    run(sim, 20)
    expect(sim.mode).toBe('sitting')
    expect(sim.player.sit).toBe(1)
    expect(sim.player.yaw).toBeCloseTo(seat.yaw, 3)
    sim.interact()
    run(sim, 1.5)
    expect(sim.mode).toBe('free')
    expect(sim.player.sit).toBe(0)
  })
  it('lets the player and nearby NPCs wave at each other', () => {
    const sim = new ParkSim()
    const hiker = sim.npcs.find(n => n.actor.id === 'hiker')!.actor
    Object.assign(sim.player, { x: hiker.x + WAVE_RANGE - 1, z: hiker.z })
    expect(sim.context().canWave).toBe(true)
    sim.wave()
    run(sim, 1)
    expect(sim.player.wave).toBeGreaterThan(0.5)
    expect(sim.npcs.find(n => n.actor.id === 'hiker')!.actor.wave).toBeGreaterThan(0.5)
  })
  it('lets NPCs greet each other without the player', () => {
    const sim = new ParkSim()
    const [a, b] = sim.npcs.filter(n => n.actor.id === 'hiker' || n.actor.id === 'gardener')
    Object.assign(b.actor, { x: a.actor.x + 1, z: a.actor.z })
    a.waveCd = 0
    run(sim, 1)
    expect(Math.max(a.actor.wave, b.actor.wave)).toBeGreaterThan(0.5)
  })
  it('raises the player over the bridge arch and lowers them onto the landing', () => {
    const sim = new ParkSim()
    Object.assign(sim.player, bridgeStart)
    sim.walkTo(bridgeLanding)
    let highest = 0
    for (let i = 0; i < 500; i++) { sim.update(1 / 30, emptyMovement()); highest = Math.max(highest, sim.player.y) }
    expect(highest).toBeGreaterThan(0.6)
    expect(sim.player.y).toBeCloseTo(0.1)
    expect(Math.hypot(sim.player.x - bridgeLanding.x, sim.player.z - bridgeLanding.z)).toBeLessThan(0.15)
    run(sim, 5, { ...emptyMovement(), right: true, down: true })
    expect(bridgeCoordinates(sim.player.x, sim.player.z).along).toBeLessThanOrEqual(bridgeLength + bridgeBarrierDistance - 0.24)
  })
  it.each(['north', 'east', 'reader', 'plaza'])('supports aligned, nonintersecting sitting at the %s bench', id => {
    const sim = new ParkSim()
    sim.npcs.length = 0
    const seat = sim.seats.find(s => s.id === id)!
    Object.assign(sim.player, seat.front)
    sim.interact()
    run(sim, 4)
    expect(sim.mode).toBe('sitting')
    expect(sim.player.yaw).toBeCloseTo(seat.yaw)
    const thighBottom = sim.player.y + (0.42 - 0.05 - 0.06) * 1.12
    expect(thighBottom).toBeGreaterThanOrEqual(seat.height)
    sim.stand()
    run(sim, 2)
    expect(sim.player.sit).toBe(0)
    expect(isWalkable(sim.player.x, sim.player.z)).toBe(true)
  })
  it('runs shop, park, bench and exit visits without sharing seats or entering water', () => {
    const sim = new ParkSim()
    const hiker = sim.npcs.find(n => n.actor.id === 'hiker')!
    const stages = new Set<NpcStage>()
    for (let i = 0; i < 9000; i++) {
      sim.update(1 / 30, emptyMovement())
      stages.add(hiker.stage)
      const reserved = sim.npcs.flatMap(n => n.seat ? [n.seat.id] : [])
      expect(new Set(reserved).size).toBe(reserved.length)
      for (const npc of sim.npcs) {
        if (npc.actor.visible && !['settling', 'resting', 'rising'].includes(npc.stage)) expect(isWalkable(npc.actor.x, npc.actor.z), `${i}: ${npc.actor.id} ${npc.stage} at ${npc.actor.x},${npc.actor.z}`).toBe(true)
      }
    }
    for (const stage of ['to-grocer', 'shopping', 'to-park', 'to-seat', 'settling', 'resting', 'rising', 'leaving', 'away'] as const) expect(stages.has(stage), stage).toBe(true)
  })
})
