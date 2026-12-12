import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import {
  BRIDGE_RIVER_T,
  FALLS_X, FALLS_HEIGHT, riverRise,
  createOrganicRock,
  getBridgeLayout,
  getParkRiverCurve,
  parkRiverHalfWidth,
  sampleParkTerrainY,
} from './park-geometry'
import { ParkMat, useParkLook } from './park-look'
import type { ParkTimeState } from './park-time'

const WATER_Y = -0.14

/** Build a smooth ribbon mesh following the organic river curve. */
function buildRiverGeometry(curve: THREE.CatmullRomCurve3, lengthSegs = 112, widthSegs = 20): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const pt = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const side = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs
    curve.getPointAt(t, pt)
    curve.getTangentAt(t, tan).normalize()
    side.crossVectors(up, tan).normalize()
    // Extend water slightly past visible bank so it tucks cleanly under the sculpted terrain slopes
    const hw = parkRiverHalfWidth(t) + 0.35

    for (let j = 0; j <= widthSegs; j++) {
      const u = j / widthSegs
      const offset = (u - 0.5) * 2 * hw
      const x = pt.x + side.x * offset
      const z = pt.z + side.z * offset
      positions.push(x, riverRise(x,z), z)
      uvs.push(u, t * 12.0)
    }
  }

  const stride = widthSegs + 1
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = i * stride + j
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, d, a, d, b)
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

const WATER_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vWave;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Gentle flowing surface undulation
    float w1 = sin(uv.y * 5.2 - uTime * 2.1 + uv.x * 4.5) * 0.014;
    float w2 = cos(uv.y * 8.8 - uTime * 2.9 - uv.x * 6.2) * 0.008;
    float edgeFade = sin(clamp(uv.x, 0.0, 1.0) * 3.14159265);
    pos.y += (w1 + w2) * edgeFade;
    vWave = w1 + w2;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uClay;
  uniform float uLanternGlow;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uReflectColor;
  uniform vec3 uSpecColor;
  uniform vec3 uSunDir;
  uniform vec2 uBridge;
  uniform float uFalls;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vWave;

  // Helper to avoid pow(x, 2.0) on negative values
  float sq(float x) { return x * x; }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = p * 2.08 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Flowing downstream UVs
    vec2 flow1 = vec2(vUv.x * 3.4, vUv.y * 1.45 - uTime * 0.42);
    vec2 flow2 = vec2(vUv.x * 5.8 + 1.3, vUv.y * 2.4 - uTime * 0.68);
    float n1 = fbm(flow1);
    float n2 = fbm(flow2);
    float ripple = (n1 * 0.6 + n2 * 0.4);

    // Perturbed water surface normal for crisp sky + sun/moon reflections
    float eps = 0.05;
    vec2 glints = vWorldPos.xz * vec2(4.5, 14.0) + vec2(uTime * 1.8, uTime * 2.3);
    float nx = (fbm(flow1 + vec2(eps, 0.0)) - n1) * 2.4 + sin(glints.x + n1 * 17.0) * 0.062;
    float nz = (fbm(flow1 + vec2(0.0, eps)) - n1) * 2.4 + cos(glints.y + n2 * 18.0) * 0.105;
    vec3 N = normalize(vec3(-nx * 0.48, 1.0, -nz * 0.48));

    vec3 V = normalize(cameraPosition - vWorldPos);
    float NdotV = max(dot(N, V), 0.0);
    // Fresnel reflection strength
    float fresnel = 0.14 + 0.78 * sq(sq(1.0 - NdotV));

    // Depth gradient from riverbanks (vUv.x near 0 or 1) to center channel
    float bankDist = min(vUv.x, 1.0 - vUv.x);
    float depthMask = smoothstep(0.03, 0.34, bankDist);
    vec3 baseCol = mix(uShallowColor, uDeepColor, depthMask) * vec3(0.28,1.29,1.45);

    // Subtle sunlit caustics / flow streaks in mid-channel
    float streak = smoothstep(0.56, 0.84, n1 * 0.55 + n2 * 0.55);
    baseCol += uShallowColor * streak * 0.18 * depthMask;

    // Sky reflection blend via Fresnel
    vec3 reflected = reflect(-V, N);
    float skylight = smoothstep(0.08,0.52,reflected.y + n2 * 0.26);
    vec3 sky = mix(baseCol * 0.56, uReflectColor, skylight);
    vec3 col = mix(baseCol, sky, clamp(fresnel * 0.85, 0.0, 0.85));
    vec2 lens = vWorldPos.xz * 5.8 + N.xz * 3.0;
    float caustic = abs(sin(lens.x + uTime) + cos(lens.y - uTime * 0.73));
    col += uShallowColor * (1.0-depthMask) * (1.0-smoothstep(0.02,0.18,caustic)) * 0.38;
    float glitter = smoothstep(0.81,0.98,sin(glints.y+n2*12.0)*sin(glints.x+n1*21.0));
    col += uSpecColor * glitter * smoothstep(0.36,0.64,ripple) * 0.8;

    // Crisp sun/moon specular sparkle glints on flowing ripples
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);
    float specBase = max(dot(N, H), 0.0);
    float specTight = sq(sq(sq(sq(specBase)))); // ^16
    float specWide = sq(sq(specBase)) * 0.22;
    col += uSpecColor * (specTight * 1.15 + specWide) * (0.45 + 0.55 * ripple);

    // Warm golden bridge & riverside lantern reflections shimmering on the water at dusk/night!
    if (uLanternGlow > 0.01) {
      float dBridge = length(vWorldPos.xz - uBridge);
      float bridgeRefl = exp(-sq(dBridge * 0.34)) * (0.65 + 0.55 * sin(vUv.y * 14.0 - uTime * 4.2 + n1 * 6.0));
      vec2 lampPos = vec2(1.1, 2.2);
      float dLamp = length(vWorldPos.xz - lampPos);
      float lampRefl = exp(-sq(dLamp * 0.32)) * (0.6 + 0.4 * n2);
      col += vec3(1.0, 0.72, 0.32) * (bridgeRefl * 0.62 + lampRefl * 0.36) * uLanternGlow;
    }

    // Soft shoreline foam hugging the rounded pebble banks
    float foamNoise = smoothstep(0.35, 0.72, n2);
    float bankFoam = (1.0 - smoothstep(0.05, 0.16, bankDist)) * (0.45 + 0.55 * foamNoise);
    // Subtle ripple foam rings around the 3 rounded stepping stones
    float s1 = 1.0-smoothstep(0.42,0.70,length(vWorldPos.xz - vec2(1.05,3.65)));
    float s2 = 1.0-smoothstep(0.42,0.70,length(vWorldPos.xz - vec2(-0.05,4.95)));
    float s3 = 1.0-smoothstep(0.42,0.70,length(vWorldPos.xz - vec2(-1.05,6.25)));
    float stoneFoam = clamp(s1 + s2 + s3, 0.0, 1.0) * (0.35 + 0.35 * sin(uTime * 3.0 - length(vWorldPos.xz) * 6.0) * 0.5 + 0.25);

    vec3 foamCol = mix(uSpecColor, uReflectColor, 0.42) * (1.0 - 0.45*uLanternGlow);
    col = mix(col, foamCol, clamp(bankFoam * 0.65 + stoneFoam * 0.38, 0.0, 0.85));
    float chute = smoothstep(uFalls-0.1,uFalls+0.3,vWorldPos.x)*(1.0-smoothstep(uFalls+1.4,uFalls+2.0,vWorldPos.x));
    float streaks = noise(vec2(vUv.x*42.0,vWorldPos.y*1.1+uTime*5.0));
    float veil = noise(vec2(vUv.x*13.0, vWorldPos.y*0.4+uTime*1.7));
    col = mix(col,baseCol * (0.68 + veil),chute);
    float impact = 1.0-smoothstep(0.05,1.55,abs(vWorldPos.x-uFalls)+0.55*n2);
    float pool = length(vec2(vWorldPos.x-uFalls, (vUv.x-0.5)*3.0));
    float rings = smoothstep(0.82,1.0,sin(pool*13.0-uTime*7.0+n1*2.5)) * exp(-pool*0.8);
    col = mix(col,foamCol,clamp(chute*(0.08+streaks*streaks*0.88)+impact*(0.5+n1)+rings,0.0,1.0));

    // Grayscale clay override when Clay mode is active
    if (uClay > 0.5) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = vec3(lum * 0.95 + 0.06);
    }

    gl_FragColor = vec4(col, 0.97);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const STONE_TINTS = ['#d9d1c3', '#cfc6b6', '#e2dace', '#c8bfae', '#d6cdbd']

function Cascade() {
  const froth = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const rock = useMemo(() => createOrganicRock(1, 1, 1, 7.1, 0.35), [])
  useFrame(({ clock }) => {
    if (!froth.current) return
    for (let i = 0; i < 92; i++) {
      const phase = (clock.elapsedTime * (0.8 + (i % 7) * 0.11) + i * 0.618) % 1
      const spray = i >= 36
      const arc = Math.sin(phase * Math.PI)
      dummy.position.set(0.18 - phase * (spray ? 1.2 : 0.8), arc * (spray ? 0.45 + (i%5)*0.12 : 0.12), Math.sin(i*7.3)*1.54)
      dummy.scale.set(1, spray ? 1.4 : 0.68, 1).multiplyScalar(arc * (spray ? 0.038 : 0.34))
      dummy.updateMatrix()
      froth.current.setMatrixAt(i,dummy.matrix)
    }
    froth.current.instanceMatrix.needsUpdate = true
  })
  return <group position={[FALLS_X, WATER_Y + 0.03, -1.96]}>
    {[-1,1].flatMap(side => [0,1,2,3].map(i =>
      <group key={`${side}-${i}`} position={[0.65 + 0.45*Math.sin(i*2),0,side*(2.85+i*1.47)]}>
        <mesh geometry={rock} scale={[1.45, FALLS_HEIGHT+0.36-i*0.26, 1.18]} castShadow receiveShadow>
          <meshStandardMaterial color={i%2 ? '#928375' : '#ab9a81'} roughness={0.86}/>
        </mesh>
        <mesh geometry={rock} position={[0.12,FALLS_HEIGHT-i*0.26,0]} scale={[1.18,0.53,1.05]}>
          <meshStandardMaterial color="#8da153" />
        </mesh>
      </group>))}
    <instancedMesh ref={froth} args={[undefined,undefined,92]} frustumCulled={false}>
      <sphereGeometry args={[1,9,7]} />
      <meshStandardMaterial color="#edfaff" roughness={0.18} transparent opacity={0.77} depthWrite={false} />
    </instancedMesh>
  </group>
}

export function ParkWater({ timeState }: { timeState: ParkTimeState }) {
  const look = useParkLook()
  const matRef = useRef<THREE.ShaderMaterial>(null)
  const petalsRef = useRef<THREE.Group>(null)

  const { curve, waterGeom, bankPebbles, pebbleGeoms, steppingStones, steppingGeom } = useMemo(() => {
    const c = getParkRiverCurve()
    const wg = buildRiverGeometry(c, 560, 20)
    const bridge = getBridgeLayout()

    // 5 organic smooth river pebble variants (zero angular boxes!)
    const pGeoms = [
      createOrganicRock(0.44, 0.26, 0.62, 1.1, 0.38),
      createOrganicRock(0.38, 0.24, 0.52, 2.3, 0.35),
      createOrganicRock(0.50, 0.30, 0.68, 3.7, 0.40),
      createOrganicRock(0.34, 0.22, 0.44, 5.1, 0.36),
      createOrganicRock(0.46, 0.28, 0.56, 7.3, 0.38),
    ]

    const pebbles: { pos: [number, number, number]; rotY: number; scale: [number, number, number]; geomIdx: number; tint: number }[] = []
    const pt = new THREE.Vector3()
    const tan = new THREE.Vector3()
    const side = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0)

    const count = 82
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      // Leave clean opening for bridge abutments
      if (Math.abs(t - BRIDGE_RIVER_T) < 0.018) continue
      c.getPointAt(t, pt)
      c.getTangentAt(t, tan).normalize()
      side.crossVectors(up, tan).normalize()
      const hw = parkRiverHalfWidth(t) + 0.14
      const rotY = Math.atan2(tan.x, tan.z)

      for (const s of [-1, 1] as const) {
        const jitter = Math.sin(i * 4.1 + s * 1.9) * 0.16
        const px = pt.x + side.x * (hw + jitter) * s
        const pz = pt.z + side.z * (hw + jitter) * s
        // Avoid colliding with bridge abutment pads
        if (Math.abs(px - FALLS_X) < 1.8) continue
        if (Math.hypot(px - bridge.westEnd.x, pz - bridge.westEnd.z) < 1.35) continue
        if (Math.hypot(px - bridge.eastEnd.x, pz - bridge.eastEnd.z) < 1.35) continue
        const py = Math.max(WATER_Y + riverRise(px,pz) + 0.04, sampleParkTerrainY(px, pz) + 0.04)
        pebbles.push({
          pos: [px, py, pz],
          rotY: rotY + Math.sin(i * 2.7 + s) * 0.25,
          // Each stone gets its own proportions and tone, so the bank never reads as a row of copies
          scale: (() => {
            const base = 0.7 + ((i * 13 + (s > 0 ? 3 : 0)) % 7) * 0.1
            const k = Math.sin(i * 12.9 + s * 3.1)
            return [base * (1 + k * 0.18), base * (0.85 + Math.cos(i * 7.3) * 0.2), base * (1 - k * 0.15)] as [number, number, number]
          })(),
          geomIdx: (i + (s > 0 ? 2 : 0)) % pGeoms.length,
          tint: (Math.sin(i * 3.7 + s * 5.3) + 1) / 2,
        })
      }
    }

    const stepG = createOrganicRock(0.46, 0.14, 0.44, 9.2, 0.48)
    const stones: [number, number, number][] = [
      [1.05, WATER_Y + 0.05, 3.65],
      [-0.05, WATER_Y + 0.05, 4.95],
      [-1.05, WATER_Y + 0.05, 6.25],
    ]

    return {
      curve: c,
      waterGeom: wg,
      bankPebbles: pebbles,
      pebbleGeoms: pGeoms,
      steppingStones: stones,
      steppingGeom: stepG,
    }
  }, [])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uClay: { value: 0 },
      uLanternGlow: { value: 0 },
      uDeepColor: { value: new THREE.Color('#227e9e') },
      uShallowColor: { value: new THREE.Color('#58bfd0') },
      uReflectColor: { value: new THREE.Color('#c7ecff') },
      uSpecColor: { value: new THREE.Color('#ffffff') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4) },
      uBridge: { value: new THREE.Vector2(getBridgeLayout().center.x, getBridgeLayout().center.z) },
      uFalls: { value: FALLS_X },
    }),
    [],
  )

  const tmpPt = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = t
      matRef.current.uniforms.uClay.value = look === 'clay' ? 1 : 0
      matRef.current.uniforms.uLanternGlow.value = timeState.lanternGlow
      matRef.current.uniforms.uDeepColor.value.copy(timeState.waterDeep)
      matRef.current.uniforms.uShallowColor.value.copy(timeState.waterShallow)
      matRef.current.uniforms.uReflectColor.value.copy(timeState.waterReflect)
      matRef.current.uniforms.uSpecColor.value.copy(timeState.waterSpecColor)
      matRef.current.uniforms.uSunDir.value.set(...timeState.sunPos).normalize()
    }

    // Gently drift floating blossoms downstream along the river
    if (petalsRef.current) {
      petalsRef.current.children.forEach((child, idx) => {
        const u = (t * 0.024 + idx * 0.14) % 1
        curve.getPointAt(u, tmpPt)
        const lateral = Math.sin(t * 0.8 + idx * 2.1) * 0.65
        child.position.set(tmpPt.x + lateral * 0.4, WATER_Y + riverRise(tmpPt.x,tmpPt.z) + 0.03, tmpPt.z + lateral * 0.6)
        child.rotation.y = t * 0.5 + idx
      })
    }
  })

  return (
    <group>
      <Cascade />
      <mesh geometry={waterGeom} position={[0, WATER_Y, 0]}>
        <shaderMaterial
          ref={matRef}
          vertexShader={WATER_VERT}
          fragmentShader={WATER_FRAG}
          uniforms={uniforms}
          side={THREE.DoubleSide}
          transparent
        />
      </mesh>

      {/* Individually shaped, smoothly rounded organic riverbank stones */}
      {bankPebbles.map((b, i) => (
        <mesh
          key={i}
          geometry={pebbleGeoms[b.geomIdx]}
          position={b.pos}
          rotation={[0, b.rotY, 0]}
          scale={b.scale}
          castShadow
          receiveShadow
        >
          {look === 'clay'
            ? <ParkMat role="stone" />
            : <ParkMat role="stone" color={STONE_TINTS[Math.floor(b.tint * STONE_TINTS.length) % STONE_TINTS.length]} />}
        </mesh>
      ))}

      {/* Three smooth rounded stepping stones resting in the flowing stream */}
      {steppingStones.map((pos, i) => (
        <mesh key={i} geometry={steppingGeom} position={pos} rotation={[0, i * 1.1, 0]} castShadow receiveShadow>
          <ParkMat role="stone" />
        </mesh>
      ))}

      {/* Floating petals / tiny lily pads drifting gently downstream */}
      <group ref={petalsRef}>
        {Array.from({ length: 7 }).map((_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[i % 2 === 0 ? 0.11 : 0.07, 14]} />
            <meshStandardMaterial
              color={look === 'clay' ? '#dcdcdc' : (i % 2 === 0 ? '#7ab562' : '#f8c6d8')}
              roughness={0.75}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}
