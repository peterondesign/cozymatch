import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { exportMesh } from 'forma-3d'

const outDir = path.join(process.cwd(), 'public', 'assets', 'cafe')
await mkdir(outDir, { recursive: true })

const models = [
  {
    name: 'chawan.glb',
    code: `
bowl = revolve([
  (0.0, 0.0),
  (0.24, 0.0),
  (0.26, 0.07),
  (0.42, 0.16),
  (0.54, 0.38),
  (0.57, 0.62),
  (0.52, 0.64),
  (0.48, 0.38),
  (0.36, 0.17),
  (0.0, 0.12),
], segs=40)
  | mat("chawan", color=(0.48, 0.54, 0.37), roughness=0.62, metallic=0.04)
`,
  },
  {
    name: 'matcha-tin.glb',
    code: `
tin = revolve([
  (0.0, 0.0),
  (0.25, 0.0),
  (0.26, 0.04),
  (0.26, 0.58),
  (0.275, 0.59),
  (0.275, 0.72),
  (0.24, 0.74),
  (0.0, 0.74),
], segs=36)
  | mat("tin", color=(0.44, 0.53, 0.28), roughness=0.40, metallic=0.14)
`,
  },
  {
    name: 'wooden-tray.glb',
    code: `
tray = box(1.9, 1.05, 0.13, z0=0)
  | bevel(all, 0.025, segs=2)
  | cut(box(1.74, 0.89, 0.12, z0=0.05))
  | mat("cedar", color=(0.66, 0.44, 0.22), roughness=0.58, metallic=0.02)
`,
  },
  {
    name: 'iced-glass.glb',
    code: `
glass = revolve([
  (0.0, 0.0),
  (0.29, 0.0),
  (0.31, 0.06),
  (0.38, 0.98),
  (0.355, 0.99),
  (0.275, 0.11),
  (0.0, 0.10),
], segs=36)
  | mat("glass", color=(0.94, 0.98, 1.0), roughness=0.08, metallic=0.0)
`,
  },
  {
    name: 'cup-rack.glb',
    code: `
b1 = box(0.92, 0.50, 0.06, z0=0) | bevel(all, 0.014)
b2 = box(0.92, 0.50, 0.06, z0=0.42) | bevel(all, 0.014)
p1 = cyl(0.03, 0.52, segs=16, at=(-0.38, -0.18, 0.26))
p2 = cyl(0.03, 0.52, segs=16, at=(0.38, -0.18, 0.26))
p3 = cyl(0.03, 0.52, segs=16, at=(-0.38, 0.18, 0.26))
p4 = cyl(0.03, 0.52, segs=16, at=(0.38, 0.18, 0.26))
rack = b1 | add(b2) | add(p1) | add(p2) | add(p3) | add(p4)
  | mat("wood", color=(0.66, 0.44, 0.22), roughness=0.62, metallic=0.02)
`,
  },
  {
    name: 'tea-cup.glb',
    code: `
cup = revolve([
  (0.0, 0.0),
  (0.14, 0.0),
  (0.15, 0.04),
  (0.20, 0.10),
  (0.22, 0.34),
  (0.19, 0.34),
  (0.17, 0.08),
  (0.0, 0.06),
], segs=32)
  | mat("ceramic", color=(0.93, 0.90, 0.81), roughness=0.42, metallic=0.02)
`,
  },
  {
    name: 'milk-pitcher.glb',
    code: `
body = revolve([
  (0.0, 0.0),
  (0.21, 0.0),
  (0.25, 0.14),
  (0.21, 0.48),
  (0.23, 0.58),
  (0.20, 0.58),
  (0.17, 0.10),
  (0.0, 0.07),
], segs=32)
handle = arc_tube(center=(0.22, 0, 0.32), rx=0.14, rz=0.15, start=-85, end=85, r=0.03)
pitcher = body | add(handle)
  | mat("cream_ceramic", color=(0.96, 0.93, 0.86), roughness=0.34, metallic=0.02)
`,
  },
  {
    name: 'open-sign.glb',
    code: `
sign = box(1.35, 0.10, 0.78)
  | bevel(all, 0.025, segs=2)
  | cut(box(1.18, 0.05, 0.62, at=(0, 0.04, 0)))
  | mat("sign_wood", color=(0.54, 0.35, 0.19), roughness=0.70, metallic=0.02)
`,
  },
]

for (const model of models) {
  const glb = await exportMesh(model.code, 'glb')
  const dest = path.join(outDir, model.name)
  await writeFile(dest, Buffer.from(glb))
  console.log(`forma-3d: wrote ${path.relative(process.cwd(), dest)} (${glb.byteLength} bytes)`)
}
