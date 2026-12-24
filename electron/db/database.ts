import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import { logger } from '../logger'
import {
  DEFAULT_SETTINGS,
  type Album,
  type AppSettings,
  type Artist,
  type FolderRecord,
  type HistoryItem,
  type PlaybackStateRow,
  type Playlist,
  type RepeatMode,
  type Song,
  type SongPage,
  type SongQuery
} from '../../shared/types'

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) throw new Error('Database is not initialized')
  return db
}

export function getDatabasePath(): string {
  return path.join(app.getPath('userData'), 'musicbox.sqlite')
}

export function initDatabase(): void {
  const dbPath = getDatabasePath()
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate(db)
  seed(db)
  logger.info('Database ready', { dbPath })
}

function schemaPath(): string {
  const packaged = path.join(process.resourcesPath, 'database', 'schema', 'schema.sql')
  const dev = path.join(app.getAppPath(), 'database', 'schema', 'schema.sql')
  return fs.existsSync(packaged) ? packaged : dev
}

function migrate(database: Database.Database): void {
  const sql = fs.readFileSync(schemaPath(), 'utf8')
  database.exec(sql)
  const now = new Date().toISOString()
  database
    .prepare(
      `INSERT OR IGNORE INTO schema_migrations (name, applied_at) VALUES (?, ?)`
    )
    .run('001_initial', now)
}

function seed(database: Database.Database): void {
  const count = database.prepare('SELECT COUNT(*) as c FROM playback_state').get() as { c: number }
  if (count.c === 0) {
    database
      .prepare(
        `INSERT INTO playback_state (id, current_song_id, current_position, shuffle_enabled, repeat_mode, volume, queue_json, queue_index, updated_at)
         VALUES (1, NULL, 0, 0, 'off', 0.8, '[]', 0, ?)`
      )
      .run(new Date().toISOString())
  }
  const playlists = database.prepare('SELECT COUNT(*) as c FROM playlists').get() as { c: number }
  if (playlists.c === 0) {
    const now = new Date().toISOString()
    const insert = database.prepare(
      'INSERT INTO playlists (name, description, created_at, updated_at) VALUES (?, ?, ?, ?)'
    )
    for (const name of ['Gujarati Songs', 'Hindi Songs', 'Old Songs', 'Bhajans', 'Favourite Songs', 'Party Songs']) {
      insert.run(name, '', now, now)
    }
  }
}

function mapSong(row: Record<string, unknown>): Song {
  return {
    id: Number(row.id),
    title: String(row.title),
    artist: String(row.artist),
    album: String(row.album),
    genre: String(row.genre ?? ''),
    duration: Number(row.duration ?? 0),
    trackNumber: row.track_number == null ? null : Number(row.track_number),
    year: row.year == null ? null : Number(row.year),
    filePath: String(row.file_path),
    artworkPath: row.artwork_path ? String(row.artwork_path) : null,
    fileSize: Number(row.file_size ?? 0),
    dateAdded: String(row.date_added),
    lastModified: String(row.last_modified),
    playCount: Number(row.play_count ?? 0),
    lastPlayed: row.last_played ? String(row.last_played) : null,
    isMissing: Boolean(row.is_missing),
    isFavourite: Boolean(row.is_favourite)
  }
}

export function querySongs(query: SongQuery = {}): SongPage {
  const where: string[] = []
  const params: unknown[] = []

  if (query.search) {
    where.push('(songs.title LIKE ? OR songs.artist LIKE ? OR songs.album LIKE ?)')
    const like = `%${query.search}%`
    params.push(like, like, like)
  }
  if (query.genre) {
    where.push('songs.genre = ?')
    params.push(query.genre)
  }
  if (query.album) {
    where.push('songs.album = ?')
    params.push(query.album)
  }
  if (query.artist) {
    where.push('songs.artist = ?')
    params.push(query.artist)
  }
  if (query.folderId) {
    where.push('songs.folder_id = ?')
    params.push(query.folderId)
  }
  if (query.favourite) {
    where.push('favourites.song_id IS NOT NULL')
  }
  if (query.playlistId) {
    where.push('playlist_songs.playlist_id = ?')
    params.push(query.playlistId)
  }
  if (query.recentlyPlayed) {
    where.push('songs.last_played IS NOT NULL')
  }

  const sortMap: Record<string, string> = {
    title: 'songs.title',
    artist: 'songs.artist',
    album: 'songs.album',
    duration: 'songs.duration',
    date_added: 'songs.date_added',
    play_count: 'songs.play_count',
    year: 'songs.year'
  }
  let order = sortMap[query.sort ?? 'title'] ?? 'songs.title COLLATE NOCASE'
  if (query.recentlyPlayed) order = 'songs.last_played'
  if (query.mostPlayed) order = 'songs.play_count'
  if (query.playlistId) order = 'playlist_songs.position'
  const dir = query.dir === 'desc' || query.recentlyPlayed || query.mostPlayed ? 'DESC' : 'ASC'
  const limit = query.limit ?? 200
  const offset = query.offset ?? 0

  const joins = [
    'LEFT JOIN favourites ON favourites.song_id = songs.id',
    query.playlistId ? 'INNER JOIN playlist_songs ON playlist_songs.song_id = songs.id' : ''
  ]
    .filter(Boolean)
    .join(' ')

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const database = getDb()
  const total = (
    database
      .prepare(`SELECT COUNT(*) as c FROM songs ${joins} ${whereSql}`)
      .get(...params) as { c: number }
  ).c

  const rows = database
    .prepare(
      `SELECT songs.*, CASE WHEN favourites.song_id IS NULL THEN 0 ELSE 1 END as is_favourite
       FROM songs ${joins} ${whereSql}
       ORDER BY ${order} ${dir}
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as Record<string, unknown>[]

  return { songs: rows.map(mapSong), total }
}

export function getSongByPath(filePath: string): Song | null {
  const row = getDb()
    .prepare(
      `SELECT songs.*, CASE WHEN favourites.song_id IS NULL THEN 0 ELSE 1 END as is_favourite
       FROM songs LEFT JOIN favourites ON favourites.song_id = songs.id WHERE songs.file_path = ?`
    )
    .get(filePath) as Record<string, unknown> | undefined
  return row ? mapSong(row) : null
}

export function getSongById(id: number): Song | null {
  const row = getDb()
    .prepare(
      `SELECT songs.*, CASE WHEN favourites.song_id IS NULL THEN 0 ELSE 1 END as is_favourite
       FROM songs LEFT JOIN favourites ON favourites.song_id = songs.id WHERE songs.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined
  return row ? mapSong(row) : null
}

export function getSongsByIds(ids: number[]): Song[] {
  if (!ids.length) return []
  const placeholders = ids.map(() => '?').join(',')
  const rows = getDb()
    .prepare(
      `SELECT songs.*, CASE WHEN favourites.song_id IS NULL THEN 0 ELSE 1 END as is_favourite
       FROM songs LEFT JOIN favourites ON favourites.song_id = songs.id
       WHERE songs.id IN (${placeholders})`
    )
    .all(...ids) as Record<string, unknown>[]
  const mapped = rows.map(mapSong)
  const byId = new Map(mapped.map((s) => [s.id, s]))
  return ids.map((id) => byId.get(id)).filter((s): s is Song => Boolean(s))
}

export function getGenres(): string[] {
  const rows = getDb()
    .prepare(`SELECT DISTINCT genre FROM songs WHERE genre != '' ORDER BY genre COLLATE NOCASE`)
    .all() as { genre: string }[]
  return rows.map((r) => r.genre)
}

export function upsertSong(song: {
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
  lastModified: string
  folderId: number | null
}): { id: number; inserted: boolean } {
  const database = getDb()
  const existing = database.prepare('SELECT id FROM songs WHERE file_path = ?').get(song.filePath) as
    | { id: number }
    | undefined
  const now = new Date().toISOString()
  if (existing) {
    database
      .prepare(
        `UPDATE songs SET title=?, artist=?, album=?, genre=?, duration=?, track_number=?, year=?,
         artwork_path=?, file_size=?, last_modified=?, folder_id=?, is_missing=0 WHERE id=?`
      )
      .run(
        song.title,
        song.artist,
        song.album,
        song.genre,
        song.duration,
        song.trackNumber,
        song.year,
        song.artworkPath,
        song.fileSize,
        song.lastModified,
        song.folderId,
        existing.id
      )
    return { id: existing.id, inserted: false }
  }
  const info = database
    .prepare(
      `INSERT INTO songs (title, artist, album, genre, duration, track_number, year, file_path, artwork_path, file_size, date_added, last_modified, folder_id, is_missing)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      song.title,
      song.artist,
      song.album,
      song.genre,
      song.duration,
      song.trackNumber,
      song.year,
      song.filePath,
      song.artworkPath,
      song.fileSize,
      now,
      song.lastModified,
      song.folderId
    )
  return { id: Number(info.lastInsertRowid), inserted: true }
}

export function markMissingByFolder(folderId: number, presentPaths: Set<string>): number {
  const rows = getDb()
    .prepare('SELECT id, file_path FROM songs WHERE folder_id = ?')
    .all(folderId) as { id: number; file_path: string }[]
  let missing = 0
  const update = getDb().prepare('UPDATE songs SET is_missing = ? WHERE id = ?')
  const tx = getDb().transaction(() => {
    for (const row of rows) {
      const isMissing = presentPaths.has(row.file_path) ? 0 : 1
      if (isMissing) missing += 1
      update.run(isMissing, row.id)
    }
  })
  tx()
  return missing
}

export function removeSongFromLibrary(id: number): void {
  getDb().prepare('DELETE FROM songs WHERE id = ?').run(id)
}

export function listFolders(): FolderRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT folders.*, (SELECT COUNT(*) FROM songs WHERE songs.folder_id = folders.id) as song_count
       FROM folders ORDER BY folder_name COLLATE NOCASE`
    )
    .all() as Record<string, unknown>[]
  return rows.map((row) => ({
    id: Number(row.id),
    folderPath: String(row.folder_path),
    folderName: String(row.folder_name),
    lastScanned: row.last_scanned ? String(row.last_scanned) : null,
    isAvailable: Boolean(row.is_available),
    createdAt: String(row.created_at),
    songCount: Number(row.song_count ?? 0)
  }))
}

export function addFolder(folderPath: string, folderName: string): FolderRecord {
  const now = new Date().toISOString()
  const info = getDb()
    .prepare(
      `INSERT INTO folders (folder_path, folder_name, last_scanned, is_available, created_at)
       VALUES (?, ?, NULL, 1, ?)
       ON CONFLICT(folder_path) DO UPDATE SET is_available = 1`
    )
    .run(folderPath, folderName, now)
  const id =
    Number(info.lastInsertRowid) ||
    (getDb().prepare('SELECT id FROM folders WHERE folder_path = ?').get(folderPath) as { id: number }).id
  const row = getDb().prepare('SELECT * FROM folders WHERE id = ?').get(id) as Record<string, unknown>
  return {
    id: Number(row.id),
    folderPath: String(row.folder_path),
    folderName: String(row.folder_name),
    lastScanned: row.last_scanned ? String(row.last_scanned) : null,
    isAvailable: Boolean(row.is_available),
    createdAt: String(row.created_at)
  }
}

export function removeFolder(id: number): void {
  const tx = getDb().transaction(() => {
    getDb().prepare('UPDATE songs SET folder_id = NULL WHERE folder_id = ?').run(id)
    getDb().prepare('DELETE FROM folders WHERE id = ?').run(id)
  })
  tx()
}

export function setFolderAvailable(id: number, available: boolean, lastScanned?: string): void {
  if (lastScanned) {
    getDb()
      .prepare('UPDATE folders SET is_available = ?, last_scanned = ? WHERE id = ?')
      .run(available ? 1 : 0, lastScanned, id)
  } else {
    getDb().prepare('UPDATE folders SET is_available = ? WHERE id = ?').run(available ? 1 : 0, id)
  }
}

export function markSongsAvailability(folderId: number, available: boolean): void {
  getDb()
    .prepare('UPDATE songs SET is_missing = ? WHERE folder_id = ?')
    .run(available ? 0 : 1, folderId)
}

export function listPlaylists(): Playlist[] {
  const rows = getDb()
    .prepare(
      `SELECT playlists.*,
        (SELECT COUNT(*) FROM playlist_songs WHERE playlist_id = playlists.id) as song_count,
        (SELECT COALESCE(SUM(songs.duration), 0) FROM playlist_songs
          JOIN songs ON songs.id = playlist_songs.song_id WHERE playlist_songs.playlist_id = playlists.id) as total_duration
       FROM playlists ORDER BY name COLLATE NOCASE`
    )
    .all() as Record<string, unknown>[]
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    description: String(row.description ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    songCount: Number(row.song_count ?? 0),
    totalDuration: Number(row.total_duration ?? 0)
  }))
}

export function createPlaylist(name: string, description = ''): Playlist {
  const now = new Date().toISOString()
  const info = getDb()
    .prepare('INSERT INTO playlists (name, description, created_at, updated_at) VALUES (?, ?, ?, ?)')
    .run(name, description, now, now)
  return getPlaylist(Number(info.lastInsertRowid))!
}

export function getPlaylist(id: number): Playlist | null {
  return listPlaylists().find((p) => p.id === id) ?? null
}

export function renamePlaylist(id: number, name: string, description?: string): void {
  getDb()
    .prepare('UPDATE playlists SET name = ?, description = COALESCE(?, description), updated_at = ? WHERE id = ?')
    .run(name, description ?? null, new Date().toISOString(), id)
}

export function deletePlaylist(id: number): void {
  getDb().prepare('DELETE FROM playlists WHERE id = ?').run(id)
}

export function addSongsToPlaylist(playlistId: number, songIds: number[]): void {
  const database = getDb()
  const maxPos = (
    database.prepare('SELECT COALESCE(MAX(position), -1) as m FROM playlist_songs WHERE playlist_id = ?').get(
      playlistId
    ) as { m: number }
  ).m
  const insert = database.prepare(
    `INSERT OR IGNORE INTO playlist_songs (playlist_id, song_id, position, added_at) VALUES (?, ?, ?, ?)`
  )
  const now = new Date().toISOString()
  const tx = database.transaction(() => {
    songIds.forEach((songId, i) => insert.run(playlistId, songId, maxPos + 1 + i, now))
    database.prepare('UPDATE playlists SET updated_at = ? WHERE id = ?').run(now, playlistId)
  })
  tx()
}

export function removeSongFromPlaylist(playlistId: number, songId: number): void {
  getDb().prepare('DELETE FROM playlist_songs WHERE playlist_id = ? AND song_id = ?').run(playlistId, songId)
}

export function reorderPlaylist(playlistId: number, songIds: number[]): void {
  const update = getDb().prepare(
    'UPDATE playlist_songs SET position = ? WHERE playlist_id = ? AND song_id = ?'
  )
  const tx = getDb().transaction(() => {
    songIds.forEach((id, index) => update.run(index, playlistId, id))
    getDb().prepare('UPDATE playlists SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), playlistId)
  })
  tx()
}

export function toggleFavourite(songId: number): boolean {
  const existing = getDb().prepare('SELECT id FROM favourites WHERE song_id = ?').get(songId) as
    | { id: number }
    | undefined
  if (existing) {
    getDb().prepare('DELETE FROM favourites WHERE song_id = ?').run(songId)
    return false
  }
  getDb().prepare('INSERT INTO favourites (song_id, created_at) VALUES (?, ?)').run(songId, new Date().toISOString())
  return true
}

export function recordPlay(songId: number, playbackDuration: number): void {
  const now = new Date().toISOString()
  const tx = getDb().transaction(() => {
    getDb()
      .prepare('INSERT INTO playback_history (song_id, played_at, playback_duration) VALUES (?, ?, ?)')
      .run(songId, now, playbackDuration)
    getDb()
      .prepare('UPDATE songs SET play_count = play_count + 1, last_played = ? WHERE id = ?')
      .run(now, songId)
  })
  tx()
}

export function getHistory(limit = 200): HistoryItem[] {
  const rows = getDb()
    .prepare(
      `SELECT playback_history.id as hid, playback_history.played_at, playback_history.playback_duration,
              songs.*, CASE WHEN favourites.song_id IS NULL THEN 0 ELSE 1 END as is_favourite
       FROM playback_history
       JOIN songs ON songs.id = playback_history.song_id
       LEFT JOIN favourites ON favourites.song_id = songs.id
       ORDER BY playback_history.played_at DESC
       LIMIT ?`
    )
    .all(limit) as Record<string, unknown>[]
  return rows.map((row) => ({
    id: Number(row.hid),
    playedAt: String(row.played_at),
    playbackDuration: Number(row.playback_duration),
    song: mapSong(row)
  }))
}

export function getAlbums(): Album[] {
  const rows = getDb()
    .prepare(
      `SELECT album as name, artist,
        COUNT(*) as song_count,
        SUM(duration) as duration,
        (SELECT s2.artwork_path FROM songs s2 WHERE s2.album = songs.album AND s2.artist = songs.artist AND s2.artwork_path IS NOT NULL LIMIT 1) as artwork_path
       FROM songs
       GROUP BY album, artist
       ORDER BY album COLLATE NOCASE`
    )
    .all() as Record<string, unknown>[]
  return rows.map((row) => ({
    name: String(row.name),
    artist: String(row.artist),
    songCount: Number(row.song_count),
    duration: Number(row.duration ?? 0),
    artworkPath: row.artwork_path ? String(row.artwork_path) : null
  }))
}

export function getArtists(): Artist[] {
  const rows = getDb()
    .prepare(
      `SELECT artist as name, COUNT(*) as song_count, COUNT(DISTINCT album) as album_count
       FROM songs GROUP BY artist ORDER BY artist COLLATE NOCASE`
    )
    .all() as Record<string, unknown>[]
  return rows.map((row) => ({
    name: String(row.name),
    songCount: Number(row.song_count),
    albumCount: Number(row.album_count)
  }))
}

export function getSettings(): AppSettings {
  const rows = getDb().prepare('SELECT setting_key, setting_value FROM settings').all() as {
    setting_key: string
    setting_value: string
  }[]
  const parsed: Partial<AppSettings> = {}
  for (const row of rows) {
    try {
      ;(parsed as Record<string, unknown>)[row.setting_key] = JSON.parse(row.setting_value)
    } catch {
      ;(parsed as Record<string, unknown>)[row.setting_key] = row.setting_value
    }
  }
  return { ...DEFAULT_SETTINGS, ...parsed }
}

export function saveSettings(settings: AppSettings): void {
  const upsert = getDb().prepare(
    `INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)
     ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value`
  )
  const tx = getDb().transaction(() => {
    for (const [key, value] of Object.entries(settings)) {
      upsert.run(key, JSON.stringify(value))
    }
  })
  tx()
}

export function getPlaybackState(): PlaybackStateRow {
  const row = getDb().prepare('SELECT * FROM playback_state WHERE id = 1').get() as Record<string, unknown>
  let queueSongIds: number[] = []
  try {
    queueSongIds = JSON.parse(String(row.queue_json || '[]'))
  } catch {
    queueSongIds = []
  }
  return {
    currentSongId: row.current_song_id == null ? null : Number(row.current_song_id),
    currentPosition: Number(row.current_position ?? 0),
    currentPlaylistId: row.current_playlist_id == null ? null : Number(row.current_playlist_id),
    shuffleEnabled: Boolean(row.shuffle_enabled),
    repeatMode: (String(row.repeat_mode) as RepeatMode) || 'off',
    volume: Number(row.volume ?? 0.8),
    queueSongIds,
    queueIndex: Number(row.queue_index ?? 0),
    updatedAt: String(row.updated_at)
  }
}

export function savePlaybackState(state: Omit<PlaybackStateRow, 'updatedAt'>): void {
  getDb()
    .prepare(
      `UPDATE playback_state SET current_song_id=?, current_position=?, current_playlist_id=?,
       shuffle_enabled=?, repeat_mode=?, volume=?, queue_json=?, queue_index=?, updated_at=? WHERE id=1`
    )
    .run(
      state.currentSongId,
      state.currentPosition,
      state.currentPlaylistId,
      state.shuffleEnabled ? 1 : 0,
      state.repeatMode,
      state.volume,
      JSON.stringify(state.queueSongIds),
      state.queueIndex,
      new Date().toISOString()
    )
}

export function libraryStats(): { songs: number; folders: number; playlists: number } {
  const songs = (getDb().prepare('SELECT COUNT(*) as c FROM songs').get() as { c: number }).c
  const folders = (getDb().prepare('SELECT COUNT(*) as c FROM folders').get() as { c: number }).c
  const playlists = (getDb().prepare('SELECT COUNT(*) as c FROM playlists').get() as { c: number }).c
  return { songs, folders, playlists }
}

export function allowedRoots(): string[] {
  return listFolders().map((f) => f.folderPath)
}

export function songCount(): number {
  return (getDb().prepare('SELECT COUNT(*) as c FROM songs').get() as { c: number }).c
}
