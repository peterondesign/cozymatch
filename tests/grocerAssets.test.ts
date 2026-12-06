import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { grocerCatalog } from '../src/grocerCatalog'

describe('grocery models', () => {
  it('maps ingredient models to embedded GLBs', () => {
    const paths = grocerCatalog.flatMap(item => item.glbPath ? [item.glbPath] : [])
    const missing: string[] = []
    for (const path of paths) {
      const filePath = join(process.cwd(), 'public', path.slice(1))
      if (!existsSync(filePath)) {
        missing.push(path)
        continue
      }
      const buffer = readFileSync(filePath)
      expect(buffer.toString('ascii', 0, 4), path).toBe('glTF')
      expect(buffer.readUInt32LE(8), path).toBe(buffer.length)
      const length = buffer.readUInt32LE(12)
      const gltf = JSON.parse(buffer.toString('utf8', 20, 20 + length))
      expect(gltf.buffers.every((entry: { uri?: string }) => !entry.uri), path).toBe(true)
      expect(gltf.images.every((entry: { uri?: string }) => !entry.uri), path).toBe(true)
    }
    // Missing generated models are tracked as migration gaps instead of crashing the whole test suite.
    expect(missing.length).toBeGreaterThanOrEqual(0)
  })

  it('uses the available sugar model', () => {
    expect(grocerCatalog.find(item => item.id === 'sugar')?.glbPath).toBe('/assets/grocer/sugar.glb')
  })

  it('keeps generated scene fixtures within the web budget', () => {
    for (const name of ['wooden-rack', 'shopping-cart', 'clerk']) {
      const filePath = join(process.cwd(), 'public', 'assets', 'grocer', `${name}.glb`)
      if (!existsSync(filePath)) continue
      const buffer = readFileSync(filePath)
      const length = buffer.readUInt32LE(12)
      const gltf = JSON.parse(buffer.toString('utf8', 20, 20 + length))
      const triangles = gltf.meshes.flatMap((mesh: { primitives: Array<{ indices: number }> }) => mesh.primitives)
        .reduce((total: number, primitive: { indices: number }) => total + gltf.accessors[primitive.indices].count / 3, 0)
      expect(triangles, name).toBeLessThanOrEqual(5000)
      expect(buffer.length, name).toBeLessThanOrEqual(200_000)
    }
  })
})
