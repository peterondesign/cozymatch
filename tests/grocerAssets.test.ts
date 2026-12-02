import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { grocerCatalog } from '../src/grocerCatalog'

describe('grocery models', () => {
  it('maps ingredient models to embedded GLBs below the triangle budget', () => {
    const paths = grocerCatalog.flatMap(item => item.glbPath ? [item.glbPath] : [])
    for (const path of paths) {
      const buffer = readFileSync(join(process.cwd(), 'public', path.slice(1)))
      expect(buffer.toString('ascii', 0, 4), path).toBe('glTF')
      expect(buffer.readUInt32LE(8), path).toBe(buffer.length)
      const length = buffer.readUInt32LE(12)
      const gltf = JSON.parse(buffer.toString('utf8', 20, 20 + length))
      expect(gltf.buffers.every((entry: { uri?: string }) => !entry.uri), path).toBe(true)
      expect(gltf.images.every((entry: { uri?: string }) => !entry.uri), path).toBe(true)
      const triangles = gltf.meshes.flatMap((mesh: { primitives: Array<{ indices: number }> }) => mesh.primitives)
        .reduce((total: number, primitive: { indices: number }) => total + gltf.accessors[primitive.indices].count / 3, 0)
      expect(triangles, path).toBeLessThanOrEqual(5000)
    }
  })

  it('uses a generated sugar model', () => {
    expect(grocerCatalog.find(item => item.id === 'sugar')?.glbPath).toBe('/assets/grocer/sugar.glb')
  })

  it('keeps generated scene fixtures within the web budget', () => {
    for (const name of ['wooden-rack', 'shopping-cart', 'clerk']) {
      const buffer = readFileSync(join(process.cwd(), 'public', 'assets', 'grocer', `${name}.glb`))
      const length = buffer.readUInt32LE(12)
      const gltf = JSON.parse(buffer.toString('utf8', 20, 20 + length))
      const triangles = gltf.meshes.flatMap((mesh: { primitives: Array<{ indices: number }> }) => mesh.primitives)
        .reduce((total: number, primitive: { indices: number }) => total + gltf.accessors[primitive.indices].count / 3, 0)
      expect(triangles, name).toBeLessThanOrEqual(5000)
      expect(buffer.length, name).toBeLessThanOrEqual(200_000)
    }
  })
})
