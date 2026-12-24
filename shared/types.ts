export type RepeatMode = 'off' | 'one' | 'all'
export type ThemeMode = 'light' | 'dark' | 'system'
export type PlaybackMode = 'sequential' | 'shuffle'
export type SortKey = 'title' | 'artist' | 'album' | 'duration' | 'date_added' | 'play_count' | 'year'
export type SortDir = 'asc' | 'desc'

export interface Song {
  id: number
  title: string
  artist: string
  album: string
  genre: string
  duration: number
  trackNumber: number | null
  year: number | null
  filePath: string
  artworkPath: string | null
  fileSize: number
  dateAdded: string
  lastModified: string
  playCount: number
  lastPlayed: string | null
  isMissing: boolean
  isFavourite?: boolean
}

export interface FolderRecord {
  id: number
  folderPath: string
  folderName: string
  lastScanned: string | null
  isAvailable: boolean
  createdAt: string
  songCount?: number
}

export interface Playlist {
  id: number
  name: string
  description: string
  createdAt: string
  updatedAt: string
  songCount?: number
  totalDuration?: number
}

export interface ScanProgress {
  running: boolean
  phase: string
  filesDiscovered: number
  filesImported: number
  duplicates: number
  unsupported: number
  failed: number
  currentFile?: string
  cancelled?: boolean
}

export interface SongQuery {
  search?: string
  genre?: string
  album?: string
  artist?: string
  folderId?: number
  favourite?: boolean
  recentlyPlayed?: boolean
  mostPlayed?: boolean
  playlistId?: number
  sort?: SortKey
  dir?: SortDir
  offset?: number
  limit?: number
}

export interface SongPage {
  songs: Song[]
  total: number
}

export interface Album {
  name: string
  artist: string
  songCount: number
  artworkPath: string | null
  duration: number
}

export interface Artist {
  name: string
  songCount: number
  albumCount: number
}

export interface HistoryItem {
  id: number
  song: Song
  playedAt: string
  playbackDuration: number
}

export interface EqualizerState {
  enabled: boolean
  preset: string
  bass: number
  treble: number
  bands: number[]
}

export interface AppSettings {
  theme: ThemeMode
  defaultVolume: number
  defaultPlaybackMode: PlaybackMode
  rememberLastSong: boolean
  resumePlaybackPosition: boolean
  autoPlayNext: boolean
  minimizeToTray: boolean
  startWithWindows: boolean
  playbackSpeed: number
  eq: EqualizerState
}

export interface PlaybackStateRow {
  currentSongId: number | null
  currentPosition: number
  currentPlaylistId: number | null
  shuffleEnabled: boolean
  repeatMode: RepeatMode
  volume: number
  queueSongIds: number[]
  queueIndex: number
  updatedAt: string
}

export const AUDIO_EXTENSIONS = [
  '.mp3',
  '.wav',
  '.flac',
  '.m4a',
  '.aac',
  '.ogg',
  '.opus'
] as const

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]

export const EQ_PRESETS: Record<string, { bass: number; treble: number; bands: number[] }> = {
  Normal: { bass: 0, treble: 0, bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  Pop: { bass: 2, treble: 3, bands: [-1, 2, 4, 3, 0, -1, -1, 1, 2, 3] },
  Rock: { bass: 5, treble: 3, bands: [4, 3, 2, 0, -1, 0, 2, 3, 3, 3] },
  Classical: { bass: 0, treble: 2, bands: [3, 2, 0, 0, 0, 0, -1, -1, 2, 3] },
  Jazz: { bass: 2, treble: 1, bands: [2, 1, 0, 1, 2, 2, 1, 0, 1, 2] },
  'Bass Boost': { bass: 8, treble: 0, bands: [8, 6, 4, 2, 0, 0, 0, 0, 0, 0] }
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  defaultVolume: 0.8,
  defaultPlaybackMode: 'sequential',
  rememberLastSong: true,
  resumePlaybackPosition: true,
  autoPlayNext: true,
  minimizeToTray: false,
  startWithWindows: false,
  playbackSpeed: 1,
  eq: {
    enabled: false,
    preset: 'Normal',
    bass: 0,
    treble: 0,
    bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  }
}
