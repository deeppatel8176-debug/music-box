# MusicBox

MusicBox is a simple offline Windows music player for listening to songs stored on your computer, USB drives, and external hard disks.

It does not use the internet. There is no login, no account, and no cloud.

## What you can do

1. Open MusicBox.
2. Choose the folder that contains your MP3 files.
3. Browse All Songs, Albums, Artists, Playlists, and Favourites.
4. Press Play.
5. Listen in order, or use Shuffle.

## Requirements

- Windows 10 or Windows 11 (64-bit)
- Node.js 20 or later (only needed if you run from source)

## Run from source

```bash
npm install
npm run dev
```

This starts MusicBox in development mode.

## Tests

```bash
npm test
```

## Build the Windows installer

```bash
npm run dist
```

Output files are created in the `release` folder:

- `MusicBox Setup x.x.x.exe` — installer with desktop and Start menu shortcuts
- `MusicBox-Portable-x.x.x.exe` — portable version that does not need installation

Your original music files are never copied into MusicBox and are never deleted when you uninstall the app.

Library information (playlists, favourites, settings) is stored locally in your Windows user data folder.

## Using MusicBox

### First time

If you have not added music yet, you will see:

- **Welcome to MusicBox**
- **Add Music Folder** — choose a folder. MusicBox scans it, including subfolders.
- **Browse Music Files** — pick individual songs.

### Everyday listening

- Click a song to play it.
- Use the bar at the bottom for Play, Pause, Previous, Next, Shuffle, Repeat, and volume.
- Shuffle plays each song in the current list once before repeating.
- Repeat one plays the same song again. Repeat all starts the list over.

### Playlists

Open **Playlists** and create lists such as Gujarati Songs, Hindi Songs, or Bhajans.

Deleting a playlist never deletes the original files.

### External drives

If you unplug a USB drive or hard disk, MusicBox keeps the song names and marks them unavailable.

When you plug the drive back in, MusicBox restores those songs automatically when it can see the folder again.

### Backup

Settings → Backup library saves playlists and library information to a JSON file. Music files themselves are not included.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Space | Play / Pause |
| Ctrl + Right | Next song |
| Ctrl + Left | Previous song |
| Ctrl + Up / Down | Volume |
| Ctrl + F | Search |
| Ctrl + O | Open files |
| Ctrl + Shift + O | Add music folder |

Shortcuts are ignored while you are typing in a search box.

## Project layout

- `electron/` — desktop window, file dialogs, SQLite, scanning
- `src/` — React interface
- `database/` — schema and migrations
- `shared/` — types and shuffle logic used by tests

## Privacy

MusicBox does not collect personal information, does not upload your songs, and does not require a network connection for normal use.
