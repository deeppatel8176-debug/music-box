/// <reference types="vite/client" />

import type { MusicBoxApi } from '../electron/preload'

declare global {
  interface Window {
    musicbox: MusicBoxApi
  }
}

export {}
