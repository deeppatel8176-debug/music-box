import { net, protocol } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { allowedRoots, getSongById } from './db/database'
import { isAllowedFilePath } from '../shared/pathGuard'
import { logger } from './logger'

export function registerMediaProtocol(): void {
  protocol.handle('musicbox', async (request) => {
    try {
      const url = new URL(request.url)
      const kind = url.hostname
      const target = decodeURIComponent(url.pathname.replace(/^\//, ''))
      if (kind === 'song') {
        const id = Number(target)
        const song = getSongById(id)
        if (!song) return new Response('Not found', { status: 404 })
        if (!fs.existsSync(song.filePath)) return new Response('Missing file', { status: 404 })
        if (!isAllowedFilePath(song.filePath, allowedRoots())) {
          logger.warn('Blocked media request outside library', { path: song.filePath })
          return new Response('Forbidden', { status: 403 })
        }
        return net.fetch(pathToFileURL(song.filePath).toString())
      }
      if (kind === 'art') {
        const filePath = url.searchParams.get('p') || decodeURIComponent(target)
        if (!filePath || !fs.existsSync(filePath)) return new Response('Not found', { status: 404 })
        const ext = path.extname(filePath).toLowerCase()
        if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
          return new Response('Forbidden', { status: 403 })
        }
        return net.fetch(pathToFileURL(filePath).toString())
      }
      return new Response('Bad request', { status: 400 })
    } catch (error) {
      logger.error('Protocol error', { error: String(error) })
      return new Response('Error', { status: 500 })
    }
  })
}

export function songUrl(id: number): string {
  return `musicbox://song/${id}`
}

export function artUrl(filePath: string | null): string | null {
  if (!filePath) return null
  return `musicbox://art/${encodeURIComponent(filePath)}`
}
