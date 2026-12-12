import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { lathe } from './geometry'
import { LIQUID, Mat, useLook } from './look'
import { currentDrink, currentStep, nowSeconds, type PrepState } from './prepState'
import { STATION, carryVessel, liquidRadius, liquidSurface, vesselOffset } from './vessels'

/** Base of the bowl, sitting on the mat. */
export const BOWL = STATION
const LIQUID_Y = 0.66
const LIQUID_R = 0.714
const WHISK_LENGTH = 1.23
const WHISK_REST = new THREE.Vector3(1.13, 0.05 + WHISK_LENGTH, 0.32)
const DROPS = 16

// ── Shaders ─────────────────────────────────────────────────────────────────

const NOISE = /* glsl */ `
  float mHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float mNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(mHash(i), mHash(i + vec2(1.0, 0.0)), u.x),
               mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float mFbm(vec2 p) {
    float amplitude = 0.5;
    float sum = 0.0;
    for (int i = 0; i < 4; i++) {
      sum += amplitude * mNoise(p);
      p = p * 2.03 + 11.7;
      amplitude *= 0.5;
    }
    return sum;
  }
`

/**
 * Matcha surface, injected into the standard material so it takes the same light,
 * shadows and reflections as everything else. It supplies colour, roughness and a
 * bumped normal from one height field: swirled tea, foam that spreads as uFoam rises,
 * bubbles, and ripples around the whisk.
 */
const LIQUID_GLSL = /* glsl */ `
  uniform float uTime;
  uniform float uFoam;
  uniform float uEnergy;
  uniform float uSwirl;
  uniform float uDip;
  uniform float uRadius;
  uniform vec2 uWhisk;
  uniform vec3 uDeep;
  uniform vec3 uTea;
  uniform vec3 uFroth;
  varying vec2 vDisc;
  varying vec3 vTu;
  varying vec3 vTv;

  vec3 mAlbedo;
  float mRough;
  vec2 mGrad;

  ${NOISE}

  mat2 mTurn(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  // Scattered bubbles: returns dome height, writes the bright rim of each bubble
  float mBubbles(vec2 p, float scale, float density, out float rim) {
    vec2 g = p * scale;
    vec2 cell = floor(g);
    vec2 f = fract(g);
    float dome = 0.0;
    rim = 0.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y));
        vec2 id = cell + o;
        if (mHash(id + 7.3) < 1.0 - density) continue;
        float pick = mHash(id + 3.1);
        vec2 centre = o + 0.25 + 0.5 * vec2(pick, mHash(id + 19.7));
        float radius = 0.16 + 0.2 * pick;
        float d = length(f - centre);
        float inside = 1.0 - smoothstep(radius * 0.86, radius, d);
        dome = max(dome, inside * sqrt(max(0.0, 1.0 - (d * d) / (radius * radius))));
        rim = max(rim, smoothstep(radius * 0.6, radius * 0.9, d) * (1.0 - smoothstep(radius * 0.9, radius * 1.06, d)));
      }
    }
    return dome;
  }

  float mField(vec2 q, out float cover, out float rim, out float streak) {
    float r = length(q);
    // The middle turns further than the edge, which draws the streaks into a spiral
    vec2 qs = mTurn(uSwirl * (1.15 - 0.8 * r)) * q;
    vec2 drift = vec2(uTime * 0.012, -uTime * 0.009);
    streak = mFbm(qs * 2.6 + drift);
    float fine = mFbm(qs * 8.0 - drift * 2.0);

    float seed = streak * 0.6 + fine * 0.4;
    float edge = mix(0.95, 0.05, uFoam);
    cover = smoothstep(edge, edge + 0.12, seed);

    float d = length(q - uWhisk);
    float ripple = sin(d * 30.0 - uTime * 12.0) * exp(-d * 4.0) * uEnergy;
    ripple += sin(r * 20.0 - uTime * 5.0) * 0.3 * uEnergy;
    float dent = exp(-d * d * 20.0) * uDip;

    float rimBig;
    float rimSmall;
    float big = mBubbles(qs + 3.1, 6.5, clamp(uEnergy * 0.9, 0.0, 1.0) * (1.0 - 0.6 * uFoam) + 0.1 * cover * (1.0 - uFoam), rimBig);
    float small = mBubbles(qs + 9.4, 17.0, 0.6 * cover * (1.0 - 0.7 * uFoam) + 0.15 * uEnergy, rimSmall);
    rim = max(rimBig, rimSmall * 0.7);

    float h = (streak - 0.5) * 0.012 * (1.0 - cover);
    h += cover * (0.02 + fine * 0.02);
    h += ripple * 0.006 * (1.0 - cover * 0.6);
    h -= dent * 0.03;
    h += big * 0.014 + small * 0.006;
    return h;
  }

  void matchaSurface() {
    vec2 q = vDisc / uRadius;
    float r = length(q);
    float cover;
    float rim;
    float streak;
    float h = mField(q, cover, rim, streak);

    float c2;
    float r2;
    float s2;
    float e = 0.012;
    float hx = mField(q + vec2(e, 0.0), c2, r2, s2);
    float hy = mField(q + vec2(0.0, e), c2, r2, s2);
    mGrad = vec2(hx - h, hy - h) / (e * uRadius);

    vec3 tea = mix(uDeep, uTea, smoothstep(0.3, 0.7, streak));
    tea *= mix(1.0, 0.88, smoothstep(0.5, 1.0, r));
    vec3 froth = uFroth * (0.92 + 0.08 * streak);
    vec3 colour = mix(tea, froth, cover);
    // Foam clings to the wall of the bowl
    colour = mix(colour, froth, smoothstep(0.9, 1.0, r) * (0.15 + 0.45 * uFoam));
    colour = mix(colour, vec3(1.0), rim * 0.3);

    mAlbedo = colour;
    mRough = mix(mix(0.12, 0.6, cover), 0.2, rim * 0.6);
  }
`

function createLiquidUniforms() {
  return {
    uTime: { value: 0 },
    uFoam: { value: 0 },
    uEnergy: { value: 0 },
    uSwirl: { value: 0 },
    uDip: { value: 0 },
    uRadius: { value: LIQUID_R },
    uWhisk: { value: new THREE.Vector2() },
    uDeep: { value: new THREE.Color() },
    uTea: { value: new THREE.Color() },
    uFroth: { value: new THREE.Color() },
  }
}

function createLiquidMaterial(uniforms: ReturnType<typeof createLiquidUniforms>) {
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDisc;\nvarying vec3 vTu;\nvarying vec3 vTv;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvDisc = position.xy;\nvTu = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));\nvTv = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LIQUID_GLSL}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nmatchaSurface();\ndiffuseColor.rgb = mAlbedo;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mRough;')
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize(normal - mGrad.x * vTu - mGrad.y * vTv);',
      )
  }
  material.customProgramCacheKey = () => 'cafe-matcha-liquid'
  return material
}

export function createSteamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uStrength: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        // A column that widens and drifts sideways as it rises, broken into wisps
        float lean = (mNoise(vec2(vUv.y * 2.0 - uTime * 0.25, 3.0)) - 0.5) * 0.4 * vUv.y;
        float x = vUv.x - 0.5 + lean;
        float body = mFbm(vec2(x * 3.2, vUv.y * 2.4 - uTime * 0.42));
        float detail = mFbm(vec2(x * 7.0 + 4.0, vUv.y * 5.0 - uTime * 0.7));
        float width = mix(0.14, 0.42, vUv.y);
        float column = 1.0 - smoothstep(width * 0.3, width, abs(x));
        float wisps = smoothstep(0.36, 0.7, body * 0.7 + detail * 0.3 + 0.1);
        float fade = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.4, 1.0, vUv.y));
        gl_FragColor = vec4(vec3(1.0), column * wisps * fade * uStrength * 0.5);
      }
    `,
  })
}

// ── Bamboo whisk ────────────────────────────────────────────────────────────

const OUTER_TINES = 44
const INNER_TINES = 18

/** Chasen with its origin at the tip of the tines and the handle along +Y. */
function WhiskModel() {
  const outer = useRef<THREE.InstancedMesh>(null)
  const inner = useRef<THREE.InstancedMesh>(null)

  const parts = useMemo(() => {
    const tine = (profile: [number, number][], radius: number) =>
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(profile.map(([x, y]) => new THREE.Vector3(x, y, 0))), 16, radius, 6, false)
    return {
      // Outer tines belly out and curl back in at the tip; inner ones gather into a knot.
      // They are thick enough to close up at the neck and leave only slits at the belly.
      outer: tine([[0.1, 0.74], [0.2, 0.58], [0.265, 0.36], [0.24, 0.14], [0.185, 0]], 0.0135),
      inner: tine([[0.07, 0.74], [0.11, 0.56], [0.1, 0.36], [0.05, 0.2], [0.015, 0.12]], 0.011),
      handle: lathe(p => {
        p.moveTo(0, 0.76)
        p.lineTo(0.085, 0.76)
        p.quadraticCurveTo(0.105, 0.76, 0.105, 0.78)
        p.lineTo(0.105, 1.21)
        p.quadraticCurveTo(0.105, WHISK_LENGTH, 0.085, WHISK_LENGTH)
        p.lineTo(0, WHISK_LENGTH)
      }, 32),
    }
  }, [])

  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4()
    const ring = (mesh: THREE.InstancedMesh | null, count: number, offset: number) => {
      if (!mesh) return
      for (let i = 0; i < count; i++) mesh.setMatrixAt(i, matrix.makeRotationY((i / count) * Math.PI * 2 + offset))
      mesh.instanceMatrix.needsUpdate = true
    }
    ring(outer.current, OUTER_TINES, 0)
    ring(inner.current, INNER_TINES, 0.1)
  }, [])

  return (
    <>
      <instancedMesh ref={outer} args={[parts.outer, undefined, OUTER_TINES]} frustumCulled={false} castShadow>
        <Mat role="bamboo" />
      </instancedMesh>
      <instancedMesh ref={inner} args={[parts.inner, undefined, INNER_TINES]} frustumCulled={false} castShadow>
        <Mat role="bamboo" />
      </instancedMesh>
      <mesh geometry={parts.handle} castShadow receiveShadow>
        <Mat role="bamboo" />
      </mesh>
      {[[0.748, 0.106, 0.02], [0.79, 0.109, 0.016]].map(([y, radius, tube]) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[radius, tube, 8, 28]} />
          <Mat role="thread" />
        </mesh>
      ))}
    </>
  )
}

// ── Station ─────────────────────────────────────────────────────────────────

const Q_REST = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI))
const scratch = {
  use: new THREE.Vector3(),
  offset: new THREE.Vector3(),
  lean: new THREE.Euler(),
  quat: new THREE.Quaternion(),
  dummy: new THREE.Object3D(),
  deep: new THREE.Color(),
  tea: new THREE.Color(),
  froth: new THREE.Color(),
}
const approach = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

/**
 * The chawan, its tea, the whisk, steam and splashes. Everything follows the shared prep state:
 * the level, colour and foam come from the composed drink, and the whisk strokes on each beat.
 */
export function WhiskStation({ prep, active }: { prep: PrepState; active: boolean }) {
  const look = useLook()
  const vesselGroup = useRef<THREE.Group>(null)
  const liquidMesh = useRef<THREE.Mesh>(null)
  const whiskGroup = useRef<THREE.Group>(null)
  const steam = useRef<THREE.Mesh>(null)
  const droplets = useRef<THREE.InstancedMesh>(null)

  const sim = useRef({ k: 0, x: 0, z: 0, vx: 0, vz: 0, phase: 0, energy: 0, swirl: 0, lastMiss: -10, steam: 0 })
  const drops = useMemo(
    () => Array.from({ length: DROPS }, () => ({ at: new THREE.Vector3(), velocity: new THREE.Vector3(), life: 0, landed: false })),
    [],
  )

  const bowl = useMemo(() => ({
    outer: lathe(p => {
      p.moveTo(0, 0)
      p.lineTo(0.29, 0)
      p.quadraticCurveTo(0.325, 0, 0.325, 0.035)
      p.lineTo(0.325, 0.07)
      p.splineThru([[0.4, 0.105], [0.56, 0.2], [0.7, 0.38], [0.775, 0.6], [0.785, 0.8], [0.772, 0.94]].map(([x, y]) => new THREE.Vector2(x, y)))
      p.quadraticCurveTo(0.77, 0.98, 0.74, 0.982)
    }, 72, 6),
    inner: lathe(p => {
      p.moveTo(0.74, 0.982)
      p.quadraticCurveTo(0.712, 0.98, 0.712, 0.94)
      p.splineThru([[0.722, 0.8], [0.712, 0.6], [0.64, 0.4], [0.5, 0.25], [0.28, 0.17], [0, 0.155]].map(([x, y]) => new THREE.Vector2(x, y)))
    }, 72, 6),
  }), [])

  const uniforms = useMemo(createLiquidUniforms, [])
  const liquid = useMemo(() => createLiquidMaterial(uniforms), [uniforms])
  const steamMaterial = useMemo(createSteamMaterial, [])

  useEffect(() => {
    const palette = LIQUID[look]
    uniforms.uDeep.value.set(palette.deep)
    uniforms.uTea.value.set(palette.tea)
    uniforms.uFroth.value.set(palette.froth)
  }, [look, uniforms])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const t = state.clock.elapsedTime
    const now = nowSeconds()
    const s = sim.current
    const drink = currentDrink(prep)
    const vessel = prep.recipe.vessel
    const step = active ? currentStep(prep) : null
    const isBowl = vessel === 'bowl'

    vesselOffset(drink, scratch.offset)
    if (vesselGroup.current) {
      vesselGroup.current.visible = isBowl
      carryVessel(vesselGroup.current, prep, scratch.offset)
    }

    // Liquid: level and width follow the drink; colours ease towards it
    const surface = liquidSurface(vessel, drink.fill)
    if (liquidMesh.current) {
      liquidMesh.current.visible = drink.fill > 0.01
      liquidMesh.current.position.y = surface
      liquidMesh.current.scale.setScalar(liquidRadius('bowl', drink.fill) / LIQUID_R)
    }
    if (look === 'colour') {
      const ease = approach(6, dt)
      scratch.tea.set(drink.top)
      scratch.deep.set(drink.bottom).multiplyScalar(0.62)
      scratch.froth.set(drink.foamColor)
      uniforms.uTea.value.lerp(scratch.tea, ease)
      uniforms.uDeep.value.lerp(scratch.deep, ease)
      uniforms.uFroth.value.lerp(scratch.froth, ease)
    }
    uniforms.uFoam.value = THREE.MathUtils.damp(uniforms.uFoam.value, drink.foam, 5, dt)

    // Whisk: dips in for whisking (and frothing in a bowl or cup), strokes harder on each beat
    const whisking = !!step && (step.action === 'whisk' || (step.action === 'foam' && vessel !== 'glass'))
    s.k = THREE.MathUtils.damp(s.k, whisking ? 1 : 0, 4, dt)
    const k = s.k * s.k * (3 - 2 * s.k)
    const impulse = Math.exp(-(now - prep.beat) * 3.2)
    s.energy += ((whisking ? 0.25 + impulse * 0.75 : 0) - s.energy) * approach(6, dt)
    s.phase += dt * (2.5 + s.energy * 16)
    // Scale whisk stroke & model size to vessel clearance so tines never clip cup walls
    const whiskScale = isBowl ? 1 : 0.72
    const reach = Math.max(0.04, Math.min(0.36, liquidRadius(vessel, drink.fill) - 0.275 * whiskScale))
    // The classic "W" stroke: fast side to side, gently forward and back
    const targetX = whisking ? Math.sin(s.phase) * reach : 0
    const targetZ = whisking ? Math.sin(s.phase * 2) * reach * 0.3 : 0.04
    const nextX = s.x + (targetX - s.x) * approach(18, dt)
    const nextZ = s.z + (targetZ - s.z) * approach(18, dt)
    s.vx += ((nextX - s.x) / dt - s.vx) * approach(14, dt)
    s.vz += ((nextZ - s.z) / dt - s.vz) * approach(14, dt)
    s.x = nextX
    s.z = nextZ
    s.swirl += s.energy * dt * 2

    uniforms.uTime.value = t
    const pouring = isBowl && step?.action === 'pour' ? prep.flow : 0
    uniforms.uEnergy.value = s.energy + pouring * 0.85
    uniforms.uSwirl.value = s.swirl
    uniforms.uDip.value = isBowl ? k + pouring * 0.56 : 0
    if (pouring) uniforms.uWhisk.value.set(0.35, 0)
    else uniforms.uWhisk.value.set(s.x / LIQUID_R, -s.z / LIQUID_R)

    if (whiskGroup.current) {
      const base = scratch.use.set(BOWL.x + s.x, BOWL.y + surface - 0.04, BOWL.z + s.z).add(scratch.offset)
      whiskGroup.current.position.lerpVectors(WHISK_REST, base, k)
      whiskGroup.current.position.y += Math.sin(Math.PI * k) * 0.75
      whiskGroup.current.scale.setScalar(THREE.MathUtils.lerp(1, whiskScale, k))
      const shake = Math.sin(t * 41) * 0.02 * s.energy
      scratch.lean.set(
        0.2 - THREE.MathUtils.clamp(s.vz * 0.05, -0.3, 0.3) + shake,
        0,
        -0.22 + THREE.MathUtils.clamp(s.vx * 0.05, -0.3, 0.3),
      )
      scratch.quat.setFromEuler(scratch.lean)
      whiskGroup.current.quaternion.slerpQuaternions(Q_REST, scratch.quat, k)
    }

    // Steam rises from any hot drink, whatever the vessel
    s.steam = THREE.MathUtils.damp(s.steam, drink.steam, 1.5, dt)
    if (steam.current) {
      steam.current.visible = s.steam > 0.02
      steam.current.quaternion.copy(state.camera.quaternion)
      if (vesselGroup.current) {
        steam.current.scale.copy(vesselGroup.current.scale)
        steam.current.position.copy(vesselGroup.current.position)
        steam.current.position.y += (surface + 0.85) * vesselGroup.current.scale.y
      }
      steamMaterial.uniforms.uTime.value = t
      steamMaterial.uniforms.uStrength.value = s.steam * THREE.MathUtils.lerp(1, 0.6, k)
    }

    // A missed beat or a clumsy drop splashes a few droplets out of the vessel
    if (prep.miss > s.lastMiss) {
      s.lastMiss = prep.miss
      if (drink.fill > 0.02 && now - prep.miss < 0.3) {
        let spawned = 0
        for (const drop of drops) {
          if (drop.life > 0 || spawned >= 6) continue
          const angle = Math.random() * Math.PI * 2
          const out = 0.9 + Math.random() * 1.1
          drop.at.set(BOWL.x + s.x, BOWL.y + surface + 0.02, BOWL.z + s.z).add(scratch.offset)
          drop.velocity.set(Math.cos(angle) * out, 2.9 + Math.random() * 1.2, Math.sin(angle) * out)
          drop.life = 3
          drop.landed = false
          spawned += 1
        }
      }
    }
    if (droplets.current) {
      const radius = liquidRadius(vessel, drink.fill)
      drops.forEach((drop, i) => {
        let scale = 0
        if (drop.life > 0) {
          drop.life -= dt
          if (!drop.landed) {
            drop.velocity.y -= 11 * dt
            drop.at.addScaledVector(drop.velocity, dt)
            const inVessel = Math.hypot(drop.at.x - BOWL.x, drop.at.z - BOWL.z) < radius
            const floor = inVessel ? BOWL.y + surface : 0.058
            if (drop.velocity.y < 0 && drop.at.y <= floor) {
              if (inVessel) drop.life = 0
              else {
                drop.landed = true
                drop.at.y = floor
              }
            }
          }
          scale = drop.life > 0 ? Math.min(1, drop.life / 0.6) : 0
        }
        scratch.dummy.position.copy(drop.at)
        scratch.dummy.scale.set(drop.landed ? scale * 1.6 : scale, drop.landed ? scale * 0.35 : scale, drop.landed ? scale * 1.6 : scale)
        scratch.dummy.updateMatrix()
        droplets.current!.setMatrixAt(i, scratch.dummy.matrix)
      })
      droplets.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      <group ref={vesselGroup} position={BOWL}>
        <mesh geometry={bowl.outer} castShadow receiveShadow>
          <Mat role="ceramic" tex="glaze" />
        </mesh>
        <mesh geometry={bowl.inner} castShadow receiveShadow>
          <Mat role="ceramic" tex="ceramic" />
        </mesh>
        <mesh ref={liquidMesh} material={liquid} position={[0, LIQUID_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[LIQUID_R, 72]} />
        </mesh>
      </group>

      <group ref={whiskGroup}>
        <WhiskModel />
      </group>

      <mesh ref={steam} material={steamMaterial} position={[BOWL.x, BOWL.y + 1.62, BOWL.z - 0.05]} renderOrder={5}>
        <planeGeometry args={[1.1, 1.7]} />
      </mesh>

      <instancedMesh ref={droplets} args={[undefined, undefined, DROPS]} frustumCulled={false} castShadow>
        <sphereGeometry args={[0.024, 10, 8]} />
        <Mat role="droplet" />
      </instancedMesh>
    </group>
  )
}
