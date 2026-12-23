/** Tiny5 (OFL, see public/tiny5-OFL.txt) turned into hard-edged pixel runs, for labels and speech. */
import '@fontsource/tiny5/400.css'
import { useEffect, useState } from 'react'
import { type Paint, type Run, toRuns } from './pixels'

/** The one size at which Tiny5 lands on whole pixels. */
const FONT = '8px Tiny5'
/** Rows of a capital letter. */
export const CAP_HEIGHT = 5
/** Rows an accent can reach above a capital, and a tail below the line. */
export const ASCENT = 4
export const DESCENT = 1

/** One character from each of the font's files, so that all of them load. */
const SAMPLE = 'Aāΐαѣяễա'
/** What the font can draw. Anything else would fall back to a smooth system font. */
const MISSING = /[^ -~\u00a0-\u024f\u0370-\u03ff\u0400-\u04ff\u1e00-\u1fff\u2010-\u2027\u20ac\u2122]/gu

export const readable = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').replace(MISSING, '?')

let loading: Promise<unknown> | undefined

/** Text MUST NOT be measured or drawn before this settles. */
export const loadFont = () => {
  loading ??= document.fonts.load(FONT, SAMPLE)
  return loading
}

export function useFont(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let mounted = true
    loadFont().then(() => mounted && setReady(true))
    return () => {
      mounted = false
    }
  }, [])
  return ready
}

let shared: CanvasRenderingContext2D | undefined

function context(width = 1, height = 1) {
  shared ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
  const { canvas } = shared
  if (canvas.width < width) canvas.width = width
  if (canvas.height < height) canvas.height = height
  shared.font = FONT
  return shared
}

/** The advance includes the gap after the last letter. */
export const textWidth = (text: string) => Math.max(0, Math.ceil(context().measureText(readable(text)).width) - 1)

/** `y` is the top of a capital letter. */
export function textRuns(text: string, x: number, y: number, paint: Paint): Run[] {
  const width = textWidth(text)
  if (width === 0) return []
  const height = ASCENT + CAP_HEIGHT + DESCENT
  const drawing = context(width, height)
  drawing.clearRect(0, 0, width, height)
  drawing.fillText(readable(text), 0, ASCENT + CAP_HEIGHT)
  const { data } = drawing.getImageData(0, 0, width, height)
  const pixels: { x: number; y: number; paint: Paint }[] = []
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      // Half or nothing: soft edges would blur when scaled up.
      if ((data[(row * width + col) * 4 + 3] ?? 0) > 127) pixels.push({ x: col, y: row - ASCENT, paint })
    }
  }
  return toRuns(pixels, x, y)
}
