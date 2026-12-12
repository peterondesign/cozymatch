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

export function HillTrain({ glow }: { glow: number }) {
  const train = useRef<THREE.Group>(null)
  const steam = useRef<THREE.Group>(null)
  const crank = useRef<THREE.Group>(null)
  const geo = useMemo(() => {
    const coaches = [-3.6,-7.6,-11.6]
    const row = (count: number, step: number, create: (x: number) => Block) =>
      Array.from({length: count}, (_,i) => create((i-(count-1)/2)*step))
    return {
      supports: blocks(row(28,3.6,x => [x,-1.8,0,1.06,3.1,1.6]),0.08),
      sleepers: blocks(row(200,0.5,x => [x,0,0,0.22,0.13,1.72])),
      rails: blocks([-0.56,0.56].map(z => [0,0.1,z,100,0.12,0.1])),
      carriages: blocks(coaches.map(x => [x,1.11,0,3.84,1.33,1.48]),0.13),
      roofs: blocks(coaches.map(x => [x,1.85,0,4,0.26,1.65]),0.12),
      trim: blocks(coaches.map(x => [x,0.91,0,3.82,0.15,1.51])),
      windows: blocks(coaches.flatMap(x => row(5,0.67,dx => [x+dx,1.34,0,0.48,0.55,1.53])),0.055),
      chassis: blocks([[-5.95,0.53,0,15.3,0.24,1.37],[-0.91,1.29,0,1.3,1.47,1.45]],0.07),
      wheels: mergeGeometries([...coaches,0].flatMap(x => [-1.15,1.15].map(dx =>
        new THREE.CylinderGeometry(0.34,0.34,1.55,16).rotateX(Math.PI/2).translate(x+dx,0.47,0)))),
    }
  },[])

  useFrame(({clock}) => {
    if (!train.current || !steam.current) return
    const t = clock.elapsedTime
    const x = ((t + 6) % 42) * 4.2 - 50
    train.current.visible = x < 64
    train.current.position.x = x
    if (crank.current) {
      const angle = x / 0.34
      crank.current.position.set(0.19*Math.sin(angle), 0.47+0.19*Math.cos(angle), 0.8)
    }
    steam.current.children.forEach((puff,i) => {
      const p = (t*0.46 + i/9) % 1
      puff.position.set(1 - p*6.5, 2 + p*2.3, Math.sin(5*p)*0.14)
      puff.scale.setScalar(0.15+0.58*p)
      if (puff instanceof THREE.Mesh) puff.material.opacity = 0.72*(1-p)
    })
  })

  return <group position={[0,2.6,-18.7]}>
    <mesh geometry={geo.supports}><meshStandardMaterial color="#ac9076" /></mesh>
    <mesh position={[0,-0.32,0]}><boxGeometry args={[100,0.52,1.95]} /><meshStandardMaterial color="#897464" /></mesh>
    <mesh geometry={geo.sleepers}><meshStandardMaterial color="#714634" /></mesh>
    <mesh geometry={geo.rails}><meshStandardMaterial color="#555554" metalness={0.4} /></mesh>
    <group ref={train}>
      <mesh geometry={geo.carriages}><meshStandardMaterial color="#f8d599" /></mesh>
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
        {Array.from({length:9},(_,i)=><mesh key={i}><sphereGeometry args={[1,10,8]}/><meshBasicMaterial transparent depthWrite={false} color="#fff5e4"/></mesh>)}
      </group>
    </group>
  </group>
}
