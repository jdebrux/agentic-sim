export interface IntegerScaleInput {
  /** Space available to the stage, in CSS pixels. */
  availableCssWidth: number
  availableCssHeight: number
  /** Size of the low-resolution render buffer, in logical (art) pixels. */
  logicalWidth: number
  logicalHeight: number
  devicePixelRatio: number
  /** Force a scale (device pixels per logical pixel) instead of fitting. */
  fixedScale?: number | undefined
}

export interface IntegerScale {
  /** Device pixels per logical pixel. Always a positive integer. */
  scale: number
  /** CSS size that makes the canvas cover exactly `logical * scale` device pixels. */
  cssWidth: number
  cssHeight: number
}

/**
 * Chooses the largest integer upscale of the logical buffer that fits the
 * available space, measured in *device* pixels so each art pixel becomes an
 * exact N×N block on screen at any devicePixelRatio (1, 1.25, 2, 3, …).
 * Never returns a scale below 1: a stage too small to fit is cropped, not blurred.
 */
export function integerScale(input: IntegerScaleInput): IntegerScale {
  const { logicalWidth, logicalHeight, devicePixelRatio: dpr } = input
  if (logicalWidth <= 0 || logicalHeight <= 0) throw new RangeError('logical size must be positive')
  if (dpr <= 0) throw new RangeError('devicePixelRatio must be positive')

  const fitted = Math.floor(
    Math.min((input.availableCssWidth * dpr) / logicalWidth, (input.availableCssHeight * dpr) / logicalHeight),
  )
  const scale = Math.max(1, Math.floor(input.fixedScale ?? fitted))

  return {
    scale,
    cssWidth: (logicalWidth * scale) / dpr,
    cssHeight: (logicalHeight * scale) / dpr,
  }
}
