import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createRoundedBox } from './park-geometry'

type Block = [number, number, number, number, number, number]

// Batch the sleepers, window frames and masonry instead of drawing every brick separately.
function blocks(parts: Block[], bevel = 0) {
  return mergeGeometries(parts.map(([x,y,z,w,h,d]) => {
    const geometry = bevel ? createRoundedBox(w,h,d,bevel,2) : new THREE.BoxGeometry(w,h,d)
    return geometry.translate(x,y,z)
  }))
}

const STEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const STEAM_FRAG = /* glsl */ `
  uniform float uAge;
  uniform float uSeed;
  uniform float uTime;
  varying vec2 vUv;

  float sq(float x) { return x * x; }

  float hash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 c = vUv * 2.0 - 1.0;
    float angle = uSeed * 6.2831 + uAge * (1.2 + fract(uSeed * 3.7) * 0.8);
    float ca = cos(angle), sa = sin(angle);
    vec2 rc = mat2(ca, -sa, sa, ca) * c;

    // Stretch wisps horizontally as the steam trails behind the chimney
    vec2 stretch = vec2(rc.x * (0.76 - uAge * 0.14), rc.y * (1.08 + uAge * 0.16));
    float warp = fbm(stretch * 2.4 + vec2(uSeed * 11.3, -uTime * 0.28)) - 0.5;
    float wisp = fbm(stretch * 3.1 + vec2(warp * 1.45, uSeed * 5.7 - uAge * 1.6));

    // Organic billow silhouette: completely breaks any circular outline
    float r = length(stretch + vec2(warp * 0.34, (wisp - 0.5) * 0.38));
    float mask = smoothstep(0.96, 0.18, r);
    float density = smoothstep(0.28 + uAge * 0.22, 0.78, wisp * 0.82 + mask * 0.56) * mask;

    float fadeIn = smoothstep(0.0, 0.12, uAge);
    float fadeOut = sq(clamp(1.0 - uAge, 0.0, 1.0));
    float alpha = density * fadeIn * fadeOut * 0.56;
    if (alpha < 0.015) discard;

    // Warm sunlit upper billow + soft cool atmospheric shadow below
    float shade = clamp(vUv.y * 0.65 + wisp * 0.45, 0.0, 1.0);
    vec3 coolCol = vec3(0.83, 0.85, 0.89);
    vec3 warmCol = vec3(0.99, 0.97, 0.92);
    vec3 col = mix(coolCol, warmCol, smoothstep(0.25, 0.85, shade));
    gl_FragColor = vec4(col, alpha);
  }
`

const PUFF_COUNT = 18
const CYCLE_SECONDS = 96

export function HillTrain({ glow }: { glow: number }) {
  const train = useRef<THREE.Group>(null)
  const steam = useRef<THREE.Group>(null)
  const crank = useRef<THREE.Group>(null)

  const geo = useMemo(() => {
    const coaches = [-3.6,-7.6,-11.6]
    const row = (count: number, step: number, create: (x: number) => Block) =>
      Array.from({length: count}, (_,i) => create((i-(count-1)/2)*step))
    return {
      supports: blocks(row(42,4.4,x => [x,-3.4,0,1.12,6.2,1.65]),0.08),
      sleepers: blocks(row(320,0.58,x => [x,0,0,0.22,0.13,1.72])),
      rails: blocks([-0.56,0.56].map(z => [0,0.1,z,190,0.12,0.1])),
      carriages: blocks(coaches.map(x => [x,1.11,0,3.84,1.33,1.48]),0.13),
      roofs: blocks(coaches.map(x => [x,1.85,0,4,0.26,1.65]),0.12),
      trim: blocks(coaches.map(x => [x,0.91,0,3.82,0.15,1.51])),
      windows: blocks(coaches.flatMap(x => row(5,0.67,dx => [x+dx,1.34,0,0.48,0.55,1.53])),0.055),
      chassis: blocks([[-5.95,0.53,0,15.3,0.24,1.37],[-0.91,1.29,0,1.3,1.47,1.45]],0.07),
      wheels: mergeGeometries([...coaches,0].flatMap(x => [-1.15,1.15].map(dx =>
        new THREE.CylinderGeometry(0.34,0.34,1.55,16).rotateX(Math.PI/2).translate(x+dx,0.47,0)))),
      puffPlane: new THREE.PlaneGeometry(1, 1),
    }
  },[])

  const puffMaterials = useMemo(
    () =>
      Array.from({ length: PUFF_COUNT }, (_, i) =>
        new THREE.ShaderMaterial({
          vertexShader: STEAM_VERT,
          fragmentShader: STEAM_FRAG,
          transparent: true,
          depthWrite: false,
          uniforms: {
            uAge: { value: i / PUFF_COUNT },
            uSeed: { value: (i * 0.6180339) % 1 },
            uTime: { value: 0 },
          },
        }),
      ),
    [],
  )

  useFrame(({ clock, camera }) => {
    if (!train.current || !steam.current) return
    const t = clock.elapsedTime
    // Rare, peaceful distant pass (~every 96 seconds), starting quietly offscreen on the left
    const phase = (t + 72) % CYCLE_SECONDS
    const x = -96 + phase * 4.9
    const onTrack = x > -95 && x < 108
    train.current.visible = onTrack
    if (!onTrack) return

    train.current.position.x = x
    if (crank.current) {
      const angle = x / 0.34
      crank.current.position.set(0.19 * Math.sin(angle), 0.47 + 0.19 * Math.cos(angle), 0.8)
    }

    steam.current.children.forEach((puff, i) => {
      const age = (t * 0.24 + i / PUFF_COUNT) % 1
      const mat = puffMaterials[i]
      mat.uniforms.uAge.value = age
      mat.uniforms.uTime.value = t

      // Natural billowing chimney trail: rises swiftly at first, then flattens & drifts back in the breeze
      const trailX = 1.0 - age * 10.5 - Math.sin(age * 4.2 + i) * 0.24
      const riseY = 2.15 + Math.pow(age, 0.72) * 3.8 + Math.sin(age * 5.0 + i * 1.3) * 0.18
      const driftZ = Math.sin(age * 3.8 + i * 0.9) * (0.25 + age * 0.55)
      puff.position.set(trailX, riseY, driftZ)
      // Stretch slightly wider as each plume disperses into wispy ribbons
      const baseSize = 0.75 + age * 3.1
      puff.scale.set(baseSize * (1.1 + age * 0.55), baseSize * (0.95 + age * 0.15), 1)
      puff.quaternion.copy(camera.quaternion)
    })
  })

  return <group position={[0, 3.8, -39.5]} scale={0.62}>
    <mesh geometry={geo.supports}><meshStandardMaterial color="#a99482" roughness={0.92} /></mesh>
    <mesh position={[0,-0.32,0]}><boxGeometry args={[190,0.52,1.95]} /><meshStandardMaterial color="#8c7b6d" roughness={0.9} /></mesh>
    <mesh geometry={geo.sleepers}><meshStandardMaterial color="#714634" /></mesh>
    <mesh geometry={geo.rails}><meshStandardMaterial color="#555554" metalness={0.4} /></mesh>
    <group ref={train}>
      <mesh geometry={geo.carriages}><meshStandardMaterial color="#f5d59c" /></mesh>
      <mesh geometry={geo.roofs}><meshStandardMaterial color="#27574d" /></mesh>
      <mesh geometry={geo.trim}><meshStandardMaterial color="#aa3b29" /></mesh>
      <mesh geometry={geo.windows}><meshStandardMaterial color="#456378" emissive="#ffbe67" emissiveIntensity={glow*1.8} /></mesh>
      <mesh geometry={geo.wheels}><meshStandardMaterial color="#312f31" /></mesh>
      <group ref={crank}>
        <mesh><boxGeometry args={[2.3,0.074,0.055]} /><meshStandardMaterial color="#d7b57a" /></mesh>
        {[-1.15,1.15].map(x => <mesh key={x} position={[x,0,0]}>
          <sphereGeometry args={[0.098,10,8]} /><meshStandardMaterial color="#bf5035" />
        </mesh>)}
      </group>
      <mesh geometry={geo.chassis}><meshStandardMaterial color="#bc462c" /></mesh>
      <mesh position={[-0.94,2.07,0]}><boxGeometry args={[1.61,0.18,1.7]}/><meshStandardMaterial color="#304138"/></mesh>
      <mesh position={[-0.9,1.54,0]}><boxGeometry args={[0.73,0.62,1.46]}/><meshStandardMaterial color="#443f3c" emissive="#ffb951" emissiveIntensity={glow}/></mesh>
      <mesh position={[0.65,1.08,0]} rotation={[0,0,Math.PI/2]}>
        <cylinderGeometry args={[0.59,0.59,2.05,24]}/><meshStandardMaterial color="#28443e"/>
      </mesh>
      <mesh position={[1,1.8,0]}><cylinderGeometry args={[0.23,0.14,0.57,16]}/><meshStandardMaterial color="#3e3936"/></mesh>
      <mesh position={[1.68,1.16,0]}><sphereGeometry args={[0.19,12,10]}/><meshStandardMaterial color="#ffd572" emissive="#ffbd3b" emissiveIntensity={2}/></mesh>
      <group ref={steam}>
        {puffMaterials.map((mat, i) => (
          <mesh key={i} geometry={geo.puffPlane} material={mat} renderOrder={4} />
        ))}
      </group>
    </group>
  </group>
}
