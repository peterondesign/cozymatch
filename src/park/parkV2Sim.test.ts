import { describe, expect, it } from 'vitest'
import { emptyMovement } from '../Hud'
import { BENCH_SPOTS, BRIDGE, PORTAL_SPOTS, ParkV2Sim, groundElevation, isWalkable } from './parkV2Sim'

describe('park v2 simulation', () => {
  it('walks at uniform speed along cardinal and diagonal axes', () => {
    const sim = new ParkV2Sim()
    const startX = sim.player.x
    const startZ = sim.player.z
    const moveRight = { ...emptyMovement(), right: true }
    for (let i = 0; i < 10; i++) sim.step(0.05, moveRight)
    const cardinalDist = Math.hypot(sim.player.x - startX, sim.player.z - startZ)

    const simDiag = new ParkV2Sim()
    const moveDiag = { ...emptyMovement(), right: true, up: true }
    for (let i = 0; i < 10; i++) simDiag.step(0.05, moveDiag)
    const diagDist = Math.hypot(simDiag.player.x - startX, simDiag.player.z - startZ)

    expect(Math.abs(cardinalDist - diagDist)).toBeLessThan(0.05)
  })

  it('blocks water zones and buildings while allowing arched bridge crossing', () => {
    expect(isWalkable(2.4, 6.2)).toBe(false)      // river pond
    expect(isWalkable(-13.78, -13.76)).toBe(false) // Grocer building
    expect(isWalkable(BRIDGE.cx, BRIDGE.cz)).toBe(true)
    expect(groundElevation(BRIDGE.cx, BRIDGE.cz)).toBeGreaterThan(0.8)
    expect(groundElevation(-5.0, 3.39)).toBe(0)
  })

  it('supports sitting on and standing up from park benches', () => {
    const sim = new ParkV2Sim()
    sim.player.x = BENCH_SPOTS[0].x
    sim.player.z = BENCH_SPOTS[0].z + 0.6
    const near = sim.getContext()
    expect(near.action).toBe('sit')
    sim.sitOrStand(near.benchIndex)
    expect(sim.seatedBench).toBe(0)
    expect(sim.getContext().action).toBe('stand')
    sim.sitOrStand()
    expect(sim.seatedBench).toBeNull()
  })

  it('exposes Grocer and Matcha Café portals when standing near entrances', () => {
    const sim = new ParkV2Sim()
    const grocer = PORTAL_SPOTS.find((p) => p.id === 'grocer')!
    sim.player.x = grocer.x
    sim.player.z = grocer.z
    expect(sim.getContext().portalId).toBe('grocer')

    const tea = PORTAL_SPOTS.find((p) => p.id === 'tea')!
    sim.player.x = tea.x
    sim.player.z = tea.z
    expect(sim.getContext().portalId).toBe('tea')
  })
})
