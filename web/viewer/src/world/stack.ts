export interface Box {
  x: number
  y: number
  width: number
  height: number
}

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/**
 * Moves boxes up or down until none overlaps one before it in the list, which
 * MUST therefore put those that should stay put first. Gives the new tops.
 */
export function stack(boxes: readonly Box[], towards: 'up' | 'down'): number[] {
  const placed: Box[] = []
  return boxes.map((box) => {
    let { y } = box
    for (;;) {
      const hit = placed.find((other) => overlap({ ...box, y }, other))
      if (!hit) break
      y = towards === 'up' ? hit.y - box.height : hit.y + hit.height
    }
    placed.push({ ...box, y })
    return y
  })
}
