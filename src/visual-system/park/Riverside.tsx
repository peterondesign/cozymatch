import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, type Group } from 'three'
import { Character } from '../characters/character-props'
import { GUEST_PROFILES } from '../characters/character-profiles'
import { MARKET_STALLS, MILL_SITE, SWING_SITE, sampleParkTerrainY } from './park-geometry'
import type { ParkPlayerSim } from './park-sim'
import { Bicycle } from './Bicycle'

type Point = [number, number, number]
function RiversideSign({ text, height }: { text: string; height: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    ctx.font = 'bold 38px system-ui'
    canvas.width = Math.ceil(ctx.measureText(text).width) + 48
    canvas.height = 72
    ctx.fillStyle = '#fff1cc'
    ctx.roundRect(0, 0, canvas.width, canvas.height, 30)
    ctx.fill()
    ctx.fillStyle = '#255440'
    ctx.font = 'bold 38px system-ui'
    ctx.fillText(text, 24, 50)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    return map
  }, [text])
  useEffect(() => () => texture.dispose(), [texture])
  return <sprite position={[0,height,0]} scale={[texture.image.width / 136, 0.53, 1]}>
    <spriteMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
  </sprite>
}

function Timber({ at, size, color = '#995f38', turn = 0 }: { at: Point; size: Point; color?: string; turn?: number }) {
  return <mesh position={at} rotation={[turn, 0, 0]} castShadow receiveShadow>
    <boxGeometry args={size} /><meshStandardMaterial color={color} />
  </mesh>
}

function Farm() {
  const blades = useRef<Group>(null)
  useFrame((_, dt) => { if (blades.current) blades.current.rotation.z += dt * 0.38 })
  return <group position={[MILL_SITE.x, sampleParkTerrainY(MILL_SITE.x, MILL_SITE.z), MILL_SITE.z]} rotation={[0, 0.55, 0]}>
    <mesh position={[0, 1.9, 0]} castShadow><cylinderGeometry args={[0.85,1.4,3.8,12]} /><meshStandardMaterial color="#ffe1ac" /></mesh>
    <mesh position={[0, 4.37, 0]} castShadow><coneGeometry args={[1.3,1.65,12]} /><meshStandardMaterial color="#a54c37" /></mesh>
    <Timber at={[0,0.7,1.26]} size={[0.78,1.4,0.2]} color="#6b4028" />
    <group ref={blades} position={[0,3.4,1.41]}>
      {[0,1,2,3].map(i => <group key={i} rotation={[0,0,i*Math.PI/2]}>
        <Timber at={[0,1.37,0]} size={[0.115,2.75,0.12]} />
        <Timber at={[0.27,1.81,0]} size={[0.47,1.75,0.08]} color="#fff2c5" />
        {[1,1.54,2.08,2.62].map(y => <Timber key={y} at={[0.26,y,0.05]} size={[0.52,0.06,0.04]} />)}
      </group>)}
      <mesh><sphereGeometry args={[0.24,12,10]} /><meshStandardMaterial color="#734629" /></mesh>
    </group>
    {[0,1,2,3].map(i => <group key={i} position={[i*0.55-1,0,-2.8]}>
      <Timber at={[0,0.12,0]} size={[0.4,0.22,2.2]} color="#945534" />
      {[0,1,2,3,4].map(j => <mesh key={j} position={[0,0.28,j*0.43-0.86]} castShadow>
        <dodecahedronGeometry args={[0.26]} /><meshStandardMaterial color={i % 2 ? '#adc263' : '#7b9a43'} />
      </mesh>)}
    </group>)}
  </group>
}

export function Riverside({ player, open, delivery, pro }: {
  player: RefObject<ParkPlayerSim>; open: boolean; delivery: boolean; pro: boolean
}) {
  const swing = useRef<Group>(null)
  const parked = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!swing.current) return
    const sim = player.current
    if (parked.current) parked.current.visible = !sim.riding
    const angle = Math.sin(clock.elapsedTime * 2.5) * (sim.swinging ? 0.52 : 0.06)
    swing.current.rotation.x = angle
    if (sim.swinging) {
      sim.z = SWING_SITE.z - Math.sin(angle) * 1.75
      sim.y = sampleParkTerrainY(SWING_SITE.x, SWING_SITE.z) + 2.07 - 1.75 * Math.cos(angle)
    }
  })
  return <>
    <Farm />
    <group ref={parked} position={[7, sampleParkTerrainY(7,-3.2), -3.2]} rotation={[0,1.2,0]}>
      <Bicycle speed={0} />
    </group>
    <group position={[SWING_SITE.x, sampleParkTerrainY(SWING_SITE.x,SWING_SITE.z),SWING_SITE.z]}>
      {[-1,1].flatMap(x => [-1,1].map(d => <Timber key={`${x}-${d}`} at={[x,1.22,d*0.4]} size={[0.14,2.58,0.14]} turn={-d*0.32} />))}
      <Timber at={[0,2.44,0]} size={[2.5,0.18,0.18]} color="#b04b3b" />
      <group ref={swing} position={[0,2.4,0]}>
        {[-0.44,0.44].map(x => <Timber key={x} at={[x,-0.875,0]} size={[0.032,1.75,0.032]} color="#705031" />)}
        <Timber at={[0,-1.75,0]} size={[1,0.1,0.46]} color="#eaac4f" />
      </group>
    </group>
    {delivery && <group position={[SWING_SITE.x-1.5,sampleParkTerrainY(SWING_SITE.x-1.5,8.55),8.55]} rotation={[0,Math.PI,0]}>
      <Character profile={GUEST_PROFILES[3]} animationState="wave" scale={0.93} />
      <RiversideSign height={1.95} text="My drink!" />
    </group>}
    {MARKET_STALLS.map(({x,z,name,stripe,colors}, index) => <group key={name} position={[x, sampleParkTerrainY(x,z),z]}>
      <Timber at={[0,0.41,0.36]} size={[3.4,0.82,0.68]} />
      {[-1.57,1.57].map(x => <Timber key={x} at={[x,1,0]} size={[0.1,2,0.1]} color="#704529" />)}
      {Array.from({length: 11}, (_, i) => <group key={i} position={[(i-5)*0.33,2.02,0]}>
        <Timber at={[0,0,0]} size={[0.335,0.09,1.85]} color={i%2 ? '#fff1cf' : stripe} turn={0.22} />
        <mesh position={[0,-0.22,0.89]} scale={[1,1,0.36]}><sphereGeometry args={[0.166,10,8]} /><meshStandardMaterial color={i%2 ? '#fff1cf' : stripe} /></mesh>
      </group>)}
      {open ? <>
        <group position={[0,0.17,-0.22]}><Character profile={GUEST_PROFILES[1+index*2]} animationState="idle" scale={1.1} /></group>
        {colors.map((color,i) => <group key={color} position={[(i-1)*0.92,0.84,0.36]}>
          <Timber at={[0,0.04,0]} size={[0.72,0.15,0.61]} color="#e5aa63" />
          {[0,1,2,3,4].map(j => <mesh key={j} position={[(j%3-1)*0.2,j>2?0.29:0.19,j>2?-0.07:0.1]}>
            {index === 3 ? <cylinderGeometry args={[0.064,0.092,0.29,10]} /> : index === 1 ? <dodecahedronGeometry args={[0.14]} /> : <sphereGeometry args={[0.122,10,8]} />}
            <meshStandardMaterial color={color} />
          </mesh>)}
        </group>)}
      </> : <Timber at={[0,1.25,0.12]} size={[3.2,1.15,0.12]} color="#648569" />}
      <RiversideSign height={2.78} text={`${pro ? '' : 'PRO · '}${name}${open ? '' : ' · 8 AM–6 PM'}`} />
    </group>)}
  </>
}
