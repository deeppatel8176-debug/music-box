/* MusicBox Offline PWA Player (IndexedDB + Web Audio EQ) */
(function () {
  'use strict'

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('../sw.js').catch(() => {})
  }

  // ---------- IndexedDB ----------
  const DB_NAME = 'musicbox-pwa'
  const DB_VER = 1
  let db = null

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER)
      req.onupgradeneeded = (e) => {
        const database = e.target.result
        if (!database.objectStoreNames.contains('songs')) {
          database.createObjectStore('songs', { keyPath: 'id', autoIncrement: true })
        }
        if (!database.objectStoreNames.contains('playlists')) {
          database.createObjectStore('playlists', { keyPath: 'id', autoIncrement: true })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }

  function dbAll(store) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly')
      const req = tx.objectStore(store).getAll()
      req.onsuccess = () => resolve(req.result || [])
      req.onerror = () => reject(req.error)
    })
  }

  function dbAdd(store, value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite')
      const req = tx.objectStore(store).add(value)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }

  function dbPut(store, value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite')
      const req = tx.objectStore(store).put(value)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }

  function dbDelete(store, id) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite')
      const req = tx.objectStore(store).delete(id)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  }

  // ---------- State ----------
  const state = {
    view: 'home',
    songs: [],
    playlists: [],
    activePlaylistId: null,
    search: '',
    queue: [],
    currentIndex: -1,
    currentUrl: null,
    isPlaying: false,
    shuffle: false,
    repeat: 'off', // 'off' | 'all' | 'one'
    shuffleOrder: [],
    shuffleCursor: 0,
    theme: localStorage.getItem('mb-theme') || 'dark',
    bass: Number(localStorage.getItem('mb-bass') || 0),
    treble: Number(localStorage.getItem('mb-treble') || 0),
    sleepTimer: null,
    sleepEnd: null
  }

  const audio = new Audio()
  audio.preload = 'metadata'
  audio.volume = Number(localStorage.getItem('mb-vol') || 0.9)

  let audioCtx = null
  let bassFilter = null
  let trebleFilter = null

  function ensureEq() {
    if (audioCtx) return
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return
      audioCtx = new Ctx()
      const src = audioCtx.createMediaElementSource(audio)
      bassFilter = audioCtx.createBiquadFilter()
      bassFilter.type = 'lowshelf'
      bassFilter.frequency.value = 120
      bassFilter.gain.value = state.bass
      trebleFilter = audioCtx.createBiquadFilter()
      trebleFilter.type = 'highshelf'
      trebleFilter.frequency.value = 8000
      trebleFilter.gain.value = state.treble
      src.connect(bassFilter)
      bassFilter.connect(trebleFilter)
      trebleFilter.connect(audioCtx.destination)
    } catch {
      // Ignore Web Audio errors on older devices
    }
  }

  // ---------- Icons ----------
  const PLAY_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'
  const PAUSE_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>'
  const PLAY_LG_SVG = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'
  const PAUSE_LG_SVG = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>'

  // ---------- Helpers ----------
  const $ = (id) => document.getElementById(id)

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return '0:00'
    const total = Math.floor(sec)
    const m = Math.floor(total / 60)
    const s = total % 60
    return `${m}:${String(s).padStart(2, '0')}`
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]))
  }

  function parseFilename(name) {
    const clean = name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim()
    const parts = clean.split(' - ')
    if (parts.length >= 2) {
      return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() }
    }
    return { title: clean || 'Untitled Song', artist: 'Local File' }
  }

  function readDuration(file) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file)
      const temp = new Audio()
      temp.preload = 'metadata'
      temp.onloadedmetadata = () => {
        const d = Number.isFinite(temp.duration) ? temp.duration : 0
        URL.revokeObjectURL(url)
        resolve(d)
      }
      temp.onerror = () => {
        URL.revokeObjectURL(url)
        resolve(0)
      }
      temp.src = url
    })
  }

  let toastTimer = null
  function toast(msg) {
    const el = $('toast')
    el.textContent = msg
    el.classList.remove('hidden')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2400)
  }

  function currentSong() {
    return state.queue[state.currentIndex] || null
  }

  function buildShuffleOrder(len, startIdx) {
    const rest = []
    for (let i = 0; i < len; i++) if (i !== startIdx) rest.push(i)
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const t = rest[i]; rest[i] = rest[j]; rest[j] = t
    }
    return [startIdx, ...rest]
  }

  // ---------- Playback ----------
  async function playQueue(list, startIndex = 0) {
    if (!list.length) return
    state.queue = list.slice()
    state.currentIndex = startIndex
    if (state.shuffle) {
      state.shuffleOrder = buildShuffleOrder(list.length, startIndex)
      state.shuffleCursor = 0
    }
    await loadCurrent(true)
  }

  async function loadCurrent(autoplay) {
    const song = currentSong()
    if (!song) return
    if (state.currentUrl) URL.revokeObjectURL(state.currentUrl)
    state.currentUrl = URL.createObjectURL(song.blob)
    audio.src = state.currentUrl
    updatePlayerUI()
    render()

    // Record play count
    song.playCount = (song.playCount || 0) + 1
    song.lastPlayed = new Date().toISOString()
    await dbPut('songs', song)

    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.title,
        artist: song.artist,
        album: 'MusicBox',
        artwork: [{ src: '../icons/icon-512.png', sizes: '512x512', type: 'image/png' }]
      })
    }

    if (autoplay) {
      ensureEq()
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {})
      }
      audio.play().then(() => {
        state.isPlaying = true
        updatePlayerUI()
      }).catch(() => {
        state.isPlaying = false
        updatePlayerUI()
        toast('Tap play to start audio')
      })
    }
  }

  function togglePlay() {
    if (!currentSong()) {
      if (state.songs.length) void playQueue(state.songs, 0)
      else $('file-input').click()
      return
    }
    ensureEq()
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {})
    if (audio.paused) {
      audio.play().then(() => { state.isPlaying = true; updatePlayerUI() }).catch(() => {})
    } else {
      audio.pause()
      state.isPlaying = false
      updatePlayerUI()
    }
  }

  function nextSong(fromEnded = false) {
    if (!state.queue.length) return
    if (fromEnded && state.repeat === 'one') {
      audio.currentTime = 0
      audio.play().catch(() => {})
      return
    }
    if (state.shuffle && state.shuffleOrder.length) {
      const nextCur = state.shuffleCursor + 1
      if (nextCur >= state.shuffleOrder.length) {
        if (state.repeat === 'all') {
          state.shuffleOrder = buildShuffleOrder(state.queue.length, state.shuffleOrder[0])
          state.shuffleCursor = 0
        } else {
          state.isPlaying = false
          audio.pause()
          updatePlayerUI()
          return
        }
      } else {
        state.shuffleCursor = nextCur
      }
      state.currentIndex = state.shuffleOrder[state.shuffleCursor]
      void loadCurrent(true)
      return
    }
    if (state.currentIndex + 1 < state.queue.length) {
      state.currentIndex += 1
      void loadCurrent(true)
    } else if (state.repeat === 'all') {
      state.currentIndex = 0
      void loadCurrent(true)
    } else {
      state.isPlaying = false
      audio.pause()
      updatePlayerUI()
    }
  }

  function prevSong() {
    if (!state.queue.length) return
    if (audio.currentTime > 3) {
      audio.currentTime = 0
      return
    }
    if (state.shuffle && state.shuffleOrder.length) {
      state.shuffleCursor = Math.max(0, state.shuffleCursor - 1)
      state.currentIndex = state.shuffleOrder[state.shuffleCursor]
      void loadCurrent(true)
      return
    }
    state.currentIndex = Math.max(0, state.currentIndex - 1)
    void loadCurrent(true)
  }

  async function toggleFav(songId) {
    const song = state.songs.find((s) => s.id === songId)
    if (!song) return
    song.favourite = !song.favourite
    await dbPut('songs', song)
    updatePlayerUI()
    render()
    toast(song.favourite ? 'Added to Favourites' : 'Removed from Favourites')
  }

  // ---------- Import Music ----------
  async function importFiles(fileList) {
    const files = Array.from(fileList || [])
    if (!files.length) return
    let added = 0
    for (const file of files) {
      const meta = parseFilename(file.name)
      const duration = await readDuration(file)
      const record = {
        title: meta.title,
        artist: meta.artist,
        duration,
        favourite: false,
        playCount: 0,
        lastPlayed: null,
        dateAdded: new Date().toISOString(),
        size: file.size,
        blob: file
      }
      const id = await dbAdd('songs', record)
      record.id = id
      state.songs.unshift(record)
      added += 1
    }
    toast(`Added ${added} ${added === 1 ? 'song' : 'songs'}`)
    render()
    updateCounts()
  }

  // ---------- UI Updates ----------
  function updateCounts() {
    const n = state.songs.length
    $('sidebar-count').textContent = `${n} ${n === 1 ? 'song' : 'songs'}`
  }

  function updatePlayerUI() {
    const song = currentSong()
    const mini = $('mini-player')
    if (!song) {
      mini.classList.add('hidden')
      return
    }
    mini.classList.remove('hidden')
    $('mini-title').textContent = song.title
    $('mini-artist').textContent = song.artist
    $('np-title').textContent = song.title
    $('np-artist').textContent = song.artist
    $('mini-play-btn').innerHTML = state.isPlaying ? PAUSE_SVG : PLAY_SVG
    $('play-btn').innerHTML = state.isPlaying ? PAUSE_LG_SVG : PLAY_LG_SVG
    $('mini-fav-btn').classList.toggle('fav-active', Boolean(song.favourite))
    $('np-fav-btn').classList.toggle('fav-active', Boolean(song.favourite))
    $('shuffle-btn').classList.toggle('active', state.shuffle)
    $('repeat-btn').classList.toggle('active', state.repeat !== 'off')
    $('repeat-one-dot').classList.toggle('hidden', state.repeat !== 'one')
  }

  function renderSongList(list, emptyTitle, emptyMsg) {
    if (!list.length) {
      return `
        <div class="empty-state">
          <img src="../icons/logo.png" alt="MusicBox" />
          <h3>${escapeHtml(emptyTitle)}</h3>
          <p>${escapeHtml(emptyMsg)}</p>
          <button class="btn-primary" data-action="add-music">+ Add Music Files</button>
        </div>`
    }
    const activeId = currentSong()?.id
    return `<div class="song-list">${list.map((s) => `
      <div class="song-row ${s.id === activeId ? 'playing' : ''}" data-song-id="${s.id}">
        <div class="song-icon"><img src="../icons/logo.png" alt="" /></div>
        <div class="song-info">
          <div class="song-title">${escapeHtml(s.title)}</div>
          <div class="song-sub">${escapeHtml(s.artist)}</div>
        </div>
        <span class="song-dur">${formatTime(s.duration)}</span>
        <button class="icon-btn ${s.favourite ? 'fav-active' : ''}" data-fav-id="${s.id}" aria-label="Favourite">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="${s.favourite ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
        </button>
        <button class="icon-btn" data-menu-id="${s.id}" aria-label="More">⋮</button>
      </div>`).join('')}</div>`
  }

  function filteredSongs() {
    const q = state.search.trim().toLowerCase()
    if (!q) return state.songs
    return state.songs.filter((s) =>
      s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)
    )
  }

  function render() {
    updateCounts()
    const titles = {
      home: 'Home',
      songs: 'All Songs',
      playlists: 'Playlists',
      favourites: 'Favourites',
      settings: 'Settings'
    }
    $('page-title').textContent = titles[state.view] || 'MusicBox'
    $('search-wrap').classList.toggle('hidden', state.view === 'settings' || state.view === 'playlists')

    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === state.view)
    })

    const el = $('content')
    if (state.view === 'home') {
      const favCount = state.songs.filter((s) => s.favourite).length
      const recent = state.songs.slice(0, 6)
      el.innerHTML = `
        <div class="hero-card">
          <div class="hero-top">
            <img src="../icons/logo.png" alt="MusicBox" />
            <div>
              <h2>MusicBox</h2>
              <p>Offline player · Saved on this device</p>
            </div>
          </div>
          <div class="hero-actions">
            <button class="btn-primary" data-action="play-all">▶ Play All</button>
            <button class="btn-secondary" data-action="add-music">+ Add Songs</button>
          </div>
        </div>
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-num">${state.songs.length}</div><div class="stat-label">Songs</div></div>
          <div class="stat-card"><div class="stat-num">${state.playlists.length}</div><div class="stat-label">Playlists</div></div>
          <div class="stat-card"><div class="stat-num">${favCount}</div><div class="stat-label">Likes</div></div>
        </div>
        <div class="section-title">Recently Added</div>
        ${renderSongList(filteredSongs().slice(0, 8), 'No songs yet', 'Tap "+ Add Music" to pick MP3, M4A, WAV, or FLAC files from your iPhone / device. They stay saved offline.')}
      `
    } else if (state.view === 'songs') {
      el.innerHTML = renderSongList(filteredSongs(), 'No matching songs', 'Add audio files or clear your search to see all songs.')
    } else if (state.view === 'favourites') {
      const favs = filteredSongs().filter((s) => s.favourite)
      el.innerHTML = renderSongList(favs, 'No favourites yet', 'Tap the heart icon on any song to save it here.')
    } else if (state.view === 'playlists') {
      if (state.activePlaylistId != null) {
        const pl = state.playlists.find((p) => p.id === state.activePlaylistId)
        if (!pl) { state.activePlaylistId = null; render(); return }
        const songs = (pl.songIds || []).map((id) => state.songs.find((s) => s.id === id)).filter(Boolean)
        el.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
            <button class="btn-secondary" data-action="back-playlists" style="color:var(--text);border-color:var(--border);background:var(--surface);">← Back</button>
            <button class="btn-primary" data-action="play-playlist">▶ Play</button>
          </div>
          <h2 style="margin-bottom:12px;">${escapeHtml(pl.name)}</h2>
          ${renderSongList(songs, 'Empty playlist', 'Tap ⋮ on any song to add it to this playlist.')}
        `
      } else {
        el.innerHTML = `
          <div style="display:flex;justify-content:flex-end;margin-bottom:12px;">
            <button class="btn-primary" data-action="new-playlist">+ New Playlist</button>
          </div>
          ${state.playlists.length ? state.playlists.map((p) => `
            <div class="playlist-card" data-open-playlist="${p.id}">
              <div>
                <div style="font-size:16px;font-weight:700;">${escapeHtml(p.name)}</div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px;">${(p.songIds || []).length} songs</div>
              </div>
              <button class="icon-btn" data-del-playlist="${p.id}" aria-label="Delete">🗑</button>
            </div>`).join('') : `
            <div class="empty-state">
              <img src="../icons/logo.png" alt="MusicBox" />
              <h3>No playlists yet</h3>
              <p>Create playlists like Gujarati Songs, Hindi Hits, or Bhajans.</p>
            </div>`}
        `
      }
    } else if (state.view === 'settings') {
      el.innerHTML = `
        <div class="settings-card">
          <div class="setting-row">
            <div>
              <div class="setting-label">Theme</div>
              <div class="setting-desc">Switch between Dark Navy and Light mode</div>
            </div>
            <button class="btn-primary" data-action="toggle-theme">${state.theme === 'dark' ? 'Dark' : 'Light'}</button>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-label">Equalizer</div>
              <div class="setting-desc">Adjust Bass and Treble boost</div>
            </div>
            <button class="btn-secondary" data-action="open-eq" style="color:var(--text);border-color:var(--border);background:var(--surface-2);">Open EQ</button>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-label">Sleep Timer</div>
              <div class="setting-desc">Stop playback automatically</div>
            </div>
            <button class="btn-secondary" data-action="open-sleep" style="color:var(--text);border-color:var(--border);background:var(--surface-2);">Set</button>
          </div>
        </div>
        <div class="settings-card">
          <div class="setting-row">
            <div>
              <div class="setting-label">MusicBox PWA v1.0.0</div>
              <div class="setting-desc">100% offline · Songs stored in this device's browser storage</div>
            </div>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-label">Clear Library</div>
              <div class="setting-desc">Removes imported songs from MusicBox storage</div>
            </div>
            <button class="btn-secondary" data-action="clear-all" style="color:#f87171;border-color:rgba(248,113,113,0.4);background:transparent;">Clear</button>
          </div>
        </div>
      `
    }

    // Bind row & button actions inside content
    el.querySelectorAll('[data-song-id]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-fav-id]') || e.target.closest('[data-menu-id]')) return
        const id = Number(row.dataset.songId)
        const list = currentListForView()
        const idx = list.findIndex((s) => s.id === id)
        if (idx >= 0) void playQueue(list, idx)
      })
    })
    el.querySelectorAll('[data-fav-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation()
        void toggleFav(Number(btn.dataset.favId))
      })
    })
    el.querySelectorAll('[data-menu-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation()
        openSongMenu(Number(btn.dataset.menuId))
      })
    })
    el.querySelectorAll('[data-open-playlist]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-del-playlist]')) return
        state.activePlaylistId = Number(card.dataset.openPlaylist)
        render()
      })
    })
    el.querySelectorAll('[data-del-playlist]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation()
        const id = Number(btn.dataset.delPlaylist)
        await dbDelete('playlists', id)
        state.playlists = state.playlists.filter((p) => p.id !== id)
        render()
        toast('Playlist deleted')
      })
    })
    el.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => handleAction(btn.dataset.action))
    })
  }

  function currentListForView() {
    if (state.view === 'favourites') return filteredSongs().filter((s) => s.favourite)
    if (state.view === 'playlists' && state.activePlaylistId != null) {
      const pl = state.playlists.find((p) => p.id === state.activePlaylistId)
      return pl ? (pl.songIds || []).map((id) => state.songs.find((s) => s.id === id)).filter(Boolean) : []
    }
    return filteredSongs()
  }

  async function handleAction(action) {
    if (action === 'add-music') $('file-input').click()
    else if (action === 'play-all') {
      if (state.songs.length) void playQueue(state.songs, 0)
      else $('file-input').click()
    } else if (action === 'play-playlist') {
      const list = currentListForView()
      if (list.length) void playQueue(list, 0)
    } else if (action === 'back-playlists') {
      state.activePlaylistId = null
      render()
    } else if (action === 'new-playlist') {
      const name = prompt('Playlist name:')
      if (!name || !name.trim()) return
      const pl = { name: name.trim(), songIds: [], createdAt: new Date().toISOString() }
      pl.id = await dbAdd('playlists', pl)
      state.playlists.push(pl)
      render()
      toast('Playlist created')
    } else if (action === 'toggle-theme') {
      state.theme = state.theme === 'dark' ? 'light' : 'dark'
      document.body.classList.toggle('light', state.theme === 'light')
      localStorage.setItem('mb-theme', state.theme)
      render()
    } else if (action === 'open-eq') openEqSheet()
    else if (action === 'open-sleep') openSleepSheet()
    else if (action === 'clear-all') {
      if (!confirm('Remove all songs from MusicBox offline storage?')) return
      audio.pause()
      state.queue = []
      state.currentIndex = -1
      state.isPlaying = false
      for (const s of state.songs) await dbDelete('songs', s.id)
      state.songs = []
      updatePlayerUI()
      render()
      toast('Library cleared')
    }
  }

  // ---------- Sheets ----------
  function openSheet(title, html) {
    $('sheet-title').textContent = title
    $('sheet-body').innerHTML = html
    $('sheet-backdrop').classList.remove('hidden')
  }

  function closeSheet() {
    $('sheet-backdrop').classList.add('hidden')
  }

  function openSongMenu(songId) {
    const song = state.songs.find((s) => s.id === songId)
    if (!song) return
    const plButtons = state.playlists.map((p) =>
      `<button class="chip" data-add-pl="${p.id}" style="width:100%;text-align:left;margin-bottom:8px;">+ Add to "${escapeHtml(p.name)}"</button>`
    ).join('')
    openSheet(song.title, `
      ${plButtons || '<p style="font-size:13px;color:var(--muted);margin-bottom:12px;">Create a playlist first to add songs.</p>'}
      <button class="chip" id="menu-delete-song" style="width:100%;color:#f87171;border-color:rgba(248,113,113,0.4);">Remove from Library</button>
    `)
    $('sheet-body').querySelectorAll('[data-add-pl]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pl = state.playlists.find((p) => p.id === Number(btn.dataset.addPl))
        if (!pl) return
        if (!pl.songIds.includes(songId)) {
          pl.songIds.push(songId)
          await dbPut('playlists', pl)
          toast(`Added to ${pl.name}`)
        } else {
          toast('Already in playlist')
        }
        closeSheet()
      })
    })
    $('menu-delete-song').addEventListener('click', async () => {
      await dbDelete('songs', songId)
      state.songs = state.songs.filter((s) => s.id !== songId)
      state.queue = state.queue.filter((s) => s.id !== songId)
      closeSheet()
      render()
      updatePlayerUI()
      toast('Removed song')
    })
  }

  function openEqSheet() {
    openSheet('Equalizer', `
      <div class="eq-row">
        <span style="width:60px;font-weight:700;">Bass</span>
        <input type="range" id="bass-range" min="-12" max="12" step="1" value="${state.bass}" />
        <span id="bass-val" style="width:36px;text-align:right;">${state.bass}dB</span>
      </div>
      <div class="eq-row">
        <span style="width:60px;font-weight:700;">Treble</span>
        <input type="range" id="treble-range" min="-12" max="12" step="1" value="${state.treble}" />
        <span id="treble-val" style="width:36px;text-align:right;">${state.treble}dB</span>
      </div>
      <button class="btn-secondary" id="eq-reset" style="width:100%;margin-top:10px;color:var(--text);border-color:var(--border);background:var(--surface-2);">Reset to Flat</button>
    `)
    $('bass-range').addEventListener('input', (e) => {
      state.bass = Number(e.target.value)
      localStorage.setItem('mb-bass', String(state.bass))
      if (bassFilter) bassFilter.gain.value = state.bass
      $('bass-val').textContent = `${state.bass}dB`
    })
    $('treble-range').addEventListener('input', (e) => {
      state.treble = Number(e.target.value)
      localStorage.setItem('mb-treble', String(state.treble))
      if (trebleFilter) trebleFilter.gain.value = state.treble
      $('treble-val').textContent = `${state.treble}dB`
    })
    $('eq-reset').addEventListener('click', () => {
      state.bass = 0; state.treble = 0
      localStorage.setItem('mb-bass', '0')
      localStorage.setItem('mb-treble', '0')
      if (bassFilter) bassFilter.gain.value = 0
      if (trebleFilter) trebleFilter.gain.value = 0
      openEqSheet()
    })
  }

  function openSleepSheet() {
    const mins = [0, 10, 20, 30, 45, 60]
    openSheet('Sleep Timer', `
      <div class="chip-grid">
        ${mins.map((m) => `<button class="chip" data-sleep="${m}">${m === 0 ? 'Off' : m + ' min'}</button>`).join('')}
      </div>
    `)
    $('sheet-body').querySelectorAll('[data-sleep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = Number(btn.dataset.sleep)
        clearTimeout(state.sleepTimer)
        if (m === 0) {
          state.sleepEnd = null
          $('sleep-badge').classList.add('hidden')
          toast('Sleep timer off')
        } else {
          state.sleepEnd = Date.now() + m * 60000
          $('sleep-badge').classList.remove('hidden')
          state.sleepTimer = setTimeout(() => {
            audio.pause()
            state.isPlaying = false
            state.sleepEnd = null
            $('sleep-badge').classList.add('hidden')
            updatePlayerUI()
            toast('Sleep timer ended')
          }, m * 60000)
          toast(`Stopping in ${m} minutes`)
        }
        closeSheet()
      })
    })
  }

  function openQueueSheet() {
    if (!state.queue.length) {
      openSheet('Queue', '<p style="color:var(--muted);">Queue is empty.</p>')
      return
    }
    openSheet(`Queue (${state.queue.length})`, state.queue.map((s, i) => `
      <div class="song-row ${i === state.currentIndex ? 'playing' : ''}" data-q-idx="${i}" style="margin-bottom:6px;">
        <div class="song-info">
          <div class="song-title">${escapeHtml(s.title)}</div>
          <div class="song-sub">${escapeHtml(s.artist)}</div>
        </div>
        <span class="song-dur">${formatTime(s.duration)}</span>
      </div>`).join(''))
    $('sheet-body').querySelectorAll('[data-q-idx]').forEach((row) => {
      row.addEventListener('click', () => {
        state.currentIndex = Number(row.dataset.qIdx)
        void loadCurrent(true)
        closeSheet()
      })
    })
  }

  // ---------- Wire Events ----------
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.view = btn.dataset.view
      state.activePlaylistId = null
      render()
    })
  })

  $('add-songs-btn').addEventListener('click', () => $('file-input').click())
  $('file-input').addEventListener('change', (e) => {
    void importFiles(e.target.files)
    e.target.value = ''
  })

  $('search-input').addEventListener('input', (e) => {
    state.search = e.target.value
    render()
  })

  $('mini-open').addEventListener('click', (e) => {
    if (e.target.closest('#mini-controls')) return
    $('now-playing').classList.remove('hidden')
  })
  $('np-close').addEventListener('click', () => $('now-playing').classList.add('hidden'))

  $('mini-play-btn').addEventListener('click', togglePlay)
  $('play-btn').addEventListener('click', togglePlay)
  $('mini-next-btn').addEventListener('click', () => nextSong(false))
  $('next-btn').addEventListener('click', () => nextSong(false))
  $('prev-btn').addEventListener('click', prevSong)

  $('mini-fav-btn').addEventListener('click', () => {
    const s = currentSong()
    if (s) void toggleFav(s.id)
  })
  $('np-fav-btn').addEventListener('click', () => {
    const s = currentSong()
    if (s) void toggleFav(s.id)
  })

  $('shuffle-btn').addEventListener('click', () => {
    state.shuffle = !state.shuffle
    if (state.shuffle && state.queue.length) {
      state.shuffleOrder = buildShuffleOrder(state.queue.length, state.currentIndex)
      state.shuffleCursor = 0
    }
    updatePlayerUI()
    toast(state.shuffle ? 'Shuffle on' : 'Shuffle off')
  })

  $('repeat-btn').addEventListener('click', () => {
    const modes = ['off', 'all', 'one']
    state.repeat = modes[(modes.indexOf(state.repeat) + 1) % modes.length]
    updatePlayerUI()
    toast(`Repeat: ${state.repeat}`)
  })

  $('eq-btn').addEventListener('click', openEqSheet)
  $('sleep-btn').addEventListener('click', openSleepSheet)
  $('np-queue-btn').addEventListener('click', openQueueSheet)
  $('sheet-close').addEventListener('click', closeSheet)
  $('sheet-backdrop').addEventListener('click', (e) => {
    if (e.target === $('sheet-backdrop')) closeSheet()
  })

  $('seek-slider').addEventListener('input', (e) => {
    if (audio.duration) {
      audio.currentTime = (Number(e.target.value) / 100) * audio.duration
    }
  })

  $('volume-slider').value = String(audio.volume)
  $('volume-slider').addEventListener('input', (e) => {
    audio.volume = Number(e.target.value)
    localStorage.setItem('mb-vol', String(audio.volume))
  })

  audio.addEventListener('timeupdate', () => {
    const cur = audio.currentTime || 0
    const dur = audio.duration || 0
    const pct = dur ? (cur / dur) * 100 : 0
    $('mini-progress-fill').style.width = `${pct}%`
    $('seek-slider').value = String(pct)
    $('time-current').textContent = formatTime(cur)
    $('time-total').textContent = formatTime(dur)
  })
  audio.addEventListener('ended', () => nextSong(true))
  audio.addEventListener('play', () => { state.isPlaying = true; updatePlayerUI() })
  audio.addEventListener('pause', () => { state.isPlaying = false; updatePlayerUI() })

  // Media Session Lockscreen Controls (iOS/Android)
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', togglePlay)
    navigator.mediaSession.setActionHandler('pause', togglePlay)
    navigator.mediaSession.setActionHandler('previoustrack', prevSong)
    navigator.mediaSession.setActionHandler('nexttrack', () => nextSong(false))
  }

  // ---------- Boot ----------
  if (state.theme === 'light') document.body.classList.add('light')
  openDb().then(async (database) => {
    db = database
    state.songs = (await dbAll('songs')).reverse()
    state.playlists = await dbAll('playlists')
    updatePlayerUI()
    render()
  }).catch(() => {
    toast('Storage unavailable')
    render()
  })
})()
