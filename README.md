Local-first macOS desktop app for organizing music projects, demos, versions, notes, lyrics, and release work. Built with Electron, React, Tailwind, and a local JSON library stored in the app's macOS user data folder.

No login, no backend, no cloud sync, no uploads required.

## Features

- Projects support Single, EP, Album, Mixtape, and Beat Pack types
- Tracks include title, lyrics, notes, BPM, key, mood, genre, collaborators, status, versions, and cover art
- Library folders group projects without moving source audio files
- Import audio with native file picker or drag and drop
- Multiple versions per track; mark a version as current
- Built-in audio player with waveform, seek, volume, speed, A/B loop, and timestamp notes
- Spotify-style queue panel with shuffle and repeat
- Wrapped stats: listening time, total plays, top songs, top project
- Optional launch lock with PIN and Touch ID
- Cmd+Z / Cmd+Shift+Z undo and redo for all content edits
- Multi-select projects and tracks; bulk status change, archive, move, or delete
- Grid and list view modes; drag-and-drop reorder in both views

## Project Structure

```text
electron/
  main.js       Electron shell, local JSON storage, dialogs, Finder reveal
  preload.js    Safe renderer API bridge
src/
  App.jsx       Routes, global dialogs, drag/drop, keyboard shortcuts
  main.jsx      React entrypoint
  index.css     Tailwind base and component classes
  components/
    Cover.jsx
    DropZone.jsx
    EmptyState.jsx
    Modal.jsx
    Player.jsx
    ProjectCard.jsx
    QueuePanel.jsx
    BulkBar.jsx
    Waveform.jsx
    Sidebar.jsx
    StatusBadge.jsx
    Topbar.jsx
    TrackRow.jsx
    LockScreen.jsx
  lib/
    audio.js      Shared audio element, queue, shuffle, stats
    constants.js  Project types, statuses, keys, extensions
    store.js      Zustand state and persistence
    utils.js      Formatting, search, file URL helpers
  pages/
    Archive.jsx
    Dashboard.jsx
    Library.jsx
    Notes.jsx
    ProjectDetail.jsx
    Settings.jsx
    Tracks.jsx
index.html
package.json
tailwind.config.js
vite.config.js
```

## Setup

```bash
npm install
```

## Run in Development

```bash
npm run dev
```

Starts Vite on `http://localhost:5173` and opens the app in Electron.

## Build

```bash
npm run build:mac
```

Output written to `dist-app/`.

## Local Data

Metadata is stored in Electron's `userData` directory. Reveal it from `Settings → Local storage`.

Audio files imported through the native picker are referenced by original path. Drag-drop imports are copied into managed app storage.

## Backup

`Settings → Backup → export backup` saves library metadata as JSON. Importing replaces the current library.
