/** Zoom is the number of device pixels per art pixel, so it MUST stay whole. */
export const MIN_ZOOM = 1
export const MAX_ZOOM = 8
/** Art pixels the view starts out showing from top to bottom, roughly. */
const STARTING_HEIGHT = 400

export const clampZoom = (zoom: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(zoom)))

export const startingZoom = (cssHeight: number, dpr: number) => clampZoom((cssHeight * dpr) / STARTING_HEIGHT)

/** The buffer that covers a space at a zoom. It may overhang by part of an art pixel. */
export const viewAt = (css: { width: number; height: number }, dpr: number, zoom: number) => ({
  width: Math.ceil((css.width * dpr) / zoom),
  height: Math.ceil((css.height * dpr) / zoom),
})
