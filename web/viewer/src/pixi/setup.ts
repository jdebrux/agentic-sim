import { extend } from '@pixi/react'
import { Container, Graphics, Sprite, TextureStyle } from 'pixi.js'

/**
 * Global Pixi configuration for pixel art. Imported for its side effects by
 * PixelStage, so any component rendered inside a stage gets these defaults.
 *
 * - Nearest-neighbour sampling on every texture, so sprites never blur.
 * - Only the Pixi classes registered here are usable as <pixi*> JSX elements
 *   (@pixi/react's `extend` keeps the bundle to what we actually draw).
 */
TextureStyle.defaultOptions.scaleMode = 'nearest'

extend({ Container, Graphics, Sprite })
