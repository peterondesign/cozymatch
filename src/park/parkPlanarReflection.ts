import * as THREE from 'three'

/**
 * Planar mirror reflection for a horizontal water plane, ported from three's Reflector.
 *
 * Call `render` from the water mesh's `onBeforeRender`: it draws the scene from a camera mirrored
 * across the plane into a half-resolution target. The water shader samples `texture` through
 * `textureMatrix` (which already includes the mesh's world transform, so use local positions).
 * The oblique near plane clips everything below the surface, e.g. the riverbed.
 */
export class PlanarReflection {
  readonly texture: THREE.Texture
  readonly textureMatrix = new THREE.Matrix4()

  private readonly scale: number
  private readonly clipBias: number
  private readonly target = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType })
  private readonly virtualCamera = new THREE.PerspectiveCamera()
  private readonly plane = new THREE.Plane()
  private readonly normal = new THREE.Vector3()
  private readonly mirrorPos = new THREE.Vector3()
  private readonly cameraPos = new THREE.Vector3()
  private readonly view = new THREE.Vector3()
  private readonly lookTarget = new THREE.Vector3()
  private readonly lookAt = new THREE.Vector3()
  private readonly rotation = new THREE.Matrix4()
  private readonly clipPlane = new THREE.Vector4()
  private readonly q = new THREE.Vector4()
  private readonly drawSize = new THREE.Vector2()
  private readonly bias = new THREE.Matrix4().set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1,
  )

  constructor(scale = 0.5, clipBias = 0.003) {
    this.scale = scale
    this.clipBias = clipBias
    this.texture = this.target.texture
  }

  dispose() {
    this.target.dispose()
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, mirror: THREE.Object3D) {
    this.resize(renderer)

    this.mirrorPos.setFromMatrixPosition(mirror.matrixWorld)
    this.cameraPos.setFromMatrixPosition(camera.matrixWorld)
    this.rotation.extractRotation(mirror.matrixWorld)
    this.normal.set(0, 0, 1).applyMatrix4(this.rotation)

    // Skip when the mirror faces away from the camera
    this.view.subVectors(this.mirrorPos, this.cameraPos)
    if (this.view.dot(this.normal) > 0) return

    this.view.reflect(this.normal).negate().add(this.mirrorPos)
    this.rotation.extractRotation(camera.matrixWorld)
    this.lookAt.set(0, 0, -1).applyMatrix4(this.rotation).add(this.cameraPos)
    this.lookTarget.subVectors(this.mirrorPos, this.lookAt).reflect(this.normal).negate().add(this.mirrorPos)

    const vc = this.virtualCamera
    vc.position.copy(this.view)
    vc.up.set(0, 1, 0).applyMatrix4(this.rotation).reflect(this.normal)
    vc.lookAt(this.lookTarget)
    vc.far = (camera as THREE.PerspectiveCamera).far
    vc.updateMatrixWorld()
    vc.projectionMatrix.copy((camera as THREE.PerspectiveCamera).projectionMatrix)

    this.textureMatrix.copy(this.bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse).multiply(mirror.matrixWorld)

    // Oblique near plane (Lengyel) so only geometry above the water contributes to the reflection
    this.plane.setFromNormalAndCoplanarPoint(this.normal, this.mirrorPos).applyMatrix4(vc.matrixWorldInverse)
    this.clipPlane.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant)
    const pm = vc.projectionMatrix.elements
    this.q.x = (Math.sign(this.clipPlane.x) + pm[8]) / pm[0]
    this.q.y = (Math.sign(this.clipPlane.y) + pm[9]) / pm[5]
    this.q.z = -1.0
    this.q.w = (1.0 + pm[10]) / pm[14]
    this.clipPlane.multiplyScalar(2.0 / this.clipPlane.dot(this.q))
    pm[2] = this.clipPlane.x
    pm[6] = this.clipPlane.y
    pm[10] = this.clipPlane.z + 1.0 - this.clipBias
    pm[14] = this.clipPlane.w

    // Render the mirrored view; the mirror itself is hidden and shadow maps are reused from the main pass
    const previousTarget = renderer.getRenderTarget()
    const previousShadowAutoUpdate = renderer.shadowMap.autoUpdate
    const mirrorWasVisible = mirror.visible
    mirror.visible = false
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(this.target)
    renderer.state.buffers.depth.setMask(true)
    renderer.render(scene, vc)
    renderer.shadowMap.autoUpdate = previousShadowAutoUpdate
    renderer.setRenderTarget(previousTarget)
    mirror.visible = mirrorWasVisible
  }

  private resize(renderer: THREE.WebGLRenderer) {
    renderer.getDrawingBufferSize(this.drawSize)
    const w = Math.max(64, Math.round(this.drawSize.x * this.scale))
    const h = Math.max(64, Math.round(this.drawSize.y * this.scale))
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h)
  }
}
