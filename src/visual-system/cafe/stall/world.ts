import * as THREE from 'three'
import { CAFE_SITE, sampleParkTerrainY } from '../../park/park-geometry'

/**
 * The café stall is the park's Matcha Cart, seen from behind its own counter. These constants place
 * the real park around the stall so the view out of the café matches where it stands in the park.
 */
export const CAFE_IN_PARK = CAFE_SITE

/** Ground level around the stall, under the counter. */
export const STALL_GROUND = -1.06

/**
 * The stall is a large diorama (the chawan is about a unit tall), so a guest has to be about this
 * big for their head and shoulders to clear the counter and sit just under the noren.
 */
export const CUSTOMER_SCALE = 2.35

/** Park → stall scale: park visitors are drawn at 0.92, so this makes them match the café's guests. */
export const PARK_SCALE = CUSTOMER_SCALE / 0.92

/** Turns the park so the café's front faces the stall camera. */
export const PARK_YAW = Math.PI - CAFE_IN_PARK.yaw

export const CAFE_GROUND_Y = sampleParkTerrainY(CAFE_IN_PARK.x, CAFE_IN_PARK.z)

/** A park ground point in stall coordinates. */
export function parkToStall(x: number, z: number, out = new THREE.Vector3()) {
  const dx = (x - CAFE_IN_PARK.x) * PARK_SCALE
  const dz = (z - CAFE_IN_PARK.z) * PARK_SCALE
  const c = Math.cos(PARK_YAW)
  const s = Math.sin(PARK_YAW)
  return out.set(
    dx * c + dz * s,
    STALL_GROUND + (sampleParkTerrainY(x, z) - CAFE_GROUND_Y) * PARK_SCALE,
    -dx * s + dz * c,
  )
}

/** Inner offset that puts the café's spot in the park at the stall's origin. */
export const PARK_ORIGIN: [number, number, number] = [-CAFE_IN_PARK.x, -CAFE_GROUND_Y, -CAFE_IN_PARK.z]

/** Where guests stand to order: centred on the counter, just outside it. */
export const ORDER_SPOT = new THREE.Vector3(0, STALL_GROUND, -1.85)

/** Guests arrive along the park's kiosk path and leave the same way. */
export const ARRIVAL_PATH = [
  parkToStall(CAFE_SITE.x - 4, CAFE_SITE.z + 3.2),
  parkToStall(CAFE_SITE.x - 1, CAFE_SITE.z + 2),
  ORDER_SPOT.clone(),
]
