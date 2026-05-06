# ANA

ANA is a local-first macOS desktop app for organizing music projects, demos, versions, notes, lyrics, and release work. It uses Electron for the native desktop shell, React for the interface, Tailwind for styling, and a local JSON library stored under the app's macOS user data folder.

No login, no backend, no cloud sync, and no uploads are required for the MVP.

## Implementation Plan

1. Desktop foundation
   - Electron main process opens ANA as a normal macOS app.
   - React/Vite renders the app UI.
   - Tailwind provides the dark studio interface.

2. Local storage
   - Metadata is saved to `library.json` in Electron `userData`.
   - Recent metadata backups are written automatically under `backups`.
   - Covers dropped/imported into ANA are copied into managed app storage.
   - Audio picked from disk is referenced by original path; ANA does not upload it.

3. Music library
   - Projects support Single, EP, Album, Mixtape, and Beat Pack types.
   - Projects include title, cover, description, status, release date, tags, pin/archive state, notes, timestamp notes, and tracks.
   - Tracks include title, cover artwork, lyrics, notes, BPM, key, mood, genre, collaborators, status, timestamp notes, versions, and current version.
   - Library folders group projects without moving source audio files.

4. File and version workflows
   - Import audio with native file picker or drag and drop.
   - Add multiple versions per track.
   - Mark a version as current.
   - Replace a version file without changing the version record.
   - Add, change, or remove custom cover artwork per song.
   - Reveal referenced audio in Finder.
   - Delete metadata without deleting original referenced source audio.

5. Product UI
   - Dashboard, Library, Projects, Tracks, Notes, Archive, and Settings.
   - Search, filters, sort, pinned projects, archive view, recent work, unfinished songs, release-ready projects, and stats.
   - Project track lists can be sorted A-Z or manually reordered by dragging.
   - Library projects can be assigned to folders, dragged into folders, and viewed by custom order, date, title, or release date.
   - Library supports grid and list display modes.
   - ANA Wrapped stats show local listening time, total plays, top songs, and top project.
   - Optional local app lock protects relaunches with a PIN and Touch ID on supported Macs.
   - Built-in audio player with play/pause, seek, duration, volume, speed, pitch preservation, A/B loop markers, and timestamp note capture.
   - Player progress bar uses wavesurfer.js to render a real waveform (peaks cached per file). Falls back to a flat slider while decoding or on error.
   - Player exposes a Spotify-style queue panel showing Up Next plus recently played history; tabs respect current shuffle/repeat mode.
   - Cmd/Ctrl-click projects or tracks to multi-select; bulk bar can change status, archive, move to folder, move tracks across projects, or delete in one action.
   - Global Cmd/Ctrl+Z undo and Cmd/Ctrl+Shift+Z redo for content edits (project/track/version/folder mutations). Settings, volume, stats, and playback are excluded from history.
   - Library project drag-and-drop is one atomic op: drop placement and any folder change save together so reordering does not bounce back.
   - Dragging works in both grid and list views with insertion guides; sort mode auto-flips to "custom".

## Project Structure

```text
ANA/
  electron/
    main.js              Electron app shell, local JSON storage, dialogs, Finder reveal
    preload.js           Safe renderer API bridge
  src/
    App.jsx              Routes, global dialogs, drag/drop wiring, context menus
    main.jsx             React entrypoint
    index.css            Tailwind base styles and component classes
    components/
      Cover.jsx          Cover artwork tile
      DropZone.jsx       Global drag/drop overlay
      EmptyState.jsx     Empty states
      Modal.jsx          Shared modal
      Player.jsx         Built-in local audio player
      ProjectCard.jsx    Project grid card
      Sidebar.jsx        Main navigation
      StatusBadge.jsx    Status indicator
      Topbar.jsx         Header and search
      TrackRow.jsx       Reusable track row
    lib/
      audio.js           Shared HTML audio element and playback controls
      constants.js       Project types, statuses, keys, supported extensions
      store.js           Zustand library state and persistence actions
      utils.js           Formatting, search, file URL helpers
    pages/
      Archive.jsx
      Dashboard.jsx
      Library.jsx
      Notes.jsx
      ProjectDetail.jsx
      Settings.jsx
      Tracks.jsx
  ANA.png                App icon source
  index.html             Vite HTML entry
  package.json           Scripts, dependencies, electron-builder config
  tailwind.config.js
  vite.config.js
```

## Setup

```bash
npm install
```

## Run In Development

```bash
npm run dev
```

This starts Vite on `http://localhost:5173` and opens ANA in Electron.

## Build The Web Bundle

```bash
npm run build:web
```

## Build The macOS App

```bash
npm run build:mac
```

The packaged app output is written to `dist-app/`.

## Local Data

ANA stores metadata locally in Electron's `userData` directory. You can reveal that folder from `Settings -> Local storage`.

Audio files imported through the native picker are referenced by original file path. If a drag/drop source cannot expose a disk path, ANA stores a managed copy inside the app data folder.

## Backup

Use `Settings -> Backup -> export backup` to save library metadata as JSON. Importing a backup replaces the current metadata library.
