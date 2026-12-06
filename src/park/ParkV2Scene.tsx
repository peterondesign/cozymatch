import { Suspense, useEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import type { Movement } from '../Hud'
import { markSceneReady } from '../sceneLifecycle'
import { useSceneLighting, type LightingSettings } from '../sceneLighting'
import { useGameStore } from '../game/gameStore'
import { playSfx } from '../sfx'

/** Continuous 0 (day) -> 1 (night) factor with slow, visually obvious sunset (16:30–20:00) and sunrise (05:00–08:30). */
function clockNightFactor(fallbackNight: boolean): number {
  const mins = useGameStore.getState().inGameMinutes
  if (typeof mins !== 'number' || !Number.isFinite(mins)) return fallbackNight ? 1 : 0
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  // Slow golden-hour sunset: 990 (16:30) -> 1200 (20:00); Sunrise: 300 (05:00) -> 510 (08:30)
  if (mins >= 990) return smooth(990, 1200, mins)
  if (mins <= 510) return 1 - smooth(300, 510, mins)
  return 0
}
import { PARK_V2_BOUNDS, PARK_V2_CAMERA } from './parkV2Config'
import { ParkV2Props } from './ParkV2Props'
import { PlanarReflection } from './parkPlanarReflection'
import { ParkCharacter3D } from './ParkV2Figures'
import { ParkOwnerCharacter } from './ParkOwnerCharacter'
import { ParkClickMarker, createGroundClick, recordGroundClick } from './ParkClickMarker'
import { ParkV2Sim, PORTAL_SPOTS, surfaceAt, type ParkContext, type PortalId } from './parkV2Sim'

export type ParkV2Controls = { interact: () => void; wave: () => void }

/** Keeps 16:9 Park_v2.webp framing on desktop, fills viewport on mobile, and supports click-and-hold drag panning within XYZ bounds. */
function CalibratedCamera({ sim }: { sim: ParkV2Sim }) {
  const { camera, size, gl } = useThree()
  const lookTarget = useRef(new THREE.Vector3(...PARK_V2_CAMERA.target))
  const goal = useMemo(() => new THREE.Vector3(), [])
  const dragOffset = useRef(new THREE.Vector3())
  const dragGoal = useRef(new THREE.Vector3())

  useEffect(() => {
    const el = gl.domElement
    let dragging = false
    let lastX = 0
    let lastY = 0
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      dragging = true
      lastX = e.clientX
      lastY = e.clientY
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY
      dragGoal.current.x = THREE.MathUtils.clamp(dragGoal.current.x - dx * 0.015, -4.5, 4.5)
      dragGoal.current.y = THREE.MathUtils.clamp(dragGoal.current.y + dy * 0.008, -1.5, 2.0)
      dragGoal.current.z = THREE.MathUtils.clamp(dragGoal.current.z - dy * 0.014, -3.5, 3.5)
    }
    const onUp = () => { dragging = false }
    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [gl])

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const aspect = size.width / Math.max(1, size.height)
    if (aspect < 1.05) {
      cam.fov = Math.min(42, PARK_V2_CAMERA.fov * 1.18)
    } else if (aspect < PARK_V2_CAMERA.refAspect) {
      const baseHalfH = Math.tan((PARK_V2_CAMERA.fov * Math.PI) / 360)
      const adjustedHalfH = baseHalfH * Math.min(1.22, PARK_V2_CAMERA.refAspect / aspect)
      cam.fov = (Math.atan(adjustedHalfH) * 360) / Math.PI
    } else {
      cam.fov = PARK_V2_CAMERA.fov
    }
    cam.updateProjectionMatrix()
  }, [camera, size.width, size.height])

  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera
    const aspect = size.width / Math.max(1, size.height)
    const follow = aspect < 1.05 ? 0.65 : 0.1
    const maxPanX = aspect < 1.05 ? 11.5 : 2.2
    const maxPanZ = aspect < 1.05 ? 8.5 : 1.6
    dragOffset.current.lerp(dragGoal.current, 1 - Math.exp(-dt * 6))
    goal.set(
      THREE.MathUtils.clamp(sim.player.x * follow + dragOffset.current.x, -maxPanX - 4.5, maxPanX + 4.5),
      0,
      THREE.MathUtils.clamp(sim.player.z * follow + dragOffset.current.z, -maxPanZ - 3.5, maxPanZ + 3.5),
    )
    lookTarget.current.lerp(goal, 1 - Math.exp(-dt * 5))
    cam.position.set(
      PARK_V2_CAMERA.position[0] + lookTarget.current.x,
      PARK_V2_CAMERA.position[1] + dragOffset.current.y,
      PARK_V2_CAMERA.position[2] + lookTarget.current.z,
    )
    cam.lookAt(lookTarget.current)
  })
  return null
}

/** Layer 1A: Golden-hour sky dome. A smooth lavender -> rose -> peach gradient with a soft sun
 * glow, painted cumulus banks in the visible sky band, and night twilight.
 */
function VolumetricSkyDome({ night }: { night: boolean }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uNight: { value: 0 },
          uRes: { value: new THREE.Vector2(1600, 900) },
        },
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldDir = normalize(wp.xyz - cameraPosition);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uNight;
          uniform vec2 uRes;
          varying vec3 vWorldDir;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }

          float sq(float x) { return x * x; }

          // Soft elliptical puff in screen-fraction space
          float puff(vec2 uv, vec2 c, vec2 r) {
            return smoothstep(1.0, 0.45, length((uv - c) / r));
          }

          // Three-puff cumulus bank, centred at c with half-size s
          float cloudBank(vec2 uv, vec2 c, vec2 s) {
            float a = puff(uv, c + vec2(-0.45, 0.0) * s, vec2(0.55, 0.45) * s);
            float b = puff(uv, c + vec2(0.0, 0.25) * s, vec2(0.6, 0.6) * s);
            float d = puff(uv, c + vec2(0.5, -0.05) * s, vec2(0.5, 0.45) * s);
            return max(a, max(b, d));
          }


          void main() {
            vec3 d = normalize(vWorldDir);
            // Visible sky band sits from vDir.y ≈ -0.225 (horizon) up to -0.115 (top of screen)
            float elev = clamp((d.y + 0.225) / 0.115, 0.0, 1.0);

            // Day golden-hour pastel gradient matching Park_v2.webp
            vec3 dayLow  = vec3(1.00, 0.860, 0.790); // warm peach horizon
            vec3 dayMid  = vec3(0.920, 0.760, 0.835); // rose-lilac mid sky
            vec3 dayTop  = vec3(0.640, 0.640, 0.885); // saturated lavender zenith
            vec3 skyDay = mix(dayLow, dayMid, smoothstep(0.0, 0.42, elev));
            skyDay = mix(skyDay, dayTop, smoothstep(0.34, 0.96, elev));

            // Warm golden-hour atmospheric sun glow on left & right horizon
            float az = d.x / max(0.25, -d.z);
            float sunGlowL = exp(-sq((az + 0.48) * 1.6) - sq((elev - 0.18) * 2.2));
            float sunGlowR = exp(-sq((az - 0.52) * 1.4) - sq((elev - 0.14) * 2.4));
            skyDay += vec3(1.0, 0.86, 0.68) * (sunGlowL * 0.20 + sunGlowR * 0.16);

            // Night twilight sky
            vec3 nightLow = vec3(0.24, 0.29, 0.48);
            vec3 nightMid = vec3(0.14, 0.19, 0.37);
            vec3 nightTop = vec3(0.06, 0.09, 0.22);
            vec3 skyNight = mix(nightLow, nightMid, smoothstep(0.0, 0.48, elev));
            skyNight = mix(skyNight, nightTop, smoothstep(0.42, 1.0, elev));

            vec3 sky = mix(skyDay, skyNight, uNight);

            // Painted cumulus banks placed in screen space (fixed camera), as in the reference's top band
            vec2 uv = gl_FragCoord.xy / uRes;
            float c1 = cloudBank(uv, vec2(0.06, 0.955), vec2(0.13, 0.065));
            float c2 = cloudBank(uv, vec2(0.41, 0.962), vec2(0.09, 0.040));
            float c3 = cloudBank(uv, vec2(0.61, 0.915), vec2(0.065, 0.030));
            float c4 = cloudBank(uv, vec2(0.80, 0.945), vec2(0.13, 0.060));
            float c5 = cloudBank(uv, vec2(0.956, 0.940), vec2(0.10, 0.050));
            float cover = smoothstep(0.2, 0.8, max(max(max(c1, c2), max(c3, c4)), c5)) * (1.0 - uNight * 0.55);
            vec3 cloudLit = vec3(1.00, 0.975, 0.97);
            vec3 cloudShade = vec3(0.90, 0.74, 0.82);
            vec3 cloudCol = mix(cloudLit, cloudShade, smoothstep(0.945, 0.915, uv.y));
            sky = mix(sky, cloudCol, cover);

            // Twinkling stars in clear patches during night mode
            if (uNight > 0.05) {
              vec2 starCell = floor(vec2(az * 68.0, elev * 34.0));
              float rnd = hash(starCell);
              if (rnd > 0.965) {
                vec2 f = fract(vec2(az * 68.0, elev * 34.0)) - 0.5;
                float twinkle = 0.55 + 0.45 * sin(uTime * 2.4 + rnd * 100.0);
                float star = smoothstep(0.16, 0.0, length(f)) * twinkle;
                sky += vec3(1.0, 0.96, 0.85) * star * uNight * smoothstep(0.15, 0.55, elev);
              }
            }

            gl_FragColor = vec4(sky, 1.0);
          }
        `,
      }),
    [],
  )

  useFrame(({ clock, gl }, dt) => {
    mat.uniforms.uTime.value = clock.getElapsedTime()
    mat.uniforms.uRes.value.set(gl.domElement.width, gl.domElement.height)
    const targetNight = Math.max(night ? 1 : 0, clockNightFactor(night))
    mat.uniforms.uNight.value += (targetNight - mat.uniforms.uNight.value) * Math.min(1, dt * 1.5)
  })

  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[150, 32, 20]} />
    </mesh>
  )
}

/** Creates an atmospheric, sun-rim-lit painterly hill material for each horizon ribbon. */
function makeHorizonHillMaterial(baseHex: string, rimHex: string, hazeStrength: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color(baseHex) },
      uRim: { value: new THREE.Color(rimHex) },
      uHaze: { value: new THREE.Color('#f2d6c4') },
      uNightHaze: { value: new THREE.Color('#27325c') },
      uHazeStrength: { value: hazeStrength },
      uNight: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uBase;
      uniform vec3 uRim;
      uniform vec3 uHaze;
      uniform vec3 uNightHaze;
      uniform float uHazeStrength;
      uniform float uNight;
      varying vec3 vWorldPos;

      void main() {
        // Subtle meadow undulation + warm sunlit crest gradient
        float wave = sin(vWorldPos.x * 0.18 + vWorldPos.z * 0.07) * 0.5 + 0.5;
        float crest = smoothstep(-3.8, 0.6, vWorldPos.y);
        vec3 col = mix(uBase * 0.88, uBase * 1.08, wave * 0.45 + crest * 0.55);
        // Golden-hour sun rim highlight along upper ridge
        col = mix(col, uRim, smoothstep(0.58, 0.98, crest) * 0.42 * (1.0 - uNight));
        // Aerial perspective haze blending cleanly into the misty horizon
        vec3 hazeCol = mix(uHaze, uNightHaze, uNight);
        vec3 nightBase = mix(vec3(0.14, 0.19, 0.34), col, 0.35);
        col = mix(col, nightBase, uNight);
        float verticalHaze = mix(uHazeStrength + 0.18, uHazeStrength * 0.65, crest);
        col = mix(col, hazeCol, clamp(verticalHaze, 0.0, 0.82));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

/** Layer 1C + Layer 2A: Blender-sculpted AO-baked terrain + painterly atmospheric horizon hills. */
function BlenderTerrainAndHorizon({ night }: { night: boolean }) {
  const hillMats = useMemo(
    () => ({
      near_hill: makeHorizonHillMaterial('#9ab06a', '#e4dc9a', 0.2),
      mid_hill: makeHorizonHillMaterial('#9aaec0', '#e8d8d2', 0.42),
      far_hill: makeHorizonHillMaterial('#a9b5dc', '#f2dccf', 0.6),
    }),
    [],
  )
  const terrainGeometry = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(64, 46, 28, 20)
    const position = geometry.attributes.position
    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index)
      const z = position.getY(index)
      position.setZ(index, -0.36 + Math.sin(x * 0.18) * 0.08 + Math.cos(z * 0.15) * 0.07)
    }
    position.needsUpdate = true
    geometry.rotateX(-Math.PI / 2)
    geometry.computeVertexNormals()
    return geometry
  }, [])
  const terrainMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#a9b56c', roughness: 0.94, metalness: 0 }),
    [],
  )

  useEffect(() => {
    terrainMaterial.color.set(night ? '#7d875e' : '#a9b56c')
    markSceneReady()
  }, [hillMats, night, terrainGeometry, terrainMaterial])

  useFrame((_, dt) => {
    const targetNight = Math.max(night ? 1 : 0, clockNightFactor(night))
    for (const m of Object.values(hillMats)) {
      m.uniforms.uNight.value += (targetNight - m.uniforms.uNight.value) * Math.min(1, dt * 1.5)
    }
  })

  return (
    <>
      <mesh geometry={terrainGeometry} material={terrainMaterial} receiveShadow />
      <group position={[0, 0.2, -17]}>
        <mesh position={[-14, 3.8, 0]} scale={[11, 4.2, 2.4]}>
          <sphereGeometry args={[1, 32, 18]} />
          <primitive object={hillMats.near_hill} attach="material" />
        </mesh>
        <mesh position={[0, 4.8, -1]} scale={[14, 5.2, 2.8]}>
          <sphereGeometry args={[1, 32, 18]} />
          <primitive object={hillMats.mid_hill} attach="material" />
        </mesh>
        <mesh position={[15, 5.8, -2]} scale={[13, 6, 3.2]}>
          <sphereGeometry args={[1, 32, 18]} />
          <primitive object={hillMats.far_hill} attach="material" />
        </mesh>
      </group>
      {/* Grass skirt starting strictly south of the park edge (z >= 16) so it never covers the river */}
      <mesh position={[0, -0.06, 106]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[180, 180]} />
        <meshStandardMaterial color="#9aa65e" roughness={0.94} metalness={0} />
      </mesh>
    </>
  )
}

/**
 * Layer 2B: Physically-inspired Normal-Mapped Fresnel Reflective Water Shader.
 * Features:
 * - 5 non-orthogonal flowing capillary wave octaves (ZERO grid/polka dots)
 * - True Schlick Fresnel sky & golden-hour cloud reflection
 * - Shoreline depth tint & subtle meniscus highlight using park-water-mask.png
 * - Vertically-stretched shimmering amber reflections under the bridge/lanterns
 */
function ReflectiveRiver({ night }: { night: boolean }) {
  const waterMask = useTexture('/assets/park-v2/park-water-mask.png')
  const reflection = useMemo(() => new PlanarReflection(0.35), [])
  const meshRef = useRef<THREE.Mesh>(null)

  useEffect(() => () => reflection.dispose(), [reflection])

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        uniforms: {
          uTime: { value: 0 },
          uNight: { value: 0 },
          uWaterMask: { value: waterMask },
          tReflect: { value: reflection.texture },
          textureMatrix: { value: reflection.textureMatrix },
        },
        vertexShader: `
          uniform mat4 textureMatrix;
          varying vec3 vWorldPos;
          varying vec2 vUv;
          varying vec4 vReflUv;
          void main() {
            vUv = uv;
            vReflUv = textureMatrix * vec4(position, 1.0);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uNight;
          uniform sampler2D uWaterMask;
          uniform sampler2D tReflect;
          varying vec3 vWorldPos;
          varying vec2 vUv;
          varying vec4 vReflUv;

          // Multi-directional organic capillary waves (zero grid artifacts)
          float waveHeight(vec2 p, float t) {
            float h = 0.0;
            h += sin(dot(p, vec2(2.25, 1.15)) + t * 1.10) * 0.24;
            h += sin(dot(p, vec2(-1.62, 2.74)) - t * 0.88) * 0.20;
            h += sin(dot(p, vec2(4.15, -2.35)) + t * 1.45) * 0.13;
            h += sin(dot(p, vec2(-5.20, -3.45)) - t * 1.75) * 0.08;
            h += sin(dot(p, vec2(7.60, 4.90)) + t * 2.15) * 0.05;
            return h;
          }

          // GLSL pow(x, y) is undefined for negative x, so squares are written out explicitly
          float sq(float x) { return x * x; }

          void main() {
            // Natural depth from river mask (let the 3D Blender-carved terrain banks occlude the water naturally!)
            float mask = texture2D(uWaterMask, vUv).r;

            // Compute fine analytic 3D water normal via finite differences
            vec2 p = vWorldPos.xz;
            float e = 0.06;
            float hC = waveHeight(p, uTime);
            float hX = waveHeight(p + vec2(e, 0.0), uTime);
            float hZ = waveHeight(p + vec2(0.0, e), uTime);
            vec3 N = normalize(vec3((hC - hX) * 0.18, 1.0, (hC - hZ) * 0.18));

            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 R = reflect(-V, N);

            // Mirrored scene (trees, bridge, banks, sky) sampled at the reflected screen position, wobbled by the ripples
            vec2 ruv = vReflUv.xy / max(vReflUv.w, 1e-4) + N.xz * 0.35;
            vec3 mirrored = texture2D(tReflect, ruv).rgb;

            // Balanced Schlick Fresnel so rich slate-blue river depth shows alongside golden sky reflections
            float NdotV = max(dot(N, V), 0.0);
            float fresnel = 0.05 + 0.58 * pow(1.0 - NdotV, 3.8);

            // Beer-Lambert depth absorption: shallow water near stone banks turns translucent warm teal-beige
            float waterDepth = smoothstep(0.06, 0.78, mask) * 2.4;
            vec3 absorption = vec3(1.15, 0.55, 0.38);
            vec3 transmittance = exp(-waterDepth * absorption);
            vec3 shallowBed = vec3(0.46, 0.44, 0.36);
            vec3 deepDay    = vec3(0.10, 0.20, 0.29);
            vec3 waterBody  = mix(deepDay, shallowBed, transmittance * 0.65);

            // Reflected golden-hour pastel sky + warm bank foliage reflections near shore
            float reflElev = clamp(R.y * 1.45 + 0.08, 0.0, 1.0);
            vec3 reflSkyDay = mix(vec3(0.96, 0.82, 0.80), vec3(0.62, 0.66, 0.86), smoothstep(0.0, 0.78, reflElev));
            float reflCloud = smoothstep(0.38, 0.85, sin(R.x * 6.5 + R.z * 3.1 + hC * 2.2) * 0.5 + 0.5);
            reflSkyDay = mix(reflSkyDay, vec3(0.98, 0.86, 0.76), reflCloud * 0.28);
            // Subtle olive-green bank reflection hugging the shoreline
            vec3 bankRefl = vec3(0.24, 0.33, 0.24);
            reflSkyDay = mix(bankRefl, reflSkyDay, smoothstep(0.22, 0.58, mask));

            // Night water body & moonlit indigo reflection
            vec3 waterBodyNight = mix(vec3(0.08, 0.14, 0.24), vec3(0.05, 0.10, 0.21), smoothstep(0.15, 0.65, mask));
            vec3 reflSkyNight   = mix(vec3(0.18, 0.24, 0.44), vec3(0.08, 0.13, 0.26), reflElev);

            vec3 body = mix(waterBody, waterBodyNight, uNight);
            vec3 skyRefl = mix(reflSkyDay, reflSkyNight, uNight);
            // Balanced sky + bank reflection (avoids PlanarReflection render-target corruption inside EffectComposer)
            vec3 reflected = skyRefl;
            float reflAmt = clamp(0.14 + fresnel * 1.05, 0.0, 0.48);
            vec3 col = mix(body, reflected, reflAmt);

            // Crisp warm golden-hour sun specular glints dancing on fine ripples
            vec3 sunDir = normalize(vec3(-0.55, 0.42, -0.72));
            vec3 H = normalize(sunDir + V);
            float spec = pow(max(dot(N, H), 0.0), 140.0);
            col += vec3(1.0, 0.90, 0.70) * spec * (0.75 - uNight * 0.45);

            // Shimmering vertical golden reflections of bridge lanterns & warm arch glow
            float rippleShift = N.x * 1.65;
            float lantern1 = exp(-sq((vWorldPos.x - 2.85 + rippleShift) * 2.6) - sq((vWorldPos.z - 4.4) * 0.34));
            float lantern2 = exp(-sq((vWorldPos.x - 5.25 + rippleShift) * 2.6) - sq((vWorldPos.z - 5.1) * 0.34));
            float bankLamp = exp(-sq((vWorldPos.x - 1.55 + rippleShift) * 2.7) - sq((vWorldPos.z - 2.6) * 0.40));
            float streakMod = 0.52 + 0.48 * sin(vWorldPos.z * 16.0 + uTime * 2.6 + hC * 5.5);
            vec3 lanternGlow = vec3(1.0, 0.78, 0.42) * (lantern1 + lantern2 + bankLamp * 0.75) * streakMod;
            col += lanternGlow * (0.65 + uNight * 0.80) * smoothstep(0.18, 0.48, mask);

            // Deepened shoreline contact shadow & thin soft specular meniscus hugging bank & stones
            float bankShade = smoothstep(0.14, 0.52, mask);
            col *= (0.68 + 0.32 * bankShade);
            float meniscus = smoothstep(0.16, 0.20, mask) * (1.0 - smoothstep(0.20, 0.25, mask));
            col += vec3(0.96, 0.94, 0.88) * meniscus * 0.32 * (1.0 - uNight * 0.55);

            if (mask < 0.02) discard;
            float alpha = mix(0.68, 0.97, smoothstep(0.08, 0.55, mask)) * smoothstep(0.02, 0.16, mask);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    [waterMask, reflection],
  )

  useFrame(({ clock }, dt) => {
    mat.uniforms.uTime.value = clock.getElapsedTime()
    const targetNight = Math.max(night ? 1 : 0, clockNightFactor(night))
    mat.uniforms.uNight.value += (targetNight - mat.uniforms.uNight.value) * Math.min(1, dt * 1.5)
  })

  const w = PARK_V2_BOUNDS.maxX - PARK_V2_BOUNDS.minX
  const h = PARK_V2_BOUNDS.maxZ - PARK_V2_BOUNDS.minZ
  const cx = (PARK_V2_BOUNDS.minX + PARK_V2_BOUNDS.maxX) * 0.5
  const cz = (PARK_V2_BOUNDS.minZ + PARK_V2_BOUNDS.maxZ) * 0.5

  return (
    <mesh
      ref={meshRef}
      position={[cx, PARK_V2_BOUNDS.waterLevel, cz]}
      rotation={[-Math.PI / 2, 0, 0]}
      material={mat}
    >
      <planeGeometry args={[w, h]} />
    </mesh>
  )
}

function Lighting({ night, settings }: { night: boolean; settings: LightingSettings }) {
  const { scene, gl } = useThree()
  const sunRef = useRef<THREE.DirectionalLight>(null)
  const hemiRef = useRef<THREE.HemisphereLight>(null)
  const blendRef = useRef(night ? 1 : 0)

  useEffect(() => {
    scene.fog = new THREE.FogExp2(settings.fogColor, 0.0072)
    return () => {
      scene.fog = null
    }
  }, [scene])

  const daySunCol = useMemo(() => new THREE.Color('#ffddb0'), [])
  const sunsetSunCol = useMemo(() => new THREE.Color('#ff9d5c'), [])
  const nightSunCol = useMemo(() => new THREE.Color('#a4b8f0'), [])
  const dayFogCol = useMemo(() => new THREE.Color('#f6e6c8'), [])
  const sunsetFogCol = useMemo(() => new THREE.Color('#f2b696'), [])
  const nightFogCol = useMemo(() => new THREE.Color('#3b4a7a'), [])
  const tmpCol = useMemo(() => new THREE.Color(), [])

  useFrame((_, dt) => {
    const targetNight = clockNightFactor(night)
    blendRef.current += (targetNight - blendRef.current) * Math.min(1, dt * 0.7)
    const n = blendRef.current
    // Strong warm coral sunset peak right at n = 0.5
    const sunsetPeak = Math.sin(n * Math.PI)
    gl.toneMappingExposure = THREE.MathUtils.clamp(settings.exposure, 0.75, 1.45)
    if (sunRef.current) {
      // Bright, cozy moonlit night (never pitch black!)
      sunRef.current.intensity = (1.85 - 0.65 * n + 0.25 * sunsetPeak) * THREE.MathUtils.clamp(settings.sun, 0.3, 2.5)
      tmpCol.lerpColors(daySunCol, nightSunCol, n).lerp(sunsetSunCol, sunsetPeak * 0.72)
      sunRef.current.color.copy(tmpCol)
    }
    if (hemiRef.current) {
      hemiRef.current.intensity = (1.35 - 0.32 * n) * THREE.MathUtils.clamp(settings.ambient, 0.3, 2.5)
      hemiRef.current.color.set(settings.ambientColor)
    }
    if (scene.fog) {
      tmpCol.lerpColors(dayFogCol, nightFogCol, n).lerp(sunsetFogCol, sunsetPeak * 0.65)
      ;(scene.fog as THREE.FogExp2).color.copy(tmpCol)
    }
  })

  return (
    <>
      <hemisphereLight ref={hemiRef} args={[settings.ambientColor, '#a7a08a', 1.25]} />
      <directionalLight
        ref={sunRef}
        position={[-18, 15, 10]}
        intensity={1.85}
        color={settings.sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
      />
    </>
  )
}

function SimulationRunner({
  sim,
  movement,
  controls,
  onContext,
  onPortal,
  playerSpeed,
  npcSpeed,
}: {
  sim: ParkV2Sim
  movement: RefObject<Movement>
  controls: RefObject<ParkV2Controls | null>
  onContext: (ctx: ParkContext) => void
  onPortal: (id: PortalId) => void
  playerSpeed: number
  npcSpeed: number
}) {
  const lastKeyRef = useRef('')

  useEffect(() => {
    controls.current = {
      wave: () => { playSfx('wave'); sim.wave() },
      interact: () => {
        const ctx = sim.getContext()
        if (ctx.action === 'portal' && ctx.portalId) onPortal(ctx.portalId)
        else if (ctx.action === 'sit') { playSfx('sitBench'); sim.sitOrStand(ctx.benchIndex) }
        else if (ctx.action === 'stand') { playSfx('standUp'); sim.sitOrStand() }
      },
    }
    return () => {
      controls.current = null
    }
  }, [sim, controls, onPortal])

  useFrame((_, dt) => {
    const ctx = sim.step(dt, movement.current, playerSpeed, npcSpeed / 1.6)
    if (sim.player.walk > 0.35) {
      const surf = surfaceAt(sim.player.x, sim.player.z)
      playSfx(surf === 'bridge' ? 'footstepBridge' : surf === 'road' ? 'footstepRoad' : 'footstepGrass')
    }
    const key = `${ctx.action}|${ctx.portalId ?? ''}|${ctx.benchIndex ?? ''}|${ctx.canWave}`
    if (key !== lastKeyRef.current) {
      lastKeyRef.current = key
      onContext(ctx)
    }
  })

  // Characters suspend while their GLBs load; keep that boundary here so the sim keeps stepping
  return (
    <Suspense fallback={null}>
      <ParkOwnerCharacter actor={sim.player} />
      {sim.npcs.map((n) => (
        <ParkCharacter3D key={n.actor.id} actor={n.actor} />
      ))}
    </Suspense>
  )
}

/** Horizontal plane at the river surface, used to resolve clicks that pass through the water. */
const WATER_SURFACE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -PARK_V2_BOUNDS.waterLevel)

export function ParkV2Scene({
  night,
  movement,
  controls,
  onContext,
  onPortal,
}: {
  night: boolean
  movement: RefObject<Movement>
  controls: RefObject<ParkV2Controls | null>
  onContext: (ctx: ParkContext) => void
  onPortal: (id: PortalId) => void
}) {
  const sim = useMemo(() => new ParkV2Sim(), [])
  const groundClick = useMemo(createGroundClick, [])
  const settings = useSceneLighting((s) => s.profiles.park[night ? 'night' : 'day'])
  const menuOpen = useGameStore((state) => state.menuOpen)

  const onGroundClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    const point = e.point.clone()
    let normal = e.face ? e.face.normal.clone().transformDirection(e.object.matrixWorld) : new THREE.Vector3(0, 1, 0)
    if (point.y < PARK_V2_BOUNDS.waterLevel && e.ray.intersectPlane(WATER_SURFACE, point)) {
      // The ray passes through the water to the riverbed; the player clicked the water surface
      normal = new THREE.Vector3(0, 1, 0)
    }
    const previousTarget = sim.clickTarget
    sim.setClickTarget(point.x, point.z)
    const accepted = sim.clickTarget !== null && sim.clickTarget !== previousTarget
    recordGroundClick(groundClick, point, normal, accepted ? sim.clickTarget : null)
  }

  return (
    <Canvas
      frameloop={menuOpen ? 'never' : 'always'}
      shadows
      dpr={[1, 1.5]}
      camera={{ fov: PARK_V2_CAMERA.fov, position: [...PARK_V2_CAMERA.position], near: 0.2, far: 240 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.92, alpha: false }}
      onCreated={() => {}}
    >
      <color attach="background" args={[night ? '#1c2648' : '#e8d8e0']} />
      <CalibratedCamera sim={sim} />
      <Lighting night={night} settings={settings} />
      <VolumetricSkyDome night={night} />
      <Suspense fallback={null}>
        <group onClick={onGroundClick}>
          <BlenderTerrainAndHorizon night={night} />
        </group>
        <ReflectiveRiver night={night} />
      </Suspense>
      <Suspense fallback={null}>
        <ParkV2Props night={night} cafeLight={settings.cafeLight} grocerLight={settings.grocerLight} />
      </Suspense>
      {PORTAL_SPOTS.map((portal) => (
        <mesh
          key={`portal-hit-${portal.id}`}
          position={[portal.x, 0.12, portal.z]}
          onClick={(event) => {
            event.stopPropagation()
            onPortal(portal.id)
          }}
        >
          <circleGeometry args={[portal.radius * 0.82, 32]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      <SimulationRunner
        sim={sim}
        movement={movement}
        controls={controls}
        onContext={onContext}
        onPortal={onPortal}
        playerSpeed={settings.playerSpeed}
        npcSpeed={settings.npcSpeed}
      />
      <ParkClickMarker click={groundClick} sim={sim} />
    </Canvas>
  )
}
