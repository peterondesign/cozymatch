import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { createProduce, PRODUCE_ORDER } from './produce'

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(innerWidth, innerHeight)
renderer.setPixelRatio(1)
renderer.shadowMap.enabled = true
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 0.95
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color('#f6dfba')
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.3
scene.add(new THREE.HemisphereLight('#fff1d8', '#b57a4a', 0.85))
const key = new THREE.DirectionalLight('#ffe6c4', 1.9)
key.position.set(-6, 12, 9); key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
Object.assign(key.shadow.camera, { left: -12, right: 12, top: 8, bottom: -8, far: 40 })
scene.add(key)
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ color: '#f3d3aa', roughness: 0.4 }))
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true
scene.add(ground)
const params = new URLSearchParams(location.search)
const only = params.get('only')
const ids = only ? only.split(',') : PRODUCE_ORDER
const cols = only ? Math.min(ids.length, 3) : 5
ids.forEach((id, i) => {
  const g = createProduce(id as never)
  g.position.set((i % cols - (cols - 1) / 2) * 3.0, 0, Math.floor(i / cols) * 2.8 - 2.6)
  g.rotation.y = Number(params.get('rot') ?? 0)
  scene.add(g)
})
const camera = new THREE.PerspectiveCamera(only ? 32 : 40, innerWidth / innerHeight, 0.1, 100)
camera.position.set(0, only ? 3.4 : 9, only ? 6.6 : 9)
camera.lookAt(0, 0.4, only ? -0.2 : -1)
renderer.render(scene, camera)
;(window as unknown as { ready: boolean }).ready = true
