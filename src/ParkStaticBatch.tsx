import { useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, MeshStandardMaterial } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Bake only opaque, untextured, nonanimated scenery; dynamic groups opt out. */
export function ParkStaticBatch({ children }: { children: ReactNode }) {
  const root = useRef<Group>(null)
  const gl = useThree(state => state.gl)
  useLayoutEffect(() => {
    if (!root.current) return
    const group = root.current
    group.updateWorldMatrix(true, true)
    const inverse = new Matrix4().copy(group.matrixWorld).invert()
    const buckets = new Map<string, { material: MeshStandardMaterial; cast: boolean; receive: boolean; geometries: BufferGeometry[] }>()
    const originals: Mesh[] = []
    const visit = (node: import('three').Object3D) => {
      if (node.userData.dynamic || !node.visible) return
      if (node instanceof Mesh && node.material instanceof MeshStandardMaterial) {
        const material = node.material
        if (!material.map && !material.transparent && material.emissive.getHex() === 0 && !node.morphTargetInfluences) {
          const key = `${material.roughness}|${material.metalness}|${material.side}|${material.flatShading}|${node.castShadow}|${node.receiveShadow}`
          let bucket = buckets.get(key)
          if (!bucket) {
            const copy = material.clone()
            copy.color.set('#ffffff')
            copy.vertexColors = true
            bucket = { material: copy, cast: node.castShadow, receive: node.receiveShadow, geometries: [] }
            buckets.set(key, bucket)
          }
          const geometry = (node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone())
          geometry.applyMatrix4(new Matrix4().multiplyMatrices(inverse, node.matrixWorld))
          for (const name of Object.keys(geometry.attributes)) if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name)
          const colors = new Float32Array(geometry.attributes.position.count * 3)
          for (let i = 0; i < colors.length; i += 3) {
            colors[i] = material.color.r; colors[i + 1] = material.color.g; colors[i + 2] = material.color.b
          }
          geometry.setAttribute('color', new BufferAttribute(colors, 3))
          bucket.geometries.push(geometry)
          originals.push(node)
        }
      }
      for (const child of node.children) visit(child)
    }
    visit(group)
    const batches: Mesh[] = []
    for (const bucket of buckets.values()) {
      const geometry = mergeGeometries(bucket.geometries, false)
      for (const part of bucket.geometries) part.dispose()
      if (!geometry) throw new Error('Unable to batch static park scenery')
      geometry.computeBoundingSphere()
      const mesh = new Mesh(geometry, bucket.material)
      mesh.name = 'Batched static park scenery'
      mesh.castShadow = bucket.cast
      mesh.receiveShadow = bucket.receive
      group.add(mesh)
      batches.push(mesh)
    }
    originals.forEach(mesh => { mesh.visible = false })
    gl.shadowMap.needsUpdate = true
    return () => {
      originals.forEach(mesh => { mesh.visible = true })
      batches.forEach(mesh => { group.remove(mesh); mesh.geometry.dispose(); (mesh.material as MeshStandardMaterial).dispose() })
    }
  }, [gl])
  return <group ref={root}>{children}</group>
}
