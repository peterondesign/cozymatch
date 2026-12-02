import { RACK_CENTER, RACK_SIDE_OFFSET, RACK_SIDE_THICKNESS, WALL_RACK_CENTER } from './grocerCatalog'

export const COUNTER_STOP_Z = -3.7
export const COUNTER_APPROACH_Z = -3.5
export const ENTRANCE_STOP_Z = 11.2
export const EXIT_APPROACH_Z = 10.5

const obstacles = [
  ...[-RACK_CENTER, RACK_CENTER].map(x => ({
    minX: x - RACK_SIDE_OFFSET - RACK_SIDE_THICKNESS / 2,
    maxX: x + RACK_SIDE_OFFSET + RACK_SIDE_THICKNESS / 2,
    minZ: -4.24,
    maxZ: 4.24,
  })),
  ...[-WALL_RACK_CENTER, WALL_RACK_CENTER].map(x => ({
    minX: x - 1.1,
    maxX: x + 1.1,
    minZ: -4.75,
    maxZ: 4.75,
  })),
  ...[[-8.8, 9], [8.8, 9], [-5.3, -8], [5.3, -8]].map(([x, z]) => ({
    minX: x - 0.5,
    maxX: x + 0.5,
    minZ: z - 0.5,
    maxZ: z + 0.5,
  })),
]

export function canPlaceCart(x: number, z: number, yaw: number): boolean {
  if (z < COUNTER_STOP_Z || z > ENTRANCE_STOP_Z) return false
  for (const distance of [0, 0.65, 1.3, 1.95, 2.6]) {
    const cx = x + Math.sin(yaw) * distance
    const cz = z - Math.cos(yaw) * distance
    if (Math.abs(cx) > 8.6 || cz > 13.7) return false
    for (const obstacle of obstacles) {
      const nearestX = Math.max(obstacle.minX, Math.min(cx, obstacle.maxX))
      const nearestZ = Math.max(obstacle.minZ, Math.min(cz, obstacle.maxZ))
      if ((cx - nearestX) ** 2 + (cz - nearestZ) ** 2 < 0.6 ** 2) return false
    }
  }
  return true
}

export function nearCheckout(x: number, z: number): boolean {
  return Math.abs(x) <= 3.5 && z <= COUNTER_APPROACH_Z
}

export function nearExit(x: number, z: number): boolean {
  return Math.abs(x) <= 2.2 && z >= EXIT_APPROACH_Z
}
