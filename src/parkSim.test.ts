import { describe, expect, it } from 'vitest'
import { emptyMovement } from './Hud'
import { findPath, isWalkable, pixelToWorld, toWorld, worldToPixel } from './parkLayout'
import { ParkSim, WAVE_RANGE } from './parkSim'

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
})
