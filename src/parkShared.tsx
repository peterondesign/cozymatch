import { useFrame } from '@react-three/fiber'
import { useMemo, type ReactNode } from 'react'
import { CanvasTexture, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three'
import { toWorld, type Px } from './parkLayout'

export const wood = '#a8723f'
export const darkWood = '#6f4a2a'
export const sand = '#f3d3a4'

/** Place children on the ground at a reference-image pixel. */
export function At({ px, y = 0, rotY = 0, scale = 1, children }: { px: Px; y?: number; rotY?: number; scale?: number | [number, number, number]; children: ReactNode }) {
  const p = toWorld(px)
  return <group position={[p.x, y, p.z]} rotation={[0, rotY, 0]} scale={scale}>{children}</group>
}

/** 0..1 night blend shared by lights and glowing props, updated by the scene. */
export const nightRef = { current: 0 }
export const lampBrightness = { current: 1 }

export function useGlow(base: number, nightBoost: number, color = '#ffd98a', emissive = '#ffb84a') {
  const material = useMemo(() => new MeshStandardMaterial({ color, emissive: new Color(emissive), emissiveIntensity: base, roughness: 0.5 }), [base, color, emissive])
  useFrame(() => { material.emissiveIntensity = (base + nightBoost * nightRef.current) * lampBrightness.current })
  return material
}

/** Small canvas-drawn signs and fabrics keep the world code-only. */
export function useCanvasTexture(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w = 256, h = 128, repeat?: [number, number]) {
  return useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    draw(canvas.getContext('2d')!, w, h)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    if (repeat) { texture.wrapS = texture.wrapT = RepeatWrapping; texture.repeat.set(...repeat) }
    return texture
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

export function drawLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.6)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, -size)
  ctx.bezierCurveTo(size * 0.9, -size * 0.5, size * 0.9, size * 0.5, 0, size)
  ctx.bezierCurveTo(-size * 0.9, size * 0.5, -size * 0.9, -size * 0.5, 0, -size)
  ctx.fill()
  ctx.strokeStyle = '#ffffff99'
  ctx.lineWidth = size * 0.08
  ctx.beginPath(); ctx.moveTo(0, -size * 0.8); ctx.lineTo(0, size * 0.9); ctx.stroke()
  ctx.restore()
}
