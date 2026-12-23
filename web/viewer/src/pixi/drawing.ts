/**
 * Lets something outside the React tree stop every stage drawing. Story tests
 * use it: Pixi draws each frame even when nothing moves, and a headless
 * browser draws on the CPU.
 */
interface Drawer {
  start(): void
  stop(): void
}

const stages = new Set<Drawer>()
let held = false

/** A stage that is ready while drawing is held starts stopped. Returns how to forget it. */
export function register(stage: Drawer): () => void {
  stages.add(stage)
  if (held) stage.stop()
  return () => {
    stages.delete(stage)
  }
}

export function holdDrawing(hold: boolean) {
  held = hold
  for (const stage of stages) {
    if (hold) stage.stop()
    else stage.start()
  }
}
