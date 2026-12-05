export type Mode = 'stall' | 'whisk'

/** Mutable state shared by the WebGL scene and the HUD, read every frame without re-rendering React. */
export type WhiskState = {
  /** 0..1 position of the rhythm puck, from whisk speed */
  value: number
  /** 0..1 foam built so far */
  foam: number
  done: boolean
  dragging: boolean
  fast: boolean
  /** Band of the stage the HUD leaves free, as fractions of its height: [top, bottom]. Written by the HUD. */
  clear: [number, number]
}

const fresh = () => ({ value: 0, foam: 0, done: false, dragging: false, fast: false })

export const createWhiskState = (): WhiskState => ({ ...fresh(), clear: [0.36, 0.82] })

/** Start the whisking again; the HUD's measurements are kept. */
export const resetWhisk = (state: WhiskState) => Object.assign(state, fresh())

/** The stretch of the arc meter drawn as the sweet spot. */
export const SWEET: readonly [number, number] = [0.35, 0.65]
