import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { isAllowedFilePath, isPathInside } from '../shared/pathGuard'

describe('path guard', () => {
  it('allows files inside a selected music folder', () => {
    const root = path.resolve('D:/Music')
    const file = path.resolve('D:/Music/Gujarati/song.mp3')
    expect(isPathInside(file, root)).toBe(true)
    expect(isAllowedFilePath(file, [root])).toBe(true)
  })

  it('rejects files outside selected folders', () => {
    const root = path.resolve('D:/Music')
    const file = path.resolve('D:/Other/secret.mp3')
    expect(isAllowedFilePath(file, [root])).toBe(false)
  })
})
