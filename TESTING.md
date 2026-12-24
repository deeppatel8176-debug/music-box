# MusicBox testing report

Date: 2026-12-01

This report covers automated tests and the manual checks that should be run on a Windows PC with real audio files.

## Automated tests

Command: `npm test`

Covered:

- Fisher-Yates shuffle order keeps the current song first
- Next/Previous walk the same shuffle cycle (does not reshuffle on every Next)
- Repeat-all wraps the shuffle cycle
- Path guard allows files only inside user-selected folders
- Duration formatting

## Manual tests

Use real MP3/FLAC/M4A files. Do not use dummy library rows as a substitute.

### Library

- [ ] Import a single audio file with **Browse Music Files**
- [ ] Import a folder with nested albums
- [ ] Import a second folder
- [ ] Confirm duplicates are counted and not duplicated in All Songs
- [ ] Remove a song from the library and confirm the original file is still on disk
- [ ] Search by song name, artist, and album
- [ ] Sort A–Z, recently added, and duration
- [ ] Filter by genre
- [ ] Large library: several thousand files still scroll smoothly (virtualized table)

### Playback

- [ ] Play, pause, resume, stop
- [ ] Seek with the progress bar
- [ ] Volume and mute
- [ ] Playback speed in Settings
- [ ] Sequential next/previous
- [ ] Shuffle: next stays on the shuffled order; previous returns to the earlier shuffled song
- [ ] Repeat one
- [ ] Repeat all after the last song
- [ ] Queue: add, play next, reorder upcoming, remove, clear
- [ ] Music continues while switching Home / Songs / Settings
- [ ] Restart app with “Remember last played song” and “Resume position” enabled

### Playlists, favourites, history

- [ ] Create, rename, delete playlist
- [ ] Add and remove songs
- [ ] Play all and shuffle playlist
- [ ] Favourite and unfavourite
- [ ] Recently Played updates after listening 30 seconds or half the song
- [ ] Most Played does not jump after a 1-second start

### External storage

- [ ] Add a USB folder, play a song, unplug drive
- [ ] Songs become unavailable; records remain
- [ ] Plug the drive back in; availability restores

### Application

- [ ] Light, dark, and system theme
- [ ] Sleep timer stops playback
- [ ] Equalizer presets change the sound without restarting the song
- [ ] Backup and restore (confirm dialog appears)
- [ ] Keyboard shortcuts work; Space does not pause while typing in search
- [ ] Windows installer creates desktop and Start menu shortcuts
- [ ] Uninstall leaves original MP3 files in place

## Known limits

- Playback uses the Windows/Chromium audio engine. Some rare codecs may not play even if they appear in the library.
- Album artwork is read from file tags. Folders that only contain a separate `cover.jpg` next to the files will not always show that image.
- Native module `better-sqlite3` must be rebuilt for Electron (`postinstall` / `electron-builder install-app-deps`).
