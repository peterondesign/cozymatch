import * as THREE from 'three'

/**
 * Create a simple sphere geometry for head/body parts
 */
export function createSphere(radius: number, widthSegments = 16, heightSegments = 12) {
  return new THREE.SphereGeometry(radius, widthSegments, heightSegments)
}

/**
 * Create a capsule (sphere-capped cylinder) for arms/legs
 */
export function createCapsule(radius: number, length: number, radialSegments = 10, heightSegments = 8) {
  const geometry = new THREE.CapsuleGeometry(radius, length, radialSegments, heightSegments)
  return geometry
}

/**
 * Create a simple cylinder for body
 */
export function createCylinder(radiusTop: number, radiusBottom: number, height: number, radialSegments = 12, heightSegments = 8) {
  return new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments, heightSegments)
}

/**
 * Create a cone for hair/hat shapes
 */
export function createCone(radius: number, height: number, radialSegments = 12, heightSegments = 4) {
  return new THREE.ConeGeometry(radius, height, radialSegments, heightSegments)
}

/**
 * Create a torus for accessories like glasses bridge
 */
export function createTorus(radius: number, tube: number, radialSegments = 12, tubularSegments = 8) {
  return new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments)
}

/**
 * Create a simple box for shoes/base
 */
export function createBox(width: number, height: number, depth: number) {
  return new THREE.BoxGeometry(width, height, depth)
}

/**
 * Character profiles with distinct features
 */
export interface CharacterProfile {
  id: string
  name: string
  description: string
  headScale: number
  bodyScale: number
  hairType: 'short' | 'long' | 'bun' | 'curly'
  skinTone: 'light' | 'medium' | 'dark'
  accessories: 'none' | 'glasses' | 'hat' | 'earrings'
}

export const CHARACTER_PROFILES: CharacterProfile[] = [
  {
    id: 'woman-brown-hair',
    name: 'Character 1',
    description: 'Woman (Brown Hair)',
    headScale: 1.0,
    bodyScale: 1.0,
    hairType: 'long',
    skinTone: 'medium',
    accessories: 'none',
  },
  {
    id: 'man-glasses',
    name: 'Character 2',
    description: 'Man (Glosses)',
    headScale: 1.0,
    bodyScale: 1.05,
    hairType: 'short',
    skinTone: 'light',
    accessories: 'glasses',
  },
  {
    id: 'woman-hoodie',
    name: 'Character 3',
    description: 'Woman (Hoodie)',
    headScale: 0.95,
    bodyScale: 1.1,
    hairType: 'short',
    skinTone: 'medium',
    accessories: 'hat',
  },
  {
    id: 'man-beard',
    name: 'Character 4',
    description: 'Man (Beard & Sunglasses)',
    headScale: 1.05,
    bodyScale: 1.1,
    hairType: 'short',
    skinTone: 'dark',
    accessories: 'glasses',
  },
  {
    id: 'woman-bun',
    name: 'Character 5',
    description: 'Woman (Bun)',
    headScale: 1.0,
    bodyScale: 0.95,
    hairType: 'bun',
    skinTone: 'light',
    accessories: 'earrings',
  },
]
