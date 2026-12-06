import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { FruitKind, LiquidKind, PrepActionKind } from '../../../cafe/recipes'
import { lathe } from './geometry'
import { Mat } from './look'
import { currentDrink, currentStep, nowSeconds, type PrepState } from './prepState'
import { STATION, VESSELS, liquidRadius, liquidSurface, vesselOffset } from './vessels'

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

/** A unit cylinder bent to the vessel's taper and banded into two layers, with foam and honey ribbons. */
function createColumnMaterial() {
  const uniforms = {
    uBottom: { value: new THREE.Color('#ffffff') },
    uTop: { value: new THREE.Color('#ffffff') },
    uSplit: { value: 1 },
    uFoam: { value: 0 },
    uFoamColor: { value: new THREE.Color('#f6f1e2') },
    uRB: { value: 0.36 },
    uRT: { value: 0.44 },
    uH: { value: 0.1 },
    uTime: { value: 0 },
    uHoney: { value: 0 },
    uHoneyColor: { value: new THREE.Color('#e8a62a') },
  }
  const material = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0 })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uRB;\nuniform float uRT;\nuniform float uH;\nvarying float vY;\nvarying float vCap;\nvarying float vAngle;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vY = position.y;
        vCap = step(0.5, normal.y);
        // atan(0, 0) at the centre of the caps is undefined, and one NaN pixel blacks out the frame through bloom
        vAngle = atan(position.z, position.x + 1e-4);
        transformed.xz *= mix(uRB, uRT, position.y);
        transformed.y *= uH;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uBottom;
        uniform vec3 uTop;
        uniform float uSplit;
        uniform float uFoam;
        uniform vec3 uFoamColor;
        uniform float uTime;
        uniform float uHoney;
        uniform vec3 uHoneyColor;
        varying float vY;
        varying float vCap;
        varying float vAngle;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float band = smoothstep(uSplit - 0.05, uSplit + 0.05, vY);
        vec3 col = mix(uBottom, uTop, band);
        // Swirls where two layers meet, and golden ribbons while honey sinks
        float swirl = sin(vAngle * 4.0 + vY * 18.0 + uTime * 0.8) * 0.5 + 0.5;
        col = mix(col, mix(uBottom, uTop, swirl), (1.0 - abs(band * 2.0 - 1.0)) * 0.6);
        float ribbon = sin(vAngle * 3.0 + vY * 12.0 - uTime * 1.3);
        col = mix(col, uHoneyColor, uHoney * smoothstep(0.7, 1.0, ribbon) * (1.0 - vY) * 0.75);
        float foamBand = max(vCap, smoothstep(1.0 - 0.16 * uFoam, 1.0, vY));
        col = mix(col, uFoamColor, clamp(uFoam * 1.4, 0.0, 1.0) * foamBand);
        diffuseColor.rgb = col;`,
      )
  }
  material.customProgramCacheKey = () => 'cafe-drink-column'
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
    column: new THREE.CylinderGeometry(1, 1, 1, 56, 1).translate(0, 0.5, 0),
    ice: new RoundedBoxGeometry(0.19, 0.19, 0.19, 2, 0.045),
    piece: new THREE.IcosahedronGeometry(1, 1),
    mound: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    stream: new THREE.CylinderGeometry(1, 0.8, 1, 12, 1, true).translate(0, -0.5, 0),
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

const FRUIT_SHAPE: Record<FruitKind, [number, number, number]> = {
  strawberry: [0.1, 0.12, 0.1],
  peach: [0.13, 0.06, 0.09],
  mango: [0.09, 0.09, 0.09],
  watermelon: [0.1, 0.1, 0.1],
  blueberry: [0.065, 0.065, 0.065],
  banana: [0.11, 0.045, 0.11],
}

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
    pieces.push({ t0: live ? now : -10, fromX: live ? prep.aim * 0.84 : 0, spilled: live && Math.abs(prep.aim) > 0.5 })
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
  const column = useMemo(createColumnMaterial, [])
  const glassMaterial = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      color: '#f7fcff', transparent: true, opacity: 0.16, roughness: 0.02, metalness: 0, clearcoat: 1,
      clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide,
    }),
    [],
  )
  const iceMaterial = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.72, roughness: 0.08, clearcoat: 1 }),
    [],
  )
  const fruitMaterial = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.45 }), [])
  const streamMaterial = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.15, transparent: true, opacity: 0.92 }), [])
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
  const cup = useRef<THREE.Mesh>(null)
  const liquid = useRef<THREE.Mesh>(null)
  const mound = useRef<THREE.Mesh>(null)
  const ice = useRef<THREE.InstancedMesh>(null)
  const fruit = useRef<THREE.InstancedMesh>(null)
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

  const state = useRef({
    ice: [] as Piece[],
    fruit: [] as Piece[],
    sieve: 0, pour: 0, infuser: 0, muddler: 0, tongs: 0, tilt: 0, stream: 0,
  })

  useFrame((frame, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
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
    vesselGroup.current?.position.copy(STATION).add(scratch.offset)
    if (glass.current) glass.current.visible = vessel === 'glass'
    if (cup.current) cup.current.visible = vessel === 'cup'

    // Layered drink in a glass or cup (the chawan has its own surface shader)
    if (liquid.current) {
      liquid.current.visible = vessel !== 'bowl' && drink.fill > 0.01
      const u = column.uniforms
      const ease = approach(6, dt)
      u.uTop.value.lerp(scratch.color.set(drink.top), ease)
      u.uBottom.value.lerp(scratch.color.set(drink.bottom), ease)
      u.uFoamColor.value.set(drink.foamColor)
      u.uSplit.value = THREE.MathUtils.damp(u.uSplit.value, drink.split, 6, dt)
      u.uFoam.value = THREE.MathUtils.damp(u.uFoam.value, drink.foam, 5, dt)
      u.uHoney.value = THREE.MathUtils.damp(u.uHoney.value, drink.honey * (drink.fill > 0.15 ? 1 : 0), 3, dt)
      u.uTime.value = t
      u.uRB.value = spec.rBottom
      u.uRT.value = liquidRadius(vessel, drink.fill)
      u.uH.value = Math.max(0.001, surface - spec.floor)
      liquid.current.position.y = spec.floor
    }

    // Sifted powder settles as a soft mound, and dissolves once liquid arrives
    if (mound.current) {
      const amount = drink.powder
      mound.current.visible = amount > 0.01
      const r = 0.24 * Math.sqrt(amount)
      mound.current.scale.set(r, r * 0.5, r)
      mound.current.position.y = drink.fill > 0.01 ? surface - r * 0.2 : spec.floor - 0.01
    }

    // Ice and fruit fall from the tongs; misses tumble onto the counter
    syncPieces(s.ice, Math.min(MAX_ICE, Math.floor(drink.ice + 1e-3)), prep, now)
    const fruitPieces: { color: string; kind: FruitKind }[] = []
    drink.fruit.forEach(group => {
      for (let i = 0; i < Math.floor(group.count + 1e-3); i++) fruitPieces.push({ color: group.color, kind: group.kind })
    })
    syncPieces(s.fruit, Math.min(MAX_FRUIT, fruitPieces.length), prep, now)
    const dropY = top + 0.75

    if (ice.current) {
      for (let i = 0; i < MAX_ICE; i++) {
        const piece = s.ice[i]
        if (!piece) {
          scratch.dummy.scale.setScalar(0)
        } else {
          const [rx, rz] = spot(i + 3)
          const stack = spec.floor + 0.1 + Math.floor(i / 3) * 0.17
          const floatY = drink.fill > 0.05 ? surface - 0.08 - Math.floor(i / 3) * 0.15 : stack
          const restY = piece.spilled ? -0.05 + 0.095 : Math.min(top - 0.12, Math.max(stack, floatY))
          const restX = piece.spilled ? piece.fromX * 1.35 : rx
          const restZ = piece.spilled ? 0.35 : rz
          const k = Math.min(1, (now - piece.t0) / FALL_TIME)
          scratch.dummy.position.set(
            THREE.MathUtils.lerp(piece.fromX, restX, k),
            THREE.MathUtils.lerp(dropY, restY, k * k),
            THREE.MathUtils.lerp(0, restZ, k),
          )
          scratch.dummy.rotation.set(i * 0.7 + (1 - k) * 3, i * 1.3, i * 0.4)
          scratch.dummy.scale.setScalar(1)
        }
        scratch.dummy.updateMatrix()
        ice.current.setMatrixAt(i, scratch.dummy.matrix)
      }
      ice.current.instanceMatrix.needsUpdate = true
    }

    if (fruit.current) {
      for (let i = 0; i < MAX_FRUIT; i++) {
        const piece = s.fruit[i]
        const info = fruitPieces[i]
        if (!piece || !info) {
          scratch.dummy.scale.setScalar(0)
        } else {
          const [rx, rz] = spot(i)
          const restY = piece.spilled ? -0.05 + 0.07 : spec.floor + 0.06 + Math.floor(i / 4) * 0.08
          const restX = piece.spilled ? piece.fromX * 1.35 : rx * (vessel === 'bowl' ? 0.8 : 1)
          const restZ = piece.spilled ? 0.4 : rz
          const k = Math.min(1, (now - piece.t0) / FALL_TIME)
          const [sx, sy, sz] = FRUIT_SHAPE[info.kind]
          const crush = piece.spilled ? 0 : drink.crushed
          scratch.dummy.position.set(
            THREE.MathUtils.lerp(piece.fromX, restX, k),
            THREE.MathUtils.lerp(dropY, restY, k * k) - crush * 0.03,
            THREE.MathUtils.lerp(0, restZ, k),
          )
          scratch.dummy.rotation.set(i * 0.9, i * 1.7, (1 - k) * 2)
          scratch.dummy.scale.set(sx * (1 + crush * 0.35), sy * (1 - crush * 0.6), sz * (1 + crush * 0.35))
          fruit.current.setColorAt(i, scratch.color.set(info.color))
        }
        scratch.dummy.updateMatrix()
        fruit.current.setMatrixAt(i, scratch.dummy.matrix)
      }
      fruit.current.instanceMatrix.needsUpdate = true
      if (fruit.current.instanceColor) fruit.current.instanceColor.needsUpdate = true
    }

    // Tools glide down into place for their step and back up out of frame afterwards
    const place = (group: THREE.Group | null, key: 'sieve' | 'pour' | 'infuser' | 'muddler' | 'tongs', wanted: boolean, y: number) => {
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
      streamMaterial.color.set(pourStep.action === 'honey' ? '#e8a62a' : pourStep.color ?? '#ffffff')
    }
    place(pourTool.current, 'pour', !!pourStep, top + 0.62)
    s.tilt = THREE.MathUtils.damp(s.tilt, prep.flow > 0 && pourStep ? 1 : 0, 9, dt)
    if (pourTool.current) pourTool.current.rotation.z = s.tilt * 1.05
    s.stream = THREE.MathUtils.damp(s.stream, prep.flow > 0 && pourStep && s.tilt > 0.7 ? 1 : 0, 14, dt)
    if (stream.current && spout.current && vesselGroup.current) {
      stream.current.visible = s.stream > 0.02
      spout.current.getWorldPosition(scratch.spout)
      vesselGroup.current.worldToLocal(scratch.spout)
      const end = (drink.fill > 0.01 ? surface : spec.floor) - 0.02
      const length = Math.max(0.05, scratch.spout.y - end)
      const width = (pourStep?.action === 'honey' ? 0.022 : 0.04) * s.stream
      const wobble = 1 + Math.sin(t * 30) * 0.08
      stream.current.position.copy(scratch.spout)
      stream.current.scale.set(width * wobble, length, width * wobble)
    }

    const steeping = toolWanted(prep, active, ['steep'])
    const infuserK = place(infuser.current, 'infuser', steeping, surface + 0.3)
    if (infuser.current && infuserK > 0.95) {
      infuser.current.position.y = surface + 0.3 - 0.34 * prep.flow + Math.sin(t * 3) * 0.02
    }

    const muddleK = place(muddler.current, 'muddler', toolWanted(prep, active, ['muddle']), top + 0.15)
    if (muddler.current && muddleK > 0.95) {
      const press = Math.exp(-(now - prep.beat) * 7)
      muddler.current.position.y = THREE.MathUtils.lerp(top + 0.15, spec.floor + 0.05, press)
      muddler.current.rotation.y = t * 0.6
    }

    const dropping = toolWanted(prep, active, ['ice', 'fruit'])
    place(tongs.current, 'tongs', dropping, dropY + 0.12)
    if (tongs.current) tongs.current.position.x = prep.aim * 0.84
    if (tongsPiece.current) {
      tongsPiece.current.visible = now - prep.beat > 0.28
      const material = tongsPiece.current.material as THREE.MeshStandardMaterial
      material.color.set(step?.action === 'fruit' ? step.color ?? '#e04a5c' : '#e8f6ff')
    }
  })

  const metal = <meshStandardMaterial color="#cfc8bb" metalness={0.75} roughness={0.32} />

  return (
    <group ref={vesselGroup} position={STATION}>
      <mesh ref={liquid} geometry={geo.column} material={column.material} renderOrder={1} />
      <mesh ref={glass} geometry={geo.glass} material={glassMaterial} renderOrder={3} castShadow>
        {/* A bright lip where the light catches the rim makes the glass read as glass */}
        <mesh position={[0, 1.495, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={4}>
          <torusGeometry args={[0.468, 0.008, 6, 64]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.6} roughness={0.05} />
        </mesh>
      </mesh>
      <mesh ref={cup} geometry={geo.cup} castShadow receiveShadow>
        <Mat role="ceramic" tex="ceramic" />
      </mesh>
      <mesh ref={mound} geometry={geo.mound} castShadow>
        <Mat role="powder" />
      </mesh>
      <instancedMesh ref={ice} args={[geo.ice, iceMaterial, MAX_ICE]} frustumCulled={false} renderOrder={2} />
      <instancedMesh ref={fruit} args={[geo.piece, fruitMaterial, MAX_FRUIT]} frustumCulled={false} castShadow />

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
    </group>
  )
}
