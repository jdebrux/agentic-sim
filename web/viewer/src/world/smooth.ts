/**
 * Removes the one-tile features that raw noise leaves behind. Everything here
 * works on a square grid stored row by row.
 */

type Test = (i: number) => boolean

const neighbours = (size: number, i: number) => {
  const col = i % size
  return [col > 0 ? i - 1 : -1, col < size - 1 ? i + 1 : -1, i - size, i + size].filter(
    (n) => n >= 0 && n < size * size,
  )
}

/** Connected groups of the tiles that pass `member`. */
export function groups(size: number, member: Test): number[][] {
  const seen = new Set<number>()
  const found: number[][] = []
  for (let start = 0; start < size * size; start++) {
    if (seen.has(start) || !member(start)) continue
    const group = [start]
    seen.add(start)
    for (const i of group) {
      for (const n of neighbours(size, i)) {
        if (!seen.has(n) && member(n)) {
          seen.add(n)
          group.push(n)
        }
      }
    }
    found.push(group)
  }
  return found
}

/** Whether tile `i` belongs to a 2×2 square of members, so it isn't a spur, sliver or lone tile. */
export function isThick(size: number, i: number, member: Test): boolean {
  const col = i % size
  const row = Math.floor(i / size)
  return [-1, 0].some((dc) =>
    [-1, 0].some((dr) => {
      const c = col + dc
      const r = row + dr
      if (c < 0 || r < 0 || c + 1 >= size || r + 1 >= size) return false
      const at = r * size + c
      return member(at) && member(at + 1) && member(at + size) && member(at + size + 1)
    }),
  )
}

/** Members that are too thin, until none remain. `remove` MUST make `member` false for its tile. */
export function trim(size: number, member: Test, remove: (i: number) => void) {
  let changed = true
  while (changed) {
    changed = false
    for (let i = 0; i < size * size; i++) {
      if (member(i) && !isThick(size, i, member)) {
        remove(i)
        changed = true
      }
    }
  }
}
