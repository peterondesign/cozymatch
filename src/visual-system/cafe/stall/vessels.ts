import * as THREE from 'three'
import type { VesselKind } from '../../../cafe/recipes'
import type { DrinkLook } from '../../../cafe/drink'
import type { PrepState } from './prepState'

/** Where the vessel sits on the mat while a drink is being prepared. */
export const STATION = new THREE.Vector3(-0.05, 0.05, 0.32)

// Inner profile of the chawan as [height, radius], used to fit the liquid disc at any level
const BOWL_INNER: [number, number][] = [
  [0.155, 0], [0.17, 0.28], [0.25, 0.5], [0.4, 0.64], [0.6, 0.712], [0.8, 0.722], [0.94, 0.712],
]

type VesselSpec = { floor: number; depth: number; rBottom: number; rTop: number; height: number }

export const VESSELS: Record<VesselKind, VesselSpec> = {
  bowl: { floor: 0.17, depth: 0.75, rBottom: 0.28, rTop: 0.72, height: 0.98 },
  cup: { floor: 0.09, depth: 0.8, rBottom: 0.365, rTop: 0.43, height: 0.95 },
  glass: { floor: 0.1, depth: 1.3, rBottom: 0.365, rTop: 0.445, height: 1.5 },
}

/** Height of the liquid surface above the vessel's base. */
export const liquidSurface = (vessel: VesselKind, fill: number) => VESSELS[vessel].floor + Math.max(0, fill) * VESSELS[vessel].depth

/** Radius of the liquid surface at a fill level. */
export function liquidRadius(vessel: VesselKind, fill: number) {
  const spec = VESSELS[vessel]
  if (vessel !== 'bowl') return spec.rBottom + (spec.rTop - spec.rBottom) * fill
  const y = liquidSurface('bowl', fill)
  for (let i = 1; i < BOWL_INNER.length; i++) {
    const [y1, r1] = BOWL_INNER[i]
    const [y0, r0] = BOWL_INNER[i - 1]
    if (y <= y1) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0)
  }
  return BOWL_INNER[BOWL_INNER.length - 1][1]
}

/** Inner radius of the vessel at height `y` above its base. */
export function innerRadiusAt(vessel: VesselKind, y: number): number {
  const spec = VESSELS[vessel]
  const fill = Math.max(0, Math.min(1, (y - spec.floor) / Math.max(0.001, spec.depth)))
  return liquidRadius(vessel, fill)
}

/** Clamp an (x, z) point inside the vessel's inner wall with clearance for the piece's radius. */
export function clampInsideVessel(
  vessel: VesselKind,
  x: number,
  z: number,
  y: number,
  itemRadius: number,
  margin = 0.028,
): [number, number] {
  const maxR = Math.max(0.02, innerRadiusAt(vessel, y) - itemRadius - margin)
  const r = Math.hypot(x, z)
  if (r <= maxR || r < 1e-6) return [x, z]
  const s = maxR / r
  return [x * s, z * s]
}

/** The finished drink slides across the counter towards the guest without clipping the edge or character. */
export function vesselOffset(drink: DrinkLook, out: THREE.Vector3) {
  const k = drink.served * drink.served * (3 - 2 * drink.served)
  return out.set(0, Math.sin(Math.PI * k) * 0.2, -k * 0.92)
}

/** Move the actual layered drink into the guest's grip, keeping its surface level as they turn. */
export function carryVessel(group: THREE.Group, prep: PrepState, offset: THREE.Vector3) {
  const { pickup, handPosition, recipe } = prep
  const spec = VESSELS[recipe.vessel]
  const radius = innerRadiusAt(recipe.vessel, spec.height * 0.46)
  const fit = THREE.MathUtils.clamp((prep.gripWidth * 0.5 - 0.085) / radius, 0.33, 0.82)
  const scale = THREE.MathUtils.lerp(1, fit, pickup)
  group.scale.setScalar(scale)
  group.position.copy(STATION).add(offset).lerp(handPosition, pickup)
  group.position.y -= spec.height * 0.46 * scale * pickup
}
