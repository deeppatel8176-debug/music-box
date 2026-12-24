export function fisherYates<T>(items: T[]): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy
}

export function buildShuffleOrder(length: number, currentIndex: number): number[] {
  const rest = fisherYates(
    Array.from({ length }, (_, i) => i).filter((i) => i !== currentIndex)
  )
  return [currentIndex, ...rest]
}

export function nextShuffleIndex(order: number[], cursor: number, repeatAll: boolean): number | null {
  if (order.length === 0) return null
  if (cursor + 1 < order.length) return cursor + 1
  if (repeatAll) return 0
  return null
}

export function prevShuffleIndex(order: number[], cursor: number): number {
  if (order.length === 0) return 0
  if (cursor <= 0) return 0
  return cursor - 1
}
