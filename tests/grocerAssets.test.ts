import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { grocerCatalog } from '../src/grocerCatalog'

describe('grocery models', () => {
  it('maps ingredient models to embedded GLBs', () => {
    const paths = grocerCatalog.flatMap(item => item.glbPath ? [item.glbPath] : [])
    for (const path of paths) {
      const buffer = readFileSync(join(process.cwd(), 'public', path.slice(1)))
      expect(buffer.toString('ascii', 0, 4), path).toBe('glTF')
      expect(buffer.readUInt32LE(8), path).toBe(buffer.length)
      const length = buffer.readUInt32LE(12)
      const gltf = JSON.parse(buffer.toString('utf8', 20, 20 + length))
      expect(gltf.buffers.every((entry: { uri?: string }) => !entry.uri), path).toBe(true)
      expect(gltf.images.every((entry: { uri?: string }) => !entry.uri), path).toBe(true)
    }
  })

  it('keeps sugar procedural until its model is supplied', () => {
    expect(grocerCatalog.find(item => item.id === 'sugar')?.glbPath).toBeNull()
  })
})
