import { describe, expect, it } from 'vitest'
import { buildShuffleOrder, fisherYates, nextShuffleIndex, prevShuffleIndex } from '../shared/shuffle'

describe('shuffle engine', () => {
  it('keeps the current song first and includes every index once', () => {
    const order = buildShuffleOrder(10, 3)
    expect(order[0]).toBe(3)
    expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('walks the same order on next instead of reshuffling', () => {
    const order = [4, 1, 7, 0]
    expect(nextShuffleIndex(order, 0, false)).toBe(1)
    expect(nextShuffleIndex(order, 1, false)).toBe(2)
    expect(nextShuffleIndex(order, 3, false)).toBeNull()
    expect(nextShuffleIndex(order, 3, true)).toBe(0)
  })

  it('supports previous without wrapping past the start', () => {
    expect(prevShuffleIndex([2, 0, 1], 2)).toBe(1)
    expect(prevShuffleIndex([2, 0, 1], 0)).toBe(0)
  })

  it('fisher-yates returns the same items', () => {
    const input = [1, 2, 3, 4, 5]
    expect(fisherYates(input).sort()).toEqual(input)
  })
})
