/**
 * iOS WebKit (Safari / Edge / Chrome on iOS) can return `null` from
 * `gl.getShaderPrecisionFormat(...)` during WebGL context creation or rapid SPA
 * scene switches, which crashes Three.js `WebGLCapabilities` with:
 * `null is not an object (evaluating 'gl.getShaderPrecisionFormat(...).precision')`.
 *
 * Returning a standard IEEE-754 precision fallback prevents the crash.
 */
export function installWebGLGuards(): void {
  if (typeof window === 'undefined') return

  const patchProto = (proto: WebGLRenderingContext | WebGL2RenderingContext | undefined) => {
    if (!proto || typeof proto.getShaderPrecisionFormat !== 'function') return
    const original = proto.getShaderPrecisionFormat
    if ((original as { __cozyPatched?: boolean }).__cozyPatched) return

    const wrapped = function (
      this: WebGLRenderingContext | WebGL2RenderingContext,
      shaderType: number,
      precisionType: number,
    ) {
      const result = original.call(this, shaderType, precisionType)
      if (result) return result
      // Fallback matching standard WebGL highp / mediump float precision
      const isHigh = precisionType === this.HIGH_FLOAT || precisionType === this.HIGH_INT
      return {
        rangeMin: isHigh ? 127 : 15,
        rangeMax: isHigh ? 127 : 15,
        precision: isHigh ? 23 : 10,
      } as WebGLShaderPrecisionFormat
    }
    ;(wrapped as { __cozyPatched?: boolean }).__cozyPatched = true
    proto.getShaderPrecisionFormat = wrapped
  }

  patchProto(window.WebGLRenderingContext?.prototype)
  patchProto(window.WebGL2RenderingContext?.prototype)
}
