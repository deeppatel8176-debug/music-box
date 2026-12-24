import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'

let logFile = ''

export function initLogger(): void {
  const dir = path.join(app.getPath('userData'), 'logs')
  fs.mkdirSync(dir, { recursive: true })
  logFile = path.join(dir, 'musicbox.log')
}

function write(level: string, message: string, extra?: unknown): void {
  const line = `[${new Date().toISOString()}] [${level}] ${message}${
    extra !== undefined ? ` ${safe(extra)}` : ''
  }\n`
  try {
    if (logFile) fs.appendFileSync(logFile, line)
  } catch {
    // ignore disk errors while logging
  }
  if (level === 'ERROR') console.error(message, extra ?? '')
  else console.log(message, extra ?? '')
}

function safe(value: unknown): string {
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

export const logger = {
  info: (message: string, extra?: unknown) => write('INFO', message, extra),
  warn: (message: string, extra?: unknown) => write('WARN', message, extra),
  error: (message: string, extra?: unknown) => write('ERROR', message, extra)
}

export function getLogPath(): string {
  return logFile
}
