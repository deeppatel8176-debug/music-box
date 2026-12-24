import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import { EQ_FREQUENCIES, EQ_PRESETS, type RepeatMode, type Song } from '@shared/types'
import { buildShuffleOrder, nextShuffleIndex, prevShuffleIndex } from '@shared/shuffle'
import { mediaSrc } from '../utils/format'
import { useSettings } from './SettingsContext'
import { useToast } from './ToastContext'

interface PlayerContextValue {
  queue: Song[]
  current: Song | null
  currentIndex: number
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  muted: boolean
  shuffle: boolean
  repeat: RepeatMode
  speed: number
  queueOpen: boolean
  setQueueOpen: (open: boolean) => void
  eqOpen: boolean
  setEqOpen: (open: boolean) => void
  sleepRemaining: number | null
  startSleepTimer: (minutes: number) => void
  cancelSleepTimer: () => void
  playSongs: (songs: Song[], startIndex?: number, playlistId?: number | null) => Promise<void>
  playSongNext: (song: Song) => void
  addToQueue: (songs: Song[]) => void
  removeFromQueue: (index: number) => void
  moveQueueItem: (from: number, to: number) => void
  clearQueue: () => void
  togglePlay: () => void
  stop: () => void
  next: () => void
  previous: () => void
  seek: (time: number) => void
  setVolume: (value: number) => void
  toggleMute: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  setSpeed: (value: number) => void
  jumpTo: (index: number) => void
}

const PlayerContext = createContext<PlayerContextValue | null>(null)

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { settings, loaded } = useSettings()
  const { notify } = useToast()
  const audioRef = useRef(new Audio())
  const ctxRef = useRef<AudioContext | null>(null)
  const nodesRef = useRef<{
    source: MediaElementAudioSourceNode
    bass: BiquadFilterNode
    treble: BiquadFilterNode
    bands: BiquadFilterNode[]
  } | null>(null)
  const shuffleOrder = useRef<number[] | null>(null)
  const shuffleCursor = useRef(0)
  const creditedRef = useRef(false)
  const listenedRef = useRef(0)
  const playlistIdRef = useRef<number | null>(null)
  const sleepTimerRef = useRef<number | null>(null)
  const sleepEndRef = useRef<number | null>(null)
  const restoreOnce = useRef(false)

  const [queue, setQueue] = useState<Song[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(0.8)
  const [muted, setMuted] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState<RepeatMode>('off')
  const [speed, setSpeedState] = useState(1)
  const [queueOpen, setQueueOpen] = useState(false)
  const [eqOpen, setEqOpen] = useState(false)
  const [sleepRemaining, setSleepRemaining] = useState<number | null>(null)

  const current = queue[currentIndex] ?? null

  const ensureGraph = useCallback(() => {
    const audio = audioRef.current
    if (nodesRef.current) return nodesRef.current
    const ctx = new AudioContext()
    ctxRef.current = ctx
    const source = ctx.createMediaElementSource(audio)
    const bass = ctx.createBiquadFilter()
    bass.type = 'lowshelf'
    bass.frequency.value = 120
    const treble = ctx.createBiquadFilter()
    treble.type = 'highshelf'
    treble.frequency.value = 8000
    const bands = EQ_FREQUENCIES.map((freq) => {
      const filter = ctx.createBiquadFilter()
      filter.type = 'peaking'
      filter.frequency.value = freq
      filter.Q.value = 1.2
      return filter
    })
    let node: AudioNode = source
    node.connect(bass)
    bass.connect(treble)
    let prev: AudioNode = treble
    for (const band of bands) {
      prev.connect(band)
      prev = band
    }
    prev.connect(ctx.destination)
    nodesRef.current = { source, bass, treble, bands }
    return nodesRef.current
  }, [])

  const applyEq = useCallback(() => {
    const graph = ensureGraph()
    const eq = settings.eq
    const preset = EQ_PRESETS[eq.preset] ?? EQ_PRESETS.Normal
    const bass = eq.enabled ? eq.bass : 0
    const treble = eq.enabled ? eq.treble : 0
    const bands = eq.enabled ? eq.bands : preset.bands.map(() => 0)
    graph.bass.gain.value = bass
    graph.treble.gain.value = treble
    graph.bands.forEach((filter, i) => {
      filter.gain.value = bands[i] ?? 0
    })
  }, [ensureGraph, settings.eq])

  useEffect(() => {
    applyEq()
  }, [applyEq])

  const persist = useCallback(
    (nextQueue = queue, index = currentIndex, extra?: Partial<{ shuffle: boolean; repeat: RepeatMode; volume: number }>) => {
      if (!settings.rememberLastSong) return
      void window.musicbox.savePlaybackState({
        currentSongId: nextQueue[index]?.id ?? null,
        currentPosition: audioRef.current.currentTime || 0,
        currentPlaylistId: playlistIdRef.current,
        shuffleEnabled: extra?.shuffle ?? shuffle,
        repeatMode: extra?.repeat ?? repeat,
        volume: extra?.volume ?? volume,
        queueSongIds: nextQueue.map((s) => s.id),
        queueIndex: index
      })
    },
    [currentIndex, queue, repeat, settings.rememberLastSong, shuffle, volume]
  )

  const loadAndPlay = useCallback(
    async (song: Song, play: boolean, startAt = 0) => {
      const audio = audioRef.current
      creditedRef.current = false
      listenedRef.current = 0
      audio.src = mediaSrc(song.id)
      audio.currentTime = startAt
      audio.playbackRate = speed
      if (play) {
        try {
          await ctxRef.current?.resume()
          await audio.play()
          setIsPlaying(true)
        } catch (error) {
          setIsPlaying(false)
          notify('Could not play this song. The file may be missing or damaged.', 'error')
          loggerSafe(error)
        }
      }
    },
    [notify, speed]
  )

  const playSongs = useCallback(
    async (songs: Song[], startIndex = 0, playlistId: number | null = null) => {
      if (!songs.length) return
      playlistIdRef.current = playlistId
      setQueue(songs)
      setCurrentIndex(startIndex)
      if (shuffle) {
        shuffleOrder.current = buildShuffleOrder(songs.length, startIndex)
        shuffleCursor.current = 0
      } else {
        shuffleOrder.current = null
      }
      await loadAndPlay(songs[startIndex], true)
    },
    [loadAndPlay, shuffle]
  )

  const next = useCallback(() => {
    if (!queue.length) return
    if (repeat === 'one') {
      audioRef.current.currentTime = 0
      void audioRef.current.play()
      return
    }
    if (shuffle && shuffleOrder.current) {
      const nextCursor = nextShuffleIndex(shuffleOrder.current, shuffleCursor.current, repeat === 'all')
      if (nextCursor == null) {
        setIsPlaying(false)
        audioRef.current.pause()
        return
      }
      shuffleCursor.current = nextCursor
      const index = shuffleOrder.current[nextCursor]
      setCurrentIndex(index)
      const song = queue[index]
      if (song) void loadAndPlay(song, true)
      return
    }
    if (currentIndex + 1 < queue.length) {
      const index = currentIndex + 1
      setCurrentIndex(index)
      void loadAndPlay(queue[index], true)
      return
    }
    if (repeat === 'all') {
      setCurrentIndex(0)
      void loadAndPlay(queue[0], true)
      return
    }
    setIsPlaying(false)
    audioRef.current.pause()
  }, [currentIndex, loadAndPlay, queue, repeat, shuffle])

  const previous = useCallback(() => {
    if (!queue.length) return
    if (audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0
      return
    }
    if (shuffle && shuffleOrder.current) {
      const prevCursor = prevShuffleIndex(shuffleOrder.current, shuffleCursor.current)
      shuffleCursor.current = prevCursor
      const index = shuffleOrder.current[prevCursor]
      setCurrentIndex(index)
      void loadAndPlay(queue[index], true)
      return
    }
    const index = Math.max(0, currentIndex - 1)
    setCurrentIndex(index)
    void loadAndPlay(queue[index], true)
  }, [currentIndex, loadAndPlay, queue, shuffle])

  const togglePlay = useCallback(() => {
    const audio = audioRef.current
    if (!current) return
    if (audio.paused) {
      void ctxRef.current?.resume()
      void audio.play().then(() => setIsPlaying(true)).catch(() => {
        notify('Could not start playback.', 'error')
      })
    } else {
      audio.pause()
      setIsPlaying(false)
    }
  }, [current, notify])

  const stop = useCallback(() => {
    const audio = audioRef.current
    audio.pause()
    audio.currentTime = 0
    setIsPlaying(false)
  }, [])

  const seek = useCallback((time: number) => {
    audioRef.current.currentTime = time
    setCurrentTime(time)
  }, [])

  const setVolume = useCallback(
    (value: number) => {
      const next = Math.min(1, Math.max(0, value))
      audioRef.current.volume = next
      setVolumeState(next)
      persist(undefined, undefined, { volume: next })
    },
    [persist]
  )

  const toggleMute = useCallback(() => {
    audioRef.current.muted = !audioRef.current.muted
    setMuted(audioRef.current.muted)
  }, [])

  const toggleShuffle = useCallback(() => {
    setShuffle((on) => {
      const next = !on
      if (next) {
        shuffleOrder.current = buildShuffleOrder(queue.length, currentIndex)
        shuffleCursor.current = 0
      } else {
        shuffleOrder.current = null
      }
      persist(undefined, undefined, { shuffle: next })
      return next
    })
  }, [currentIndex, persist, queue.length])

  const cycleRepeat = useCallback(() => {
    setRepeat((mode) => {
      const next: RepeatMode = mode === 'off' ? 'all' : mode === 'all' ? 'one' : 'off'
      persist(undefined, undefined, { repeat: next })
      return next
    })
  }, [persist])

  const setSpeed = useCallback((value: number) => {
    audioRef.current.playbackRate = value
    setSpeedState(value)
  }, [])

  const jumpTo = useCallback(
    (index: number) => {
      if (!queue[index]) return
      if (shuffle && shuffleOrder.current) {
        const found = shuffleOrder.current.indexOf(index)
        shuffleCursor.current = found >= 0 ? found : 0
      }
      setCurrentIndex(index)
      void loadAndPlay(queue[index], true)
    },
    [loadAndPlay, queue, shuffle]
  )

  const playSongNext = useCallback((song: Song) => {
    setQueue((prev) => {
      const insertAt = Math.min(prev.length, currentIndex + 1)
      const nextQueue = [...prev.slice(0, insertAt), song, ...prev.slice(insertAt)]
      return nextQueue
    })
    notify(`Playing next: ${song.title}`, 'success')
  }, [currentIndex, notify])

  const addToQueue = useCallback((songs: Song[]) => {
    setQueue((prev) => [...prev, ...songs])
    notify(songs.length === 1 ? 'Added to queue' : `Added ${songs.length} songs to queue`, 'success')
  }, [notify])

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => prev.filter((_, i) => i !== index))
    setCurrentIndex((cur) => (index < cur ? cur - 1 : cur))
  }, [])

  const moveQueueItem = useCallback((from: number, to: number) => {
    setQueue((prev) => {
      const next = prev.slice()
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      return next
    })
  }, [])

  const clearQueue = useCallback(() => {
    audioRef.current.pause()
    setQueue([])
    setCurrentIndex(0)
    setIsPlaying(false)
    shuffleOrder.current = null
  }, [])

  const startSleepTimer = useCallback((minutes: number) => {
    if (sleepTimerRef.current) window.clearInterval(sleepTimerRef.current)
    sleepEndRef.current = Date.now() + minutes * 60 * 1000
    setSleepRemaining(minutes * 60)
    sleepTimerRef.current = window.setInterval(() => {
      const left = Math.max(0, Math.round(((sleepEndRef.current ?? 0) - Date.now()) / 1000))
      setSleepRemaining(left)
      if (left <= 0) {
        audioRef.current.pause()
        setIsPlaying(false)
        if (sleepTimerRef.current) window.clearInterval(sleepTimerRef.current)
        sleepTimerRef.current = null
        setSleepRemaining(null)
      }
    }, 1000)
  }, [])

  const cancelSleepTimer = useCallback(() => {
    if (sleepTimerRef.current) window.clearInterval(sleepTimerRef.current)
    sleepTimerRef.current = null
    sleepEndRef.current = null
    setSleepRemaining(null)
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    audio.preload = 'metadata'
    audio.volume = volume

    let last = audio.currentTime
    const onTime = () => {
      const now = audio.currentTime
      const delta = now - last
      last = now
      setCurrentTime(now)
      if (delta > 0 && delta < 2) listenedRef.current += delta
      const song = queue[currentIndex]
      if (song && !creditedRef.current) {
        const enoughTime = listenedRef.current >= 30
        const enoughRatio = song.duration > 0 && listenedRef.current >= song.duration * 0.5
        if (enoughTime || enoughRatio) {
          creditedRef.current = true
          void window.musicbox.recordPlay(song.id, listenedRef.current)
        }
      }
    }
    const onMeta = () => setDuration(audio.duration || 0)
    const onEnded = () => {
      if (!settings.autoPlayNext && repeat === 'off') {
        setIsPlaying(false)
        return
      }
      next()
    }
    const onError = () => {
      notify('This song could not be played. It may be missing or the drive is disconnected.', 'error')
      if (settings.autoPlayNext) next()
    }

    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)
    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
    }
  }, [currentIndex, next, notify, queue, repeat, settings.autoPlayNext, volume])

  useEffect(() => {
    const id = window.setInterval(() => persist(), 8000)
    return () => window.clearInterval(id)
  }, [persist])

  useEffect(() => {
    if (!loaded || restoreOnce.current) return
    restoreOnce.current = true
    void (async () => {
      const state = await window.musicbox.getPlaybackState()
      setVolumeState(state.volume || settings.defaultVolume)
      audioRef.current.volume = state.volume || settings.defaultVolume
      setShuffle(state.shuffleEnabled || settings.defaultPlaybackMode === 'shuffle')
      setRepeat(state.repeatMode)
      setSpeedState(settings.playbackSpeed)
      audioRef.current.playbackRate = settings.playbackSpeed
      if (!settings.rememberLastSong || !state.queueSongIds.length) return
      const songs = await window.musicbox.getSongsByIds(state.queueSongIds)
      if (!songs.length) return
      playlistIdRef.current = state.currentPlaylistId
      setQueue(songs)
      const index = Math.min(state.queueIndex, songs.length - 1)
      setCurrentIndex(index)
      if (state.shuffleEnabled) {
        shuffleOrder.current = buildShuffleOrder(songs.length, index)
        shuffleCursor.current = 0
      }
      const startAt = settings.resumePlaybackPosition ? state.currentPosition : 0
      await loadAndPlay(songs[index], false, startAt)
    })()
  }, [loadAndPlay, loaded, settings.defaultPlaybackMode, settings.defaultVolume, settings.playbackSpeed, settings.rememberLastSong, settings.resumePlaybackPosition])

  const value = useMemo(
    () => ({
      queue,
      current,
      currentIndex,
      isPlaying,
      currentTime,
      duration,
      volume,
      muted,
      shuffle,
      repeat,
      speed,
      queueOpen,
      setQueueOpen,
      eqOpen,
      setEqOpen,
      sleepRemaining,
      startSleepTimer,
      cancelSleepTimer,
      playSongs,
      playSongNext,
      addToQueue,
      removeFromQueue,
      moveQueueItem,
      clearQueue,
      togglePlay,
      stop,
      next,
      previous,
      seek,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      setSpeed,
      jumpTo
    }),
    [
      addToQueue,
      cancelSleepTimer,
      clearQueue,
      current,
      currentIndex,
      currentTime,
      cycleRepeat,
      duration,
      eqOpen,
      isPlaying,
      jumpTo,
      moveQueueItem,
      muted,
      next,
      playSongNext,
      playSongs,
      previous,
      queue,
      queueOpen,
      removeFromQueue,
      repeat,
      seek,
      setVolume,
      shuffle,
      sleepRemaining,
      speed,
      startSleepTimer,
      stop,
      toggleMute,
      togglePlay,
      toggleShuffle,
      volume
    ]
  )

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}

function loggerSafe(error: unknown): void {
  console.error(error)
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider')
  return ctx
}
