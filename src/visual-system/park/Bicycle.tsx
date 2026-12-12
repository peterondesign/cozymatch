import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'

export function Bicycle({ speed, carryingDelivery = false }: { speed: number; carryingDelivery?: boolean }) {
  const wheels = useRef<Group>(null)
  useFrame((_, dt) => {
    wheels.current?.children.forEach(wheel => { wheel.rotation.x += dt * speed * 3.6 })
  })
  return <group>
    <group ref={wheels}>
      {[-0.39, 0.45].map(z => <group key={z} position={[0, 0.27, z]}>
        <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[0.245,0.032,8,28]} /><meshStandardMaterial color="#443736" />
        </mesh>
        {[0,1,2,3].map(i => <mesh key={i} rotation={[i * Math.PI / 4,0,0]}>
          <cylinderGeometry args={[0.007,0.007,0.49,5]} /><meshStandardMaterial color="#fbda99" />
        </mesh>)}
      </group>)}
    </group>
    {[[0.45,-0.21,0.82,0.49],[0.27,-0.17,1.57,0.46],[0.46,0.02,-0.26,0.48],[0.48,0.21,0.95,0.49],[0.54,0.41,-0.17,0.56],[0.63,0.14,1.44,0.44]].map(([y,z,a,h]) =>
      <mesh key={z} position={[0,y,z]} rotation={[a,0,0]}>
        <cylinderGeometry args={[0.024,0.024,h,8]} /><meshStandardMaterial color="#299783" metalness={0.25} />
      </mesh>)}
    <mesh position={[0,0.67,-0.05]} scale={[0.14,0.052,0.16]}><sphereGeometry /><meshStandardMaterial color="#673725" /></mesh>
    <mesh position={[0,0.82,0.36]} rotation={[0,0,1.57]}><cylinderGeometry args={[0.024,0.024,0.55,10]} /><meshStandardMaterial color="#463028" /></mesh>
    <mesh position={[0,0.72,0.55]}><cylinderGeometry args={[0.19,0.14,0.19,10]} /><meshStandardMaterial color="#ce8647" /></mesh>
    {[0.65,0.7,0.75,0.8].map(y => <mesh key={y} position={[0,y,0.55]} rotation={[1.57,0,0]}>
      <torusGeometry args={[0.15 + (y-0.65)*0.25,0.011,5,16]} /><meshStandardMaterial color="#f2bb68" />
    </mesh>)}
    {carryingDelivery && (
      <group position={[0, 0.85, 0.55]}>
        {/* Insulated kraft matcha delivery cup & carrier tucked snugly in the front basket */}
        <mesh position={[0, 0.02, 0]} castShadow>
          <boxGeometry args={[0.21, 0.14, 0.19]} />
          <meshStandardMaterial color="#efe0c2" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.12, 0]} castShadow>
          <cylinderGeometry args={[0.072, 0.058, 0.18, 14]} />
          <meshStandardMaterial color="#7bb453" roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.215, 0]}>
          <sphereGeometry args={[0.072, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color="#fff8ea" transparent opacity={0.82} roughness={0.18} />
        </mesh>
        <mesh position={[0.015, 0.27, 0]} rotation={[0, 0, -0.18]}>
          <cylinderGeometry args={[0.01, 0.01, 0.14, 8]} />
          <meshStandardMaterial color="#2f7e4b" />
        </mesh>
      </group>
    )}
  </group>
}
