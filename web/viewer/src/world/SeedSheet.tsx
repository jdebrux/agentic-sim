import { useEffect, useRef } from 'react'
import { PALETTES } from '../art/palette'
import { buildScene, type Mode } from './scene'

/** A whole island flattened into one canvas, for comparing seeds. Not pixel exact. */
function Island({ seed, mode }: { seed: number; mode: Mode }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const scene = buildScene(seed, mode)
    canvas.width = scene.width
    canvas.height = scene.height
    context.fillStyle = `#${PALETTES[mode].sky.toString(16).padStart(6, '0')}`
    context.fillRect(0, 0, canvas.width, canvas.height)
    for (const { image, x, y } of scene.ground) context.drawImage(image, x, y)
    const standing = [...scene.sprites, ...scene.walkers(0)].sort((a, b) => a.depth - b.depth)
    for (const { image, x, y } of standing) context.drawImage(image, x, y)
    canvas.dataset['ready'] = 'true'
  }, [seed, mode])
  return (
    <figure style={{ margin: 0 }}>
      <canvas
        ref={ref}
        role="img"
        aria-label={`Island from seed ${seed}`}
        style={{ width: '100%', height: 'calc(50vh - 36px)', objectFit: 'contain' }}
      />
      <figcaption style={{ textAlign: 'center' }}>seed {seed}</figcaption>
    </figure>
  )
}

export function SeedSheet({ seeds, mode }: { seeds: readonly number[]; mode: Mode }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
      {seeds.map((seed) => (
        <Island key={seed} seed={seed} mode={mode} />
      ))}
    </div>
  )
}
