import * as THREE from 'three'

export type ParkSurfaceKind = 'foliage' | 'wood' | 'stucco' | 'roof' | 'stone' | 'cloth' | 'terrain' | 'default'

let cachedClayRoughness: THREE.CanvasTexture | null = null
let cachedClayBump: THREE.CanvasTexture | null = null
let cachedWoodBump: THREE.CanvasTexture | null = null
let cachedGrassBump: THREE.CanvasTexture | null = null
let cachedMottleMap: THREE.CanvasTexture | null = null

function seededNoise(x: number, y: number, seed: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123
  return n - Math.floor(n)
}

function getClayMicroGrainTextures() {
  if (cachedClayRoughness && cachedClayBump) {
    return { roughnessMap: cachedClayRoughness, bumpMap: cachedClayBump }
  }
  const size = 256
  const rCanvas = document.createElement('canvas')
  const bCanvas = document.createElement('canvas')
  rCanvas.width = rCanvas.height = size
  bCanvas.width = bCanvas.height = size
  const rCtx = rCanvas.getContext('2d')!
  const bCtx = bCanvas.getContext('2d')!
  const rImg = rCtx.createImageData(size, size)
  const bImg = bCtx.createImageData(size, size)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fine = seededNoise(x, y, 1)
      const med = seededNoise(Math.floor(x / 3), Math.floor(y / 3), 2)
      const grain = fine * 0.55 + med * 0.45
      const rv = Math.round(200 + grain * 36)
      const bv = Math.round(96 + grain * 64)
      const idx = (y * size + x) * 4
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv
      rImg.data[idx + 3] = 255
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv
      bImg.data[idx + 3] = 255
    }
  }
  rCtx.putImageData(rImg, 0, 0)
  bCtx.putImageData(bImg, 0, 0)

  cachedClayRoughness = new THREE.CanvasTexture(rCanvas)
  cachedClayRoughness.wrapS = cachedClayRoughness.wrapT = THREE.RepeatWrapping
  cachedClayRoughness.repeat.set(16, 16)

  cachedClayBump = new THREE.CanvasTexture(bCanvas)
  cachedClayBump.wrapS = cachedClayBump.wrapT = THREE.RepeatWrapping
  cachedClayBump.repeat.set(16, 16)

  return { roughnessMap: cachedClayRoughness, bumpMap: cachedClayBump }
}

function getWoodGrainBumpMap() {
  if (cachedWoodBump) return cachedWoodBump
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    // Subtle V-groove plank seam every 64px
    const seamDist = Math.min(y % 64, 64 - (y % 64))
    const groove = seamDist < 3 ? (seamDist / 3) * 0.55 : 1.0
    for (let x = 0; x < size; x++) {
      const streak = Math.sin(y * 0.35 + Math.sin(x * 0.04) * 3.0) * 0.5 + 0.5
      const grain = seededNoise(Math.floor(x / 4), y, 7) * 0.35 + streak * 0.65
      const v = Math.round((85 + grain * 110) * groove)
      const idx = (y * size + x) * 4
      img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = v
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  cachedWoodBump = new THREE.CanvasTexture(canvas)
  cachedWoodBump.wrapS = cachedWoodBump.wrapT = THREE.RepeatWrapping
  cachedWoodBump.repeat.set(4, 4)
  return cachedWoodBump
}

function getGrassBumpMap() {
  if (cachedGrassBump) return cachedGrassBump
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)
  // Tactile short grass blades + soft soil micro-clumps
  for (let i = 0; i < 650; i++) {
    const x = seededNoise(i, 1, 23) * size
    const y = seededNoise(i, 2, 29) * size
    const h = 4 + seededNoise(i, 3, 31) * 9
    const tilt = (seededNoise(i, 4, 37) - 0.5) * 5
    const bright = Math.round(135 + seededNoise(i, 5, 41) * 95)
    ctx.strokeStyle = `rgb(${bright},${bright},${bright})`
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + tilt, y - h)
    ctx.stroke()
  }
  cachedGrassBump = new THREE.CanvasTexture(canvas)
  cachedGrassBump.wrapS = cachedGrassBump.wrapT = THREE.RepeatWrapping
  cachedGrassBump.repeat.set(24, 24)
  return cachedGrassBump
}

export function getPainterlyMottleTexture() {
  if (cachedMottleMap) return cachedMottleMap
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#f2f0e6'
  ctx.fillRect(0, 0, size, size)
  // Soft low-frequency cloud-like painterly mottling patches
  for (let i = 0; i < 42; i++) {
    const cx = seededNoise(i, 1, 11) * size
    const cy = seededNoise(i, 2, 13) * size
    const r = 24 + seededNoise(i, 3, 17) * 54
    const warm = i % 2 === 0
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    grad.addColorStop(0, warm ? 'rgba(255, 242, 206, 0.22)' : 'rgba(202, 214, 184, 0.20)')
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }
  cachedMottleMap = new THREE.CanvasTexture(canvas)
  cachedMottleMap.wrapS = cachedMottleMap.wrapT = THREE.RepeatWrapping
  cachedMottleMap.colorSpace = THREE.SRGBColorSpace
  return cachedMottleMap
}

/**
 * Injects polymer-clay shader micro-response into MeshStandardMaterial / MeshPhysicalMaterial:
 * - Half-Lambert light wrap & warm pastel subsurface back-scatter rim on foliage
 * - Cool periwinkle/lavender shadow albedo shift vs warm golden-cream lit shift
 * - Soft curvature-like upward edge lightening + concave underside cavity warmth
 */
function applyClayLightWrapShader(mat: THREE.MeshStandardMaterial, kind: ParkSurfaceKind) {
  const isFoliage = kind === 'foliage'
  const isStoneOrWood = kind === 'stone' || kind === 'wood' || kind === 'roof'
  const isTerrain = kind === 'terrain'
  mat.customProgramCacheKey = () => `park-clay-v2-${kind}`
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      // Warm-to-cool shadow ramp & velvety rim response (polymer-clay look)
      float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
      vec3 coolShadow = vec3(0.478, 0.510, 0.651); // #7a82a6 periwinkle shadow tint
      vec3 warmLit    = vec3(1.000, 0.890, 0.702); // #ffe3b3 golden-cream lit tint
      float shadowMask = smoothstep(0.42, 0.06, lum);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * mix(vec3(1.0), coolShadow * 1.38, 0.34), shadowMask);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * mix(vec3(1.0), warmLit, 0.16), smoothstep(0.48, 0.92, lum));

      ${
        isTerrain
          ? `
      // Lamina-style Fresnel velvet rim + TextureSplat-style multi-tone grass/moss/dirt micro-variation + fine noise grain
      vec3 viewDirT = normalize(vViewPosition);
      float fresT = 1.0 - max(dot(normalize(normal), viewDirT), 0.0);
      float splatMottle = sin(vViewPosition.x * 1.3 + vViewPosition.z * 0.9) * cos(vViewPosition.x * 0.7 - vViewPosition.z * 1.1);
      float grassGrain = fract(sin(dot(floor(gl_FragCoord.xy * 0.5), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      vec3 mossTint = vec3(0.90, 0.98, 0.82);
      vec3 sunGrassTint = vec3(1.07, 1.04, 0.89);
      gl_FragColor.rgb *= mix(mossTint, sunGrassTint, splatMottle * 0.5 + 0.5);
      gl_FragColor.rgb += grassGrain * 0.032;
      gl_FragColor.rgb += vec3(0.98, 0.94, 0.82) * (fresT * fresT * 0.12);
      `
          : ''
      }

      ${
        isFoliage
          ? `
      // Half-Lambert soft wrap + pastel subsurface back-scatter rim on foliage
      vec3 viewDir = normalize(vViewPosition);
      float rim = 1.0 - max(dot(normalize(normal), viewDir), 0.0);
      float softRim = rim * rim * 0.28;
      gl_FragColor.rgb += gl_FragColor.rgb * vec3(1.08, 0.96, 0.88) * softRim;
      `
          : ''
      }
      ${
        isStoneOrWood
          ? `
      // Soft edge-curvature wear: slight warm highlight on grazing ridges
      vec3 viewDirW = normalize(vViewPosition);
      float edgeWear = 1.0 - max(dot(normalize(normal), viewDirW), 0.0);
      gl_FragColor.rgb *= (1.0 + edgeWear * edgeWear * 0.09);
      `
          : ''
      }
      #include <dithering_fragment>
      `,
    )
  }
}

export function classifyMaterialKind(name: string, slotHint?: string): ParkSurfaceKind {
  const n = `${name} ${slotHint ?? ''}`.toLowerCase()
  if (n.includes('cherry') || n.includes('oak') || n.includes('bush') || n.includes('leaf') || n.includes('foliage') || n.includes('canopy') || n.includes('hedge')) return 'foliage'
  if (n.includes('roof') || n.includes('shingle') || n.includes('tile') || n.includes('awning')) return 'roof'
  if (n.includes('wood') || n.includes('bridge') || n.includes('bench') || n.includes('fence') || n.includes('kiosk') || n.includes('plank') || n.includes('timber')) return 'wood'
  if (n.includes('wall') || n.includes('plaster') || n.includes('stucco') || n.includes('grocer')) return 'stucco'
  if (n.includes('rock') || n.includes('boulder') || n.includes('stone') || n.includes('curb')) return 'stone'
  if (n.includes('cloth') || n.includes('fabric') || n.includes('top') || n.includes('pants')) return 'cloth'
  if (n.includes('terrain') || n.includes('grass') || n.includes('ground')) return 'terrain'
  return 'default'
}

export function upgradeParkMaterial(material: THREE.Material, slotHint?: string): THREE.Material {
  if (!(material instanceof THREE.MeshStandardMaterial)) return material
  if (material.name === 'LeafNeon') {
    const c = material.clone()
    c.color.set('#f4efd8')
    c.emissive.set('#ffecc2')
    c.emissiveIntensity = 0.55
    return c
  }
  if (material.name === 'GrocerGlass') {
    const c = material.clone()
    c.transparent = true
    c.opacity = 0.42
    c.depthWrite = false
    c.roughness = 0.28
    c.metalness = 0
    return c
  }

  const kind = classifyMaterialKind(material.name, slotHint)
  const { roughnessMap, bumpMap } = getClayMicroGrainTextures()

  const phys = new THREE.MeshStandardMaterial({
    name: material.name,
    color: material.color.clone(),
    map: material.map,
    normalMap: material.normalMap,
    aoMap: material.aoMap,
    emissive: material.emissive.clone(),
    emissiveMap: material.emissiveMap,
    emissiveIntensity: material.emissiveIntensity,
    transparent: material.transparent,
    opacity: material.opacity,
    alphaTest: material.alphaTest,
    side: material.side,
    metalness: 0.0,
    roughness: 0.86,
  })

  if (!phys.roughnessMap) phys.roughnessMap = roughnessMap
  if (!phys.bumpMap && !phys.normalMap) {
    phys.bumpMap = kind === 'wood' ? getWoodGrainBumpMap() : kind === 'terrain' ? getGrassBumpMap() : bumpMap
    phys.bumpScale = kind === 'wood' ? 0.024 : kind === 'terrain' ? 0.036 : 0.012
  }

  switch (kind) {
    case 'stucco':
      phys.roughness = 0.94
      break
    case 'wood':
      phys.roughness = 0.58
      break
    case 'foliage':
    case 'cloth':
      phys.roughness = 0.84
      break
    case 'roof':
      phys.roughness = 0.78
      break
    case 'stone':
      phys.roughness = 0.9
      break
    case 'terrain':
      phys.roughness = 0.92
      break
    default:
      phys.roughness = 0.85
      break
  }

  applyClayLightWrapShader(phys, kind)
  return phys
}
