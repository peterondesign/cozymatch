import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { FruitKind, LiquidKind, PrepActionKind } from '../../../cafe/recipes'
import { createPovHandMaterials, createPovHandRigGeometries } from '../../povHand'
import {
  createFruitGeometry,
  createOrganicIceGeometry,
  createSiftedPowderConeGeometry,
} from './culinaryCraft'
import { lathe } from './geometry'
import { Mat } from './look'
import { currentDrink, currentStep, nowSeconds, type PrepState } from './prepState'
import { STATION, VESSELS, carryVessel, clampInsideVessel, liquidRadius, liquidSurface, vesselOffset } from './vessels'
import { createProduce, type ProduceId } from '../../grocer/shop/produce'

const MAX_ICE = 8
const MAX_FRUIT = 12
const POWDER_GRAINS = 150
const FALL_TIME = 0.4
/** Where tools wait, out of frame above the station */
const PARKED_Y = 6

const scratch = {
  offset: new THREE.Vector3(),
  spout: new THREE.Vector3(),
  dummy: new THREE.Object3D(),
  color: new THREE.Color(),
}
const approach = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)
const smooth = (k: number) => k * k * (3 - 2 * k)

// ── Materials ───────────────────────────────────────────────────────────────

/** A unit cylinder bent to the vessel's taper and banded into up to 3 distinct layers, with pulp, foam and viscous honey coils. */
function createColumnMaterial() {
  const uniforms = {
    uBottom: { value: new THREE.Color('#ffffff') },
    uMid: { value: new THREE.Color('#ffffff') },
    uTop: { value: new THREE.Color('#ffffff') },
    uSplit: { value: 1 },
    uSplitMid: { value: 1 },
    uFoam: { value: 0 },
    uFoamColor: { value: new THREE.Color('#f6f1e2') },
    uRB: { value: 0.36 },
    uRT: { value: 0.44 },
    uH: { value: 0.1 },
    uTime: { value: 0 },
    uFlow: { value: 0 },
    uHoney: { value: 0 },
    uHoneyColor: { value: new THREE.Color('#e8a62a') },
    uPulp: { value: 0 },
    uPulpColor: { value: new THREE.Color('#e04a5c') },
  }
  const material = new THREE.MeshPhysicalMaterial({
    transparent: true, depthWrite: false, roughness: 0.19, clearcoat: 0.58, clearcoatRoughness: 0.08,
  })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uRB, uRT, uH, uTime, uFlow;
        varying float vY, vCap, vAngle;
        varying vec2 vDisk;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vY = position.y;
        vDisk = position.xz;
        vCap = step(0.5, normal.y);
        // atan(0, 0) at the centre of the caps is undefined, and one NaN pixel blacks out the frame through bloom
        vAngle = atan(position.z, position.x + 1e-4);
        transformed.xz *= mix(uRB, uRT, position.y);
        transformed.y *= uH;
        float radius = length(vDisk);
        float d = length(vDisk - vec2(0.56, 0.0));
        float wave = sin(d*33.0 - uTime*14.0)*exp(-d*1.8) - exp(-d*18.0);
        transformed.y += vY * min(1.0,uH*8.0) * (0.012*smoothstep(0.89,1.0,radius)
          + vCap*uFlow*0.031*wave*(1.0-smoothstep(0.78,1.0,radius)));`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uBottom;
        uniform vec3 uMid;
        uniform vec3 uTop;
        uniform float uSplit;
        uniform float uSplitMid;
        uniform float uFoam;
        uniform vec3 uFoamColor;
        uniform float uTime;
        uniform float uFlow;
        uniform float uHoney;
        uniform vec3 uHoneyColor;
        uniform float uPulp;
        uniform vec3 uPulpColor;
        varying float vY;
        varying vec2 vDisk;
        varying float vCap;
        varying float vAngle;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float swirl = sin(vAngle * 4.0 + vY * 18.0 + uTime * 0.7) * 0.5 + 0.5;
        float plume = (0.035 + 0.038*uFlow)*sin(3.0*vAngle + uTime*0.48 + swirl) + 0.015*sin(vAngle*9.0 - uTime*0.38);
        float band1 = smoothstep(uSplit - 0.038, uSplit + 0.038, vY + plume);
        vec3 col = mix(uBottom, uMid, band1);
        col = mix(col, mix(uBottom, uMid, swirl), (1.0 - abs(band1 * 2.0 - 1.0)) * 0.55);
        float band2 = smoothstep(uSplitMid - 0.055, uSplitMid + 0.045, vY - plume + 0.03*swirl);
        col = mix(col, uTop, band2);
        col = mix(col, mix(uMid, uTop, swirl), (1.0 - abs(band2 * 2.0 - 1.0)) * 0.6);
        // Fine vertical highlights and crisp band edges make layered drinks read through the glass.
        float ribbonHighlight = pow(max(0.0, cos(vAngle * 2.0 - 1.72)), 7.0);
        float bandEdge1 = 1.0 - smoothstep(0.006, 0.022, abs(vY - uSplit - plume));
        float bandEdge2 = 1.0 - smoothstep(0.006, 0.022, abs(vY - uSplitMid + plume));
        col = mix(col, mix(col, vec3(1.0, 0.98, 0.92), 0.38), bandEdge1 * 0.38 + bandEdge2 * 0.38);
        col += vec3(0.055, 0.065, 0.070) * ribbonHighlight * (0.35 + smoothstep(0.25, 0.95, vY));
        // Thick viscous golden honey coils hugging the lower glass
        float ribbon = sin(vAngle * 3.0 + vY * 16.0 - uTime * 0.9);
        float honeyBase = 1.0 - smoothstep(0.0, 0.38, vY);
        col = mix(col, uHoneyColor, uHoney * (smoothstep(0.55, 0.98, ribbon) * 0.65 + honeyBase * 0.45) * (1.0 - vY * 0.7));
        // Tiny glistening fruit pulp & berry flecks when muddled
        float fleck = sin(vAngle * 19.0 + vY * 47.0) * sin(vAngle * 13.0 - vY * 31.0);
        col = mix(col, uPulpColor * 0.78, uPulp * smoothstep(0.68, 0.96, fleck) * (1.0 - band1) * 0.55);
        float foamBand = max(vCap, smoothstep(1.0 - max(0.001,0.18 * uFoam), 1.0, vY));
        col = mix(col, uFoamColor, clamp(uFoam * 1.45, 0.0, 1.0) * foamBand);
        float radius = length(vDisk);
        float impact = length(vDisk - vec2(0.56,0.0));
        float wave = sin(impact*33.0 - uTime*14.0) * exp(-impact*2.0) * uFlow;
        float edge = smoothstep(0.89,1.0,radius);
        col += vCap * (0.19*edge + 0.11*wave);
        col += vCap * (1.0-smoothstep(0.0,0.035,abs(radius-0.945))) * 0.21;
        float seedCell = sin(vAngle*61.0 + 6.0*sin(vY*65.0)) * cos(vY*103.0 + swirl*8.0);
        col = mix(col, uPulpColor * 0.41, uPulp * smoothstep(0.69,0.9,seedCell) * (1.0-smoothstep(0.0,uSplit+0.1,vY)));
        float gleam = smoothstep(0.96, 1.0, cos(vAngle * 2.0 - 1.75));
        float reflection = gleam * (0.055 + 0.12 * smoothstep(0.28, 0.95, vY));
        col += (1.0 - vCap) * reflection * vec3(1.0, 0.96, 0.87);
        diffuseColor.rgb = max(col,vec3(0.0));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec2 undulation = vec2(cos(vDisk.x*14.0+uTime*2.1),sin(vDisk.y*11.0-uTime));
        normal = normalize(normal + vCap * vec3(undulation*(0.038+0.09*uFlow)+vDisk*(edge*0.35+wave*0.42),0.0));`,
      )
  }
  material.customProgramCacheKey = () => 'cafe-drink-column-v3'
  return { material, uniforms }
}

let meshTexture: THREE.CanvasTexture | null = null
/** Fine wire mesh for the sieve and infuser, drawn once. */
function sieveMesh() {
  if (meshTexture) return meshTexture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 128, 128)
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 1.4
  for (let i = 0; i <= 128; i += 6) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke()
  }
  meshTexture = new THREE.CanvasTexture(canvas)
  meshTexture.wrapS = meshTexture.wrapT = THREE.RepeatWrapping
  meshTexture.repeat.set(3, 3)
  return meshTexture
}

// ── Geometry ────────────────────────────────────────────────────────────────

const FRUIT_KINDS: FruitKind[] = ['strawberry', 'blueberry', 'peach', 'mango', 'watermelon', 'banana']

/** Whole-fruit scale on the chopping board (grocer produce models are bin-sized; watermelon uses culinaryCraft wedge). */
const chopWholeScale = (kind: FruitKind) => ({
  strawberry: 0.42,
  blueberry: 0.56,
  peach: 0.38,
  mango: 0.38,
  watermelon: 1.05,
  banana: 0.26,
})[kind]

/** Cut-slice scale on the chopping board (culinaryCraft slice geometries are already ~0.13 radius). */
const chopSliceScale = (kind: FruitKind) => ({
  strawberry: 0.72,
  blueberry: 0.76,
  peach: 0.74,
  mango: 0.76,
  watermelon: 0.68,
  banana: 0.68,
})[kind]

/** An upright Santoku/chef's knife blade lying along -Z: heel at z=0, spine at +Y, cutting edge at -Y. */
function createChefBlade(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  // x = forward distance from heel (0..0.27), y = vertical height (-0.052..+0.012)
  shape.moveTo(0, 0.012)
  shape.lineTo(0.20, 0.011)
  shape.quadraticCurveTo(0.255, 0.004, 0.275, -0.026) // Santoku sheepsfoot tip
  shape.quadraticCurveTo(0.21, -0.046, 0.08, -0.052)  // Gentle belly curve
  shape.lineTo(0, -0.052)                             // Heel
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.004,
    bevelEnabled: true,
    bevelSize: 0.0014,
    bevelThickness: 0.0014,
    bevelSegments: 2,
    curveSegments: 16,
  })
  geo.translate(0, 0, -0.002)
  // Rotate +90° around Y so +X maps to -Z (forward), +Y stays upright, and Z (thickness) maps to X
  geo.rotateY(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

/** Swaps the grocer's 3D produce into a slot only when its fruit changes. */
function showFruit(slot: THREE.Group, kind: FruitKind, models: Record<FruitKind, THREE.Group>) {
  if (slot.userData.kind === kind) return
  slot.clear()
  slot.add(models[kind].clone())
  slot.userData.kind = kind
}

function showChopSlice(
  slot: THREE.Group,
  kind: FruitKind,
  geometries: Record<FruitKind, THREE.BufferGeometry>,
  materials: Record<FruitKind, THREE.MeshStandardMaterial>,
) {
  if (slot.userData.sliceKind === kind) return
  slot.clear()
  const piece = new THREE.Mesh(geometries[kind], materials[kind])
  piece.castShadow = true
  piece.receiveShadow = true
  slot.add(piece)
  slot.userData.sliceKind = kind
}

function showBoardFruit(
  slot: THREE.Group,
  kind: FruitKind,
  models: Record<FruitKind, THREE.Group>,
  geometries: Record<FruitKind, THREE.BufferGeometry>,
  materials: Record<FruitKind, THREE.MeshStandardMaterial>,
) {
  if (slot.userData.boardKind === kind) return
  slot.clear()
  if (kind === 'watermelon') {
    const wedge = new THREE.Mesh(geometries.watermelon, materials.watermelon)
    wedge.rotation.set(-0.18, 0.28, -0.12)
    wedge.castShadow = true
    wedge.receiveShadow = true
    slot.add(wedge)
  } else {
    slot.add(models[kind].clone())
  }
  slot.userData.boardKind = kind
}

function useVesselGeometry() {
  return useMemo(() => ({
    glass: lathe(p => {
      p.moveTo(0, 0)
      p.lineTo(0.38, 0)
      p.quadraticCurveTo(0.405, 0, 0.405, 0.03)
      p.lineTo(0.48, 1.48)
      p.quadraticCurveTo(0.482, 1.5, 0.466, 1.5)
      p.lineTo(0.456, 1.5)
      p.lineTo(0.376, 0.1)
      p.lineTo(0, 0.1)
    }, 64, 4),
    cup: lathe(p => {
      p.moveTo(0, 0)
      p.lineTo(0.34, 0)
      p.quadraticCurveTo(0.372, 0, 0.372, 0.03)
      p.lineTo(0.378, 0.06)
      p.lineTo(0.472, 0.93)
      p.quadraticCurveTo(0.474, 0.952, 0.452, 0.952)
      p.lineTo(0.44, 0.952)
      p.quadraticCurveTo(0.43, 0.95, 0.43, 0.93)
      p.lineTo(0.366, 0.09)
      p.lineTo(0, 0.09)
    }, 64, 4),
    column: mergeGeometries([
      new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0),
      new THREE.RingGeometry(0, 1, 72, 24).rotateX(-Math.PI/2).translate(0, 1, 0),
    ]),
    ice: createOrganicIceGeometry(),
    piece: new THREE.IcosahedronGeometry(1, 1),
    mound: createSiftedPowderConeGeometry(),
    board: new RoundedBoxGeometry(1.16, 0.075, 0.72, 4, 0.025),
    leftHand: createPovHandRigGeometries(-1, 'claw', 1.05),
    rightHand: createPovHandRigGeometries(1, 'knife', 1.05),
    wholeFruits: {
      strawberry: createFruitGeometry('strawberry', 'whole'),
      peach: createFruitGeometry('peach', 'whole'),
      mango: createFruitGeometry('mango', 'whole'),
      watermelon: createFruitGeometry('watermelon', 'whole'),
      blueberry: createFruitGeometry('blueberry', 'whole'),
      banana: createFruitGeometry('banana', 'whole'),
    } as Record<FruitKind, THREE.BufferGeometry>,
    slicedFruits: {
      strawberry: createFruitGeometry('strawberry', 'slice'),
      peach: createFruitGeometry('peach', 'slice'),
      mango: createFruitGeometry('mango', 'slice'),
      watermelon: createFruitGeometry('watermelon', 'slice'),
      blueberry: createFruitGeometry('blueberry', 'slice'),
      banana: createFruitGeometry('banana', 'slice'),
    } as Record<FruitKind, THREE.BufferGeometry>,
    stream: new THREE.CylinderGeometry(1, 0.76, 1, 18, 32, true).translate(0, -0.5, 0),
    knifeBlade: createChefBlade(),
    pitcher: lathe(p => {
      p.moveTo(0, -0.32)
      p.lineTo(0.22, -0.32)
      p.quadraticCurveTo(0.3, -0.3, 0.3, -0.18)
      p.lineTo(0.27, 0.2)
      p.quadraticCurveTo(0.24, 0.3, 0.2, 0.32)
      p.lineTo(0, 0.32)
    }, 40, 6),
  }), [])
}

// ── Pieces dropped into the drink ───────────────────────────────────────────

type Piece = { t0: number; fromX: number; spilled: boolean }

/** Rest spots on a golden-angle spiral so pieces never stack in a column. */
const spot = (i: number) => {
  const a = i * 2.39996
  const r = 0.1 + (i % 3) * 0.075
  return [Math.cos(a) * r, Math.sin(a) * r] as const
}

/** Keeps track of when each piece was dropped and whether it missed the vessel. */
function syncPieces(pieces: Piece[], count: number, prep: PrepState, now: number) {
  if (count < pieces.length) pieces.length = count
  while (pieces.length < count) {
    const aiming = currentStep(prep)?.action
    const live = aiming === 'ice' || aiming === 'fruit'
    // Pieces from a previous step (or a fresh page load) are already in place
    pieces.push({ t0: live ? now : -10, fromX: aiming === 'fruit' ? -0.66 : live ? prep.aim * 0.84 : 0, spilled: aiming === 'ice' && Math.abs(prep.aim) > 0.5 })
  }
}

// ── Station ─────────────────────────────────────────────────────────────────

const POUR_TOOL: Record<LiquidKind | 'honey', { color: string; metalness: number; roughness: number }> = {
  water: { color: '#3e3b36', metalness: 0.45, roughness: 0.45 },
  milk: { color: '#f6f2ea', metalness: 0, roughness: 0.35 },
  tea: { color: '#a95c35', metalness: 0, roughness: 0.5 },
  matcha: { color: '#d9e2bf', metalness: 0, roughness: 0.4 },
  honey: { color: '#e1a23a', metalness: 0.05, roughness: 0.25 },
}

function toolWanted(prep: PrepState, active: boolean, actions: PrepActionKind[]) {
  const step = active ? currentStep(prep) : null
  return !!step && actions.includes(step.action)
}

/**
 * Glass and cup vessels with their layered drink, plus every utensil and effect that is not the
 * whisk: sieve and falling powder, pitchers and their streams, honey, infuser, muddler, tongs,
 * ice and fruit.
 */
export function PrepStation({ prep, active }: { prep: PrepState; active: boolean }) {
  const geo = useVesselGeometry()
  // Single pieces of the grocer's 3D produce, built once and cloned into slots as the drink needs them
  const produceModels = useMemo(() => {
    const models = {} as Record<FruitKind, THREE.Group>
    for (const kind of FRUIT_KINDS) models[kind] = createProduce(kind as ProduceId, true)
    return models
  }, [])
  const fruitSliceMaterials = useMemo(() => {
    const materials = {} as Record<FruitKind, THREE.MeshStandardMaterial>
    for (const kind of FRUIT_KINDS) {
      materials[kind] = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: kind === 'blueberry' ? 0.48 : 0.38,
        metalness: 0,
      })
    }
    return materials
  }, [])
  const fruitSlots = useMemo(() => Array.from({ length: MAX_FRUIT }, () => new THREE.Group()), [])
  const chopSlots = useMemo(() => Array.from({ length: 4 }, () => new THREE.Group()), [])
  const chopBoardFruit = useMemo(() => new THREE.Group(), [])
  const column = useMemo(createColumnMaterial, [])
  const glassMaterial = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      color: '#f4fbff',
      transparent: true,
      opacity: 0.14,
      roughness: 0.12,
      metalness: 0,
      transmission: 0.72,
      thickness: 0.055,
      ior: 1.46,
      attenuationColor: new THREE.Color('#dff3ef'),
      attenuationDistance: 0.9,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      specularIntensity: 1.35,
      envMapIntensity: 2.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    [],
  )
  const frostMaterial = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      color: '#edf8f4',
      transparent: true,
      opacity: 0,
      roughness: 0.48,
      metalness: 0,
      transmission: 0.38,
      thickness: 0.025,
      ior: 1.38,
      clearcoat: 0.35,
      clearcoatRoughness: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    [],
  )
  const iceMaterial = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      color: '#d2f2fb',
      transparent: true,
      opacity: 0.78,
      roughness: 0.16,
      metalness: 0.03,
      transmission: 0.08,
      thickness: 0.12,
      ior: 1.33,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      specularIntensity: 1.45,
      envMapIntensity: 2.8,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    }),
    [],
  )
  const cupMaterial = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      color: '#f2eadb',
      roughness: 0.28,
      metalness: 0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.12,
      specularIntensity: 0.72,
      envMapIntensity: 1.15,
    }),
    [],
  )
  const handMaterials = useMemo(() => createPovHandMaterials(false), [])
  const leafMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#4d7a2d', roughness: 0.55, side: THREE.DoubleSide }),
    [],
  )
  const streamTime = useMemo(() => ({ value: 0 }), [])
  const streamMaterial = useMemo(() => {
    const material = new THREE.MeshPhysicalMaterial({
      transparent: true, depthWrite: false, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06,
    })
    material.onBeforeCompile = shader => {
      shader.uniforms.uPourTime = streamTime
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPourTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float travel = -position.y;
          transformed.xz *= 1.0 + 0.095*sin(travel*21.0-uPourTime*17.0);
          transformed.x += sin(travel*7.0-uPourTime*5.0)*travel*0.28 - sqrt(max(0.0,travel))*1.45;`)
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float rim = 1.0-abs(dot(normalize(vNormal),normalize(vViewPosition)));
        diffuseColor.rgb += vec3(0.45)*rim*rim;
        diffuseColor.a = mix(diffuseColor.a,1.0,rim*rim);`)
    }
    return material
  }, [streamTime])
  const toolMaterial = useMemo(() => new THREE.MeshStandardMaterial(), [])
  const grainMaterial = useMemo(
    () => new THREE.PointsMaterial({ color: '#86b142', size: 0.035, transparent: true, depthWrite: false }),
    [],
  )
  const grainGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POWDER_GRAINS * 3), 3))
    return geometry
  }, [])
  const grainSeeds = useMemo(() => Array.from({ length: POWDER_GRAINS }, () => [Math.random(), Math.random() * Math.PI * 2, Math.sqrt(Math.random()) * 0.3]), [])

  const vesselGroup = useRef<THREE.Group>(null)
  const glass = useRef<THREE.Mesh>(null)
  const frostShell = useRef<THREE.Mesh>(null)
  const liquidRim = useRef<THREE.Mesh>(null)
  const cup = useRef<THREE.Mesh>(null)
  const liquid = useRef<THREE.Mesh>(null)
  const mound = useRef<THREE.Mesh>(null)
  const ice = useRef<THREE.InstancedMesh>(null)
  const spilledIce = useRef<THREE.InstancedMesh>(null)
  const fruit = useRef<THREE.Group>(null)
  const steam = useRef<THREE.Group>(null)
  const leaves = useRef<THREE.Group>(null)
  const sieve = useRef<THREE.Group>(null)
  const sievePile = useRef<THREE.Mesh>(null)
  const grains = useRef<THREE.Points>(null)
  const pourTool = useRef<THREE.Group>(null)
  const spout = useRef<THREE.Group>(null)
  const stream = useRef<THREE.Mesh>(null)
  const infuser = useRef<THREE.Group>(null)
  const muddler = useRef<THREE.Group>(null)
  const tongs = useRef<THREE.Group>(null)
  const tongsPiece = useRef<THREE.Mesh>(null)
  const chopStation = useRef<THREE.Group>(null)
  const chopLeftHand = useRef<THREE.Group>(null)
  const chopKnifeHand = useRef<THREE.Group>(null)
  const chopSlices = useRef<THREE.Group>(null)
  const chopDrops = useRef<THREE.Group>(null)

  const state = useRef({
    ice: [] as Piece[],
    fruit: [] as Piece[],
    sieve: 0, pour: 0, infuser: 0, muddler: 0, tongs: 0, chop: 0, tilt: 0, stream: 0,
  })

  useFrame((frame, rawDt) => {
    const dt = Math.min(rawDt, 0.15)
    const t = frame.clock.elapsedTime
    const now = nowSeconds()
    const s = state.current
    const drink = currentDrink(prep)
    const vessel = prep.recipe.vessel
    const spec = VESSELS[vessel]
    const step = active ? currentStep(prep) : null
    const surface = liquidSurface(vessel, drink.fill)
    const top = spec.height

    vesselOffset(drink, scratch.offset)
    if (vesselGroup.current) carryVessel(vesselGroup.current, prep, scratch.offset)
    if (glass.current) glass.current.visible = vessel === 'glass'
    if (cup.current) cup.current.visible = vessel === 'cup'

    // Layered drink in a glass or cup (the chawan has its own surface shader)
    if (liquid.current) {
      liquid.current.visible = vessel !== 'bowl' && drink.fill > 0.01
      const u = column.uniforms
      const ease = approach(6, dt)
      u.uTop.value.lerp(scratch.color.set(drink.top), ease)
      u.uMid.value.lerp(scratch.color.set(drink.mid), ease)
      u.uBottom.value.lerp(scratch.color.set(drink.bottom), ease)
      u.uFoamColor.value.set(drink.foamColor)
      u.uSplit.value = THREE.MathUtils.damp(u.uSplit.value, drink.split, 6, dt)
      u.uSplitMid.value = THREE.MathUtils.damp(u.uSplitMid.value, drink.splitMid, 6, dt)
      const froth = drink.ice && drink.fill > 0.7 ? 0.16 : 0
      u.uFoam.value = THREE.MathUtils.damp(u.uFoam.value, Math.max(froth, drink.foam), 5, dt)
      u.uHoney.value = THREE.MathUtils.damp(u.uHoney.value, drink.honey * (drink.fill > 0.08 ? 1 : 0), 3, dt)
      u.uPulp.value = THREE.MathUtils.damp(u.uPulp.value, drink.pulp, 4, dt)
      u.uPulpColor.value.set(drink.pulpColor)
      u.uTime.value = t
      u.uFlow.value = THREE.MathUtils.damp(u.uFlow.value, s.stream, 5, dt)
      const clearTea = prep.recipe.steps.some(s => s.liquid === 'tea' || s.liquid === 'water')
      column.material.opacity = clearTea ? 0.72 : drink.pulp ? 0.89 : 0.95
      u.uRB.value = spec.rBottom - 0.008
      u.uRT.value = liquidRadius(vessel, drink.fill) - 0.008
      u.uH.value = Math.max(0.001, surface - spec.floor)
      liquid.current.position.y = spec.floor
    }

    // Frosted cold glass, clear hot glass: both retain a crisp physical rim.
    const frosted = !prep.recipe.hot && drink.ice > 0 && vessel === 'glass'
    glassMaterial.roughness = frosted ? 0.24 : prep.recipe.hot ? 0.025 : 0.08
    glassMaterial.opacity = frosted ? 0.18 : 0.10
    glassMaterial.transmission = frosted ? 0.58 : 0.78
    glassMaterial.thickness = frosted ? 0.075 : 0.035
    if (frostShell.current) {
      frostShell.current.visible = frosted
      frostMaterial.opacity = frosted ? 0.11 : 0
    }
    if (liquidRim.current) {
      const rimRadius = liquidRadius(vessel, drink.fill)
      liquidRim.current.visible = vessel !== 'bowl' && drink.fill > 0.03
      liquidRim.current.position.y = surface + 0.012
      liquidRim.current.scale.setScalar(rimRadius / 0.39)
    }
    if (steam.current) {
      steam.current.visible = prep.recipe.hot && drink.fill > 0.05
      steam.current.children.forEach((wisp, i) => {
        const p = (t * 0.48 + i * 0.27) % 1
        wisp.position.set(Math.sin(i * 5 + p * 5) * 0.13, surface + p * 0.83, Math.cos(i) * 0.11)
        wisp.scale.set(0.04 + p * 0.12, 0.21, 0.06).multiplyScalar(Math.sin(p * Math.PI))
      })
    }

    // Unfurling curled green tea leaves drifting gently inside steeping hot teas
    if (leaves.current) {
      leaves.current.visible = vessel !== 'bowl' && drink.steepLeaves > 0.05 && drink.fill > 0.1
      if (leaves.current.visible) {
        leaves.current.children.forEach((child, idx) => {
          const angle = t * (0.35 + idx * 0.07) + idx * 1.4
          const y = spec.floor + 0.08 + ((idx % 3) * 0.16 + Math.sin(t * 0.9 + idx) * 0.04) * Math.min(1, drink.fill)
          const [lx, lz] = clampInsideVessel(vessel, Math.cos(angle) * 0.18, Math.sin(angle) * 0.18, y, 0.06)
          child.position.set(lx, Math.min(surface - 0.05, y), lz)
          child.rotation.set(Math.sin(t + idx) * 0.5, angle, Math.cos(t * 0.8 + idx) * 0.4)
          const unfurl = 0.65 + drink.steepLeaves * 0.55
          child.scale.set(unfurl, 0.35, unfurl * 1.35)
        })
      }
    }

    // Sifted matcha visibly builds capacity as a lush velvety cone inside the bowl/cup
    if (mound.current) {
      const amount = drink.powder
      mound.current.visible = amount > 0.01
      const maxR = Math.min(0.42, spec.rBottom * 1.18)
      const r = maxR * Math.sqrt(amount)
      const h = (vessel === 'bowl' ? 0.34 : 0.24) * amount
      mound.current.scale.set(r, h, r)
      mound.current.position.y = drink.fill > 0.01 ? surface - h * 0.35 : spec.floor - 0.005
    }

    // Ice and fruit fall from the tongs; misses tumble onto the counter
    syncPieces(s.ice, Math.min(MAX_ICE, Math.floor(drink.ice + 1e-3)), prep, now)
    const fruitPieces: { color: string; kind: FruitKind }[] = []
    drink.fruit.forEach(group => {
      for (let i = 0; i < Math.floor(group.count + 1e-3); i++) fruitPieces.push({ color: group.color, kind: group.kind })
    })
    syncPieces(s.fruit, Math.min(MAX_FRUIT, fruitPieces.length), prep, now)
    const dropY = top + 0.75

    if (ice.current || spilledIce.current) {
      for (let i = 0; i < MAX_ICE; i++) {
        const piece = s.ice[i]
        const inCup = !!piece && !piece.spilled
        const onTable = !!piece && piece.spilled

        if (ice.current) {
          if (!inCup) {
            scratch.dummy.scale.setScalar(0)
          } else {
            const [rx, rz] = spot(i + 3)
            const stack = spec.floor + 0.1 + Math.floor(i / 3) * 0.165
            const floatY = drink.fill > 0.05 ? surface - 0.015 - Math.floor(i / 3) * 0.145 + Math.sin(t * 1.8 + i) * 0.012 : stack
            const restY = Math.min(top - 0.13, Math.max(stack, floatY))
            const [cx, cz] = clampInsideVessel(vessel, rx, rz, restY, 0.095)
            const visibleZ = cz + (vessel === 'glass' ? 0.12 : 0.025)
            const k = Math.min(1, (now - piece.t0) / FALL_TIME)
            scratch.dummy.position.set(
              THREE.MathUtils.lerp(piece.fromX, cx, k),
              THREE.MathUtils.lerp(dropY, restY, k * k),
              THREE.MathUtils.lerp(0, visibleZ, k),
            )
            const drift = drink.fill > 0.05 ? 0.12 * Math.sin(t * 1.3 + i) : 0
            scratch.dummy.rotation.set(i * 0.7 + (1 - k) * 3 + drift, i * 1.3 + drift, i * 0.4)
            scratch.dummy.scale.set(
              0.68 + ((i * 37) % 10) * 0.014,
              0.65 + ((i * 53) % 10) * 0.015,
              0.68 + ((i * 19) % 10) * 0.014,
            )
          }
          scratch.dummy.updateMatrix()
          ice.current.setMatrixAt(i, scratch.dummy.matrix)
        }

        if (spilledIce.current) {
          if (!onTable) {
            scratch.dummy.scale.setScalar(0)
          } else {
            // Spilled ice stays anchored on the wooden counter even when the customer lifts the cup!
            const restY = -0.05 + 0.095
            const cx = piece.fromX * 1.35 + ((i % 3) - 1) * 0.05
            const cz = 0.35 + (i % 2) * 0.06
            const k = Math.min(1, (now - piece.t0) / FALL_TIME)
            scratch.dummy.position.set(
              THREE.MathUtils.lerp(piece.fromX, cx, k),
              THREE.MathUtils.lerp(dropY, restY, k * k),
              THREE.MathUtils.lerp(0, cz, k),
            )
            scratch.dummy.rotation.set(i * 0.7 + (1 - k) * 3, i * 1.3, i * 0.4)
            scratch.dummy.scale.set(
              0.9 + ((i * 37) % 10) * 0.024,
              0.88 + ((i * 53) % 10) * 0.025,
              0.9 + ((i * 19) % 10) * 0.024,
            )
          }
          scratch.dummy.updateMatrix()
          spilledIce.current.setMatrixAt(i, scratch.dummy.matrix)
        }
      }
      if (ice.current) ice.current.instanceMatrix.needsUpdate = true
      if (spilledIce.current) spilledIce.current.instanceMatrix.needsUpdate = true
    }

    if (fruit.current) {
      for (let i = 0; i < MAX_FRUIT; i++) {
        const mesh = fruit.current.children[i] as THREE.Group
        const piece = s.fruit[i]
        const info = fruitPieces[i]
        if (!piece || !info) {
          mesh.visible = false
        } else {
          mesh.visible = true
          showChopSlice(mesh, info.kind, geo.slicedFruits, fruitSliceMaterials)
          const [rx, rz] = spot(i)
          const garnish = vessel === 'glass' && drink.fill > 0.7 && i === fruitPieces.length - 1
          const restY = garnish ? surface + 0.045 : spec.floor + 0.14 + Math.floor(i / 4) * 0.075
          const crush = piece.spilled ? 0 : drink.crushed
          const pieceRadius = 0.095 * (1 + crush * 0.25)
          const [cx, cz] = garnish ? [0.24, 0.12]
            : clampInsideVessel(vessel, rx * (vessel === 'bowl' ? 0.8 : 1), rz, restY, pieceRadius)
          const visibleZ = cz + (vessel === 'glass' ? 0.08 : 0.02)
          const k = Math.min(1, (now - piece.t0) / FALL_TIME)
          scratch.dummy.position.set(
            THREE.MathUtils.lerp(piece.fromX, cx, k),
            THREE.MathUtils.lerp(0.17, restY, k) + Math.sin(k * Math.PI) * (top + 0.37) - crush * 0.025,
            THREE.MathUtils.lerp(0, visibleZ, k),
          )
          if (garnish) scratch.dummy.rotation.set(-0.5, -0.3, -0.55)
          else scratch.dummy.rotation.set(i * 0.9, i * 1.7, (1 - k) * 2)
          const wobble = 0.58 + ((i * 29) % 7) * 0.018
          scratch.dummy.scale.set(
            wobble * (1 + crush * 0.28),
            wobble * (1 - crush * 0.55),
            wobble * (1 + crush * 0.28),
          )
          if (garnish) scratch.dummy.scale.setScalar(0.72)
          if (garnish) mesh.position.lerp(scratch.dummy.position, approach(8, dt))
          else mesh.position.copy(scratch.dummy.position)
          mesh.rotation.copy(scratch.dummy.rotation)
          mesh.scale.copy(scratch.dummy.scale)
        }
      }
    }

    // Tools glide down into place for their step and back up out of frame afterwards
    const place = (group: THREE.Group | null, key: 'sieve' | 'pour' | 'infuser' | 'muddler' | 'tongs' | 'chop', wanted: boolean, y: number) => {
      s[key] = THREE.MathUtils.damp(s[key], wanted ? 1 : 0, 5, dt)
      if (!group) return 0
      const k = smooth(s[key])
      group.visible = s[key] > 0.01
      group.position.y = THREE.MathUtils.lerp(PARKED_Y, y, k)
      return k
    }

    const siftK = place(sieve.current, 'sieve', toolWanted(prep, active, ['sift']), top + 0.55)
    if (sieve.current) sieve.current.position.x = Math.sin(t * 46) * 0.03 * prep.flow
    if (sievePile.current) {
      const left = step?.action === 'sift' ? 1 - Math.min(1, prep.progress) : 0
      sievePile.current.visible = left > 0.02
      sievePile.current.scale.set(0.22, 0.09 * left + 0.01, 0.22)
    }
    if (grains.current) {
      const pouring = siftK > 0.9 && prep.flow > 0
      grainMaterial.opacity = THREE.MathUtils.damp(grainMaterial.opacity, pouring ? 1 : 0, 8, dt)
      grains.current.visible = grainMaterial.opacity > 0.02
      const from = top + 0.5
      const to = drink.fill > 0.01 ? surface : spec.floor
      const positions = grainGeometry.attributes.position as THREE.BufferAttribute
      grainSeeds.forEach(([seed, angle, radius], i) => {
        const fall = (t * 1.7 + seed) % 1
        positions.setXYZ(i, Math.cos(angle) * radius * (1 - fall * 0.4), from - fall * (from - to), Math.sin(angle) * radius * (1 - fall * 0.4))
      })
      positions.needsUpdate = true
    }

    const pourStep = step && (step.action === 'pour' || step.action === 'honey') ? step : null
    if (pourStep) {
      const tool = POUR_TOOL[pourStep.action === 'honey' ? 'honey' : pourStep.liquid ?? 'water']
      toolMaterial.color.set(pourStep.liquid === 'water' && !prep.recipe.hot ? '#d7eef2' : tool.color)
      toolMaterial.metalness = tool.metalness
      toolMaterial.roughness = tool.roughness
      const water = pourStep.liquid === 'water'
      streamMaterial.color.set(water ? '#b5e9fc' : pourStep.action === 'honey' ? '#e8a62a' : pourStep.color ?? '#ffffff')
      streamMaterial.opacity = water ? 0.42 : pourStep.liquid === 'milk' ? 0.98 : 0.86
      streamMaterial.roughness = water ? 0.025 : pourStep.action === 'honey' ? 0.08 : 0.15
      streamMaterial.emissive.set(pourStep.action === 'honey' ? '#8c4e06' : '#000000')
      streamMaterial.emissiveIntensity = pourStep.action === 'honey' ? 0.22 : 0
    }
    // Keep pour tool well above tall glass rims to prevent clipping
    place(pourTool.current, 'pour', !!pourStep, top + 0.72)
    s.tilt = THREE.MathUtils.damp(s.tilt, prep.flow > 0 && pourStep ? 1 : 0, 9, dt)
    if (pourTool.current) pourTool.current.rotation.z = s.tilt * 1.05
    s.stream = THREE.MathUtils.damp(s.stream, prep.flow > 0 && pourStep && s.tilt > 0.7 ? 1 : 0, 14, dt)
    if (stream.current && spout.current && vesselGroup.current) {
      streamTime.value += dt * (pourStep?.action === 'honey' ? 0.32 : 1)
      stream.current.visible = s.stream > 0.02
      spout.current.getWorldPosition(scratch.spout)
      vesselGroup.current.worldToLocal(scratch.spout)
      const end = (drink.fill > 0.01 ? surface : spec.floor) - 0.02
      const length = Math.max(0.05, scratch.spout.y - end)
      const isHoney = pourStep?.action === 'honey'
      const width = (isHoney ? 0.028 : 0.04) * s.stream
      const wobble = 1 + Math.sin(t * (isHoney ? 14 : 30)) * (isHoney ? 0.16 : 0.08)
      stream.current.position.copy(scratch.spout)
      stream.current.scale.set(width * wobble, length, width * wobble)
    }

    const steeping = toolWanted(prep, active, ['steep'])
    const infuserK = place(infuser.current, 'infuser', steeping, surface + 0.3)
    if (infuser.current && infuserK > 0.95) {
      infuser.current.position.y = surface + 0.3 - 0.34 * prep.flow + Math.sin(t * 3) * 0.02
    }

    // Clamp muddler bottom travel safely above spec.floor so it never clips through the glass base
    const muddleK = place(muddler.current, 'muddler', toolWanted(prep, active, ['muddle']), top + 0.18)
    if (muddler.current && muddleK > 0.95) {
      const press = Math.exp(-(now - prep.beat) * 7)
      muddler.current.position.y = THREE.MathUtils.lerp(top + 0.18, spec.floor + 0.12, press)
      muddler.current.rotation.y = t * 0.6
    }

    const dropping = toolWanted(prep, active, ['ice'])
    place(tongs.current, 'tongs', dropping, dropY + 0.12)
    if (tongs.current) tongs.current.position.x = prep.aim * 0.84
    if (tongsPiece.current) {
      tongsPiece.current.visible = now - prep.beat > 0.28
      const material = tongsPiece.current.material as THREE.MeshStandardMaterial
      material.color.set(step?.action === 'fruit' ? step.color ?? '#e04a5c' : '#e8f6ff')
    }

    // Cinema-grade 3D fruit-chopping station: beveled wood board, barista body/arms/fingers, forged knife, authentic fruits & juice droplets
    const chopping = toolWanted(prep, active, ['fruit'])
    const chopK = place(chopStation.current, 'chop', chopping, 0.01)
    if (chopStation.current && chopK > 0.01) {
      const cutElapsed = now - prep.beat
      const cutPulse = Math.sin(Math.min(1, Math.max(0, cutElapsed / 0.21)) * Math.PI)
      const fruitKind: FruitKind = step?.fruit ?? 'strawberry'
      showBoardFruit(chopBoardFruit, fruitKind, produceModels, geo.wholeFruits, fruitSliceMaterials)
      if (chopLeftHand.current) {
        // Left claw-grip hand steadies the fruit from the left; forearm angles back toward left shoulder
        chopLeftHand.current.position.set(-0.22 - prep.progress * 0.05, 0.145 + cutPulse * 0.006, 0.08)
        chopLeftHand.current.rotation.set(0.08, -0.22, -0.04)
      }
      if (chopKnifeHand.current) {
        // Right hand grips the knife from the right; forearm angles back toward right shoulder (never crossing)
        chopKnifeHand.current.position.set(0.06 + prep.aim * 0.09, 0.25 - cutPulse * 0.12, 0.14)
        chopKnifeHand.current.rotation.set(-0.06 + cutPulse * 0.22, 0.18, 0.04)
      }
      // The whole fruit shrinks as it is cut; each completed cut lands a bite-sized slice beside the blade
      chopBoardFruit.scale.setScalar(chopWholeScale(fruitKind) * Math.max(0.58, 1 - prep.progress * 0.36))
      chopBoardFruit.rotation.set(0, prep.progress * 0.35, 0)
      const cut = Math.floor(prep.progress * (step?.count ?? 4) + 0.01)
      chopSlots.forEach((slot, idx) => {
        showChopSlice(slot, fruitKind, geo.slicedFruits, fruitSliceMaterials)
        const flying = idx === cut - 1 && cutElapsed < 0.42
        const landed = idx < cut - (flying ? 1 : 0)
        slot.visible = landed || flying
        const jump = flying ? Math.min(1, Math.max(0, (cutElapsed - 0.09) / 0.33)) : 1
        slot.position.set(0.11 + idx * 0.075 + jump * 0.03, 0.115 + Math.sin(jump * Math.PI) * 0.09, -0.02 + (idx % 2 ? 0.045 : -0.035))
        slot.rotation.set(0.25, idx * 0.8, 0.15)
        slot.scale.setScalar(chopSliceScale(fruitKind))
      })
      if (chopDrops.current) {
        const showDrops = cutElapsed >= 0.09 && cutElapsed < 0.43
        chopDrops.current.visible = showDrops
        if (showDrops) {
          const p = (cutElapsed - 0.09) / 0.34
          chopDrops.current.children.forEach((child, idx) => {
            const a = (idx / 6) * Math.PI * 2 + 0.4
            const spd = 0.16 + (idx % 3) * 0.07
            child.position.set(
              0.04 + Math.cos(a) * spd * p,
              0.11 + Math.sin(p * Math.PI) * 0.18,
              Math.sin(a) * spd * p,
            )
            child.scale.setScalar((1 - p) * 0.9)
            const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial
            mat.color.set(step?.color ?? '#e04a5c')
          })
        }
      }
    }
  })

  const metal = <meshStandardMaterial color="#cfc8bb" metalness={0.75} roughness={0.32} />

  return (
    <group>
      {/* Spilled counter ice anchored to the wooden table so it never lifts with the customer's cup */}
      <group position={STATION}>
        <instancedMesh ref={spilledIce} args={[geo.ice, iceMaterial, MAX_ICE]} frustumCulled={false} renderOrder={2} />
      </group>

      <group ref={vesselGroup} position={STATION}>
      <mesh ref={liquid} geometry={geo.column} material={column.material} renderOrder={1} />
      <mesh ref={glass} geometry={geo.glass} material={glassMaterial} renderOrder={3} castShadow>
        {/* A bright lip where the light catches the rim makes the glass read as glass */}
        <mesh position={[0, 1.495, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={4}>
          <torusGeometry args={[0.468, 0.008, 6, 64]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.6} roughness={0.05} />
        </mesh>
      </mesh>
      <mesh ref={frostShell} geometry={geo.glass} material={frostMaterial} visible={false} renderOrder={4} />
      <mesh ref={liquidRim} rotation={[Math.PI / 2, 0, 0]} renderOrder={5} visible={false}>
        <torusGeometry args={[0.39, 0.012, 8, 64]} />
        <meshPhysicalMaterial color="#fffdf4" transparent opacity={0.82} roughness={0.08} transmission={0.3} depthWrite={false} />
      </mesh>
      <mesh ref={cup} geometry={geo.cup} material={cupMaterial} castShadow receiveShadow>
      </mesh>
      <mesh ref={mound} geometry={geo.mound} castShadow>
        <Mat role="powder" />
      </mesh>
      <instancedMesh ref={ice} args={[geo.ice, iceMaterial, MAX_ICE]} frustumCulled={false} renderOrder={12} />
      <group ref={fruit}>
        {fruitSlots.map((slot, i) => <primitive key={i} object={slot} />)}
      </group>
      <group ref={steam}>
        {[0, 1, 2, 3].map(i => <mesh key={i}>
          <sphereGeometry args={[1, 12, 10]} />
          <meshBasicMaterial color="#fff9ec" transparent opacity={0.09} depthWrite={false} />
        </mesh>)}
      </group>
      {/* Unfurling steeped tea leaves drifting inside hot green & peach tea */}
      <group ref={leaves} visible={false}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} material={leafMaterial}>
            <sphereGeometry args={[0.045, 8, 6]} />
          </mesh>
        ))}
      </group>

      {/* Sieve with a little pile of matcha that empties as it is tapped through */}
      <group ref={sieve} visible={false}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.36, 0.025, 10, 48]} />
          {metal}
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.35, 40]} />
          <meshStandardMaterial color="#bdb6a8" metalness={0.6} roughness={0.4} alphaMap={sieveMesh()} transparent side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0.72, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.025, 0.03, 0.72, 10]} />
          {metal}
        </mesh>
        <mesh ref={sievePile} geometry={geo.mound} position={[0, 0.005, 0]}>
          <Mat role="powder" />
        </mesh>
      </group>
      <points ref={grains} geometry={grainGeometry} material={grainMaterial} frustumCulled={false} visible={false} />

      {/* Pitcher, kettle or honey jar, tipped from the right so the spout pours into the vessel */}
      <group ref={pourTool} position={[0.62, PARKED_Y, 0]} visible={false}>
        <group position={[0.3, 0, 0]}>
          <mesh geometry={geo.pitcher} material={toolMaterial} castShadow />
          <mesh position={[-0.33, 0.24, 0]} rotation={[0, 0, Math.PI / 2 - 0.5]} material={toolMaterial} castShadow>
            <coneGeometry args={[0.07, 0.24, 14, 1, true]} />
          </mesh>
          <mesh position={[0.31, 0.02, 0]} material={toolMaterial} castShadow>
            <torusGeometry args={[0.15, 0.03, 8, 20, Math.PI]} />
          </mesh>
          <group ref={spout} position={[-0.44, 0.3, 0]} />
        </group>
      </group>
      <mesh ref={stream} geometry={geo.stream} material={streamMaterial} visible={false} renderOrder={2} />

      {/* Tea infuser that dunks while held */}
      <group ref={infuser} visible={false}>
        <mesh castShadow>
          <sphereGeometry args={[0.16, 20, 14]} />
          <meshStandardMaterial color="#bdb6a8" metalness={0.6} roughness={0.4} alphaMap={sieveMesh()} transparent side={THREE.DoubleSide} />
        </mesh>
        <mesh scale={0.11}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#4f6a2a" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 1.1, 6]} />
          {metal}
        </mesh>
      </group>

      {/* Wooden muddler that presses on each beat */}
      <group ref={muddler} visible={false}>
        <mesh position={[0, 0.7, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.075, 1.4, 16]} />
          <Mat role="woodDark" tex="wood" />
        </mesh>
        <mesh position={[0, 0.02, 0]} scale={[0.1, 0.07, 0.1]} castShadow>
          <sphereGeometry args={[1, 16, 10]} />
          <Mat role="woodDark" />
        </mesh>
      </group>

      {/* Bamboo tongs that sweep over the vessel; whatever they hold drops on a tap */}
      <group ref={tongs} visible={false}>
        {[-1, 1].map(side => (
          <mesh key={side} position={[side * 0.07, 0.42, 0]} rotation={[0, 0, side * 0.12]} castShadow>
            <boxGeometry args={[0.035, 0.8, 0.05]} />
            <Mat role="bamboo" />
          </mesh>
        ))}
        <mesh ref={tongsPiece} position={[0, -0.04, 0]} castShadow>
          <boxGeometry args={[0.15, 0.15, 0.15]} />
          <meshStandardMaterial color="#e8f6ff" roughness={0.2} />
        </mesh>
      </group>

      {/* Cinema-grade 3D chopping stage: beveled oak board, barista body/arms/fingers, forged Santoku knife, realistic fruits & juice droplets */}
      <group ref={chopStation} position={[-0.78, PARKED_Y, 0.28]} rotation={[0, 0.16, 0]} visible={false}>
        {/* Thick beveled honey-oak chopping board with recessed juice groove & dark walnut trim */}
        <mesh geometry={geo.board} position={[0, 0.038, 0]} castShadow receiveShadow>
          <Mat role="oak" tex="wood" />
        </mesh>
        <mesh position={[0, 0.077, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[0.28, 0.295, 4]} />
          <Mat role="woodDark" />
        </mesh>

        {/* Anatomically sculpted left barista hand + claw-grip fingers + thumb + tapered sleeve */}
        <group ref={chopLeftHand} position={[-0.22, 0.145, 0.08]} rotation={[0.08, -0.22, -0.04]} scale={0.76}>
          <mesh geometry={geo.leftHand.sleeve} material={handMaterials.sleeve} castShadow />
          <mesh geometry={geo.leftHand.cuff} material={handMaterials.cuff} castShadow />
          <mesh geometry={geo.leftHand.skin} material={handMaterials.skin} castShadow />
          <mesh geometry={geo.leftHand.nails} material={handMaterials.nail} />
        </group>

        {/* Realistic sculpted whole fruit resting on the chopping board */}
        <group position={[-0.06, 0.125, 0.0]}>
          <primitive object={chopBoardFruit} />
        </group>

        {/* Finished pieces that land beside the blade as each cut completes */}
        <group ref={chopSlices}>
          {chopSlots.map((slot, i) => <primitive key={i} object={slot} />)}
        </group>

        {/* Right barista hand + 4 curled fingers + thumb gripping a forged walnut-handle Santoku chef's knife */}
        <group ref={chopKnifeHand} position={[0.06, 0.25, 0.14]} rotation={[-0.06, 0.18, 0.04]}>
          {/* Upright forged steel Santoku blade extending forward along -Z, tilted slightly so the metallic flat catches the top-down camera */}
          <mesh geometry={geo.knifeBlade} position={[0, -0.02, 0]} rotation={[0, 0, -0.28]} castShadow>
            <meshPhysicalMaterial color="#dce4ea" metalness={0.85} roughness={0.16} clearcoat={0.9} clearcoatRoughness={0.05} envMapIntensity={1.8} />
          </mesh>
          {/* Steel bolster */}
          <mesh position={[0, -0.02, 0.008]} castShadow>
            <boxGeometry args={[0.022, 0.028, 0.018]} />
            <meshStandardMaterial color="#bcc5cd" metalness={0.82} roughness={0.22} />
          </mesh>
          {/* Walnut handle gripped inside the right hand */}
          <mesh position={[0, -0.02, 0.095]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.015, 0.019, 0.16, 16]} />
            <Mat role="woodDark" tex="wood" />
          </mesh>
          {/* Anatomically sculpted right hand gripping knife handle + tapered sleeve */}
          <group position={[0.012, 0.005, 0.095]} rotation={[0.04, 0.0, 0.06]} scale={0.76}>
            <mesh geometry={geo.rightHand.sleeve} material={handMaterials.sleeve} castShadow />
            <mesh geometry={geo.rightHand.cuff} material={handMaterials.cuff} castShadow />
            <mesh geometry={geo.rightHand.skin} material={handMaterials.skin} castShadow />
            <mesh geometry={geo.rightHand.nails} material={handMaterials.nail} />
          </group>
        </group>
      </group>
      </group>
    </group>
  )
}
