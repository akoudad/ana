import { create } from 'zustand';
import { uid, debounce, probeDuration } from './utils.js';

const api = window.api;

const persist = debounce((data) => api?.saveLib?.(data), 350);

const emptyNotes = () => ({ lyrics: '', mix: '', recording: '', ideas: '', todo: '', feedback: '' });

const defaultStats = () => ({ totalPlays: 0, totalSeconds: 0, projects: {}, tracks: {} });
const defaultSettings = () => ({
  volume: 0.9,
  libraryName: 'ANA',
  handle: '',
  lock: { enabled: false, pinHash: '', touchId: false }
});

const newFolder = (overrides = {}) => ({
  id: uid(),
  name: 'untitled folder',
  created: Date.now(),
  updated: Date.now(),
  ...overrides
});

const newProject = (overrides = {}) => ({
  id: uid(),
  type: 'single',
  title: 'untitled project',
  folderId: null,
  coverPath: null,
  description: '',
  status: 'idea',
  releaseDate: null,
  tags: [],
  pinned: false,
  archived: false,
  notes: emptyNotes(),
  timestampNotes: [],
  tracks: [],
  created: Date.now(),
  updated: Date.now(),
  ...overrides
});

const newTrack = (overrides = {}) => ({
  id: uid(),
  title: 'untitled track',
  coverPath: null,
  lyrics: '',
  notes: '',
  bpm: null,
  key: null,
  mood: '',
  genre: '',
  collaborators: [],
  status: 'idea',
  versions: [],
  activeVersionId: null,
  timestampNotes: [],
  created: Date.now(),
  updated: Date.now(),
  ...overrides
});

const newVersion = (f, label = 'v1') => ({
  id: uid(),
  label,
  name: f.name,
  path: f.path,
  originalPath: f.originalPath || f.path,
  ext: f.ext,
  size: f.size,
  managed: f.managed !== false,
  duration: 0,
  importedAt: f.importedAt || Date.now()
});

const versionFilePatch = (f) => ({
  name: f.name,
  path: f.path,
  originalPath: f.originalPath || f.path,
  ext: f.ext,
  size: f.size,
  managed: f.managed !== false,
  duration: 0,
  importedAt: f.importedAt || Date.now(),
  replacedAt: Date.now()
});

// undo/redo history. lib snapshots only — no playback/UI/selection state.
const HISTORY_LIMIT = 40;
let undoStack = [];
let redoStack = [];
let suppressHistory = false;

const cloneLib = (lib) => JSON.parse(JSON.stringify(lib));

function pushHistory(prevLib) {
  if (suppressHistory) return;
  undoStack.push(cloneLib(prevLib));
  if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
  redoStack = [];
}

// wrap zustand `set` so any update that touches `lib` automatically snapshots
// the previous lib into the undo stack.
const wrapSet = (rawSet, getState) => (updater, replace) => {
  if (suppressHistory) return rawSet(updater, replace);
  const before = getState().lib;
  const next = typeof updater === 'function' ? updater(getState()) : updater;
  if (next && Object.prototype.hasOwnProperty.call(next, 'lib') && next.lib !== before) {
    pushHistory(before);
    if (next.canUndo === undefined) next.canUndo = true;
    if (next.canRedo === undefined) next.canRedo = false;
  }
  rawSet(next, replace);
};

export const useStore = create((rawSet, get) => {
  const set = wrapSet(rawSet, get);
  return {
  // raw lib
  lib: {
    version: 1,
    folders: [],
    projects: [],
    stats: defaultStats(),
    settings: defaultSettings()
  },
  loaded: false,
  canUndo: false,
  canRedo: false,

  // playback
  playing: { projectId: null, trackId: null, versionId: null },
  isPaused: true,
  currentTime: 0,
  duration: 0,
  volume: 0.9,
  speed: 1,
  preservePitch: true,
  shuffleMode: 'off',
  repeatMode: 'off',
  loopA: null,
  loopB: null,
  loopOn: false,

  // ui
  search: '',
  filters: { type: 'all', status: 'all', sort: 'updated', view: 'grid' },
  sidebarCollapsed: false,

  init: async () => {
    const raw = await api.loadLib();
    const lib = normalizeLib(raw);
    suppressHistory = true;
    rawSet({ lib, loaded: true, volume: lib.settings.volume ?? 0.9, canUndo: false, canRedo: false });
    suppressHistory = false;
  },

  save: () => persist(get().lib),

  // ── projects ──
  createProject: (overrides = {}) => {
    const p = newProject(overrides);
    set(s => ({ lib: { ...s.lib, projects: [...s.lib.projects, p] } }));
    get().save();
    return p;
  },

  updateProject: (id, patch) => {
    set(s => ({
      lib: {
        ...s.lib,
        projects: s.lib.projects.map(p =>
          p.id === id ? { ...p, ...patch, updated: Date.now() } : p
        )
      }
    }));
    get().save();
  },

  deleteProject: async (id) => {
    const proj = get().lib.projects.find(p => p.id === id);
    if (!proj) return;
    for (const t of proj.tracks || []) {
      if (t.coverPath) await api.deleteFile(t.coverPath);
      for (const v of t.versions || []) await deleteManagedFile(v);
    }
    if (proj.coverPath) await api.deleteFile(proj.coverPath);
    set(s => {
      const stats = removeProjectStats(s.lib.stats, proj);
      return { lib: { ...s.lib, projects: s.lib.projects.filter(p => p.id !== id), stats } };
    });
    get().save();
  },

  reorderProjects: (dragId, targetId, placement = 'before') => {
    if (!dragId || !targetId || dragId === targetId) return;
    set(s => {
      const dragged = s.lib.projects.find(p => p.id === dragId);
      if (!dragged) return s;
      const withoutDragged = s.lib.projects.filter(p => p.id !== dragId);
      const targetIndex = withoutDragged.findIndex(p => p.id === targetId);
      if (targetIndex < 0) return s;
      const insertAt = placement === 'after' ? targetIndex + 1 : targetIndex;
      const projects = [
        ...withoutDragged.slice(0, insertAt),
        dragged,
        ...withoutDragged.slice(insertAt)
      ];
      return { lib: { ...s.lib, projects } };
    });
    get().save();
  },

  // single atomic action: re-folder + reposition in one set() so the target
  // index is computed against the post-folder state and only one save fires.
  reorderAndMoveProject: (dragId, targetId, placement = 'before') => {
    if (!dragId || !targetId || dragId === targetId) return;
    set(s => {
      const dragged = s.lib.projects.find(p => p.id === dragId);
      const target = s.lib.projects.find(p => p.id === targetId);
      if (!dragged || !target) return s;

      const targetFolderId = target.folderId || null;
      const movedDragged = dragged.folderId === targetFolderId
        ? dragged
        : { ...dragged, folderId: targetFolderId, updated: Date.now() };

      const withoutDragged = s.lib.projects.filter(p => p.id !== dragId);
      const targetIndex = withoutDragged.findIndex(p => p.id === targetId);
      if (targetIndex < 0) return s;

      const insertAt = placement === 'after' ? targetIndex + 1 : targetIndex;
      const projects = [
        ...withoutDragged.slice(0, insertAt),
        movedDragged,
        ...withoutDragged.slice(insertAt)
      ];
      return { lib: { ...s.lib, projects } };
    });
    get().save();
  },

  moveProjectToTop: (projectId) => {
    set(s => {
      const project = s.lib.projects.find(p => p.id === projectId);
      if (!project) return s;
      return {
        lib: {
          ...s.lib,
          projects: [project, ...s.lib.projects.filter(p => p.id !== projectId)]
        }
      };
    });
    get().save();
  },

  sortProjects: (mode) => {
    set(s => {
      const sorters = {
        title: (a, b) => (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' }),
        updated: (a, b) => (b.updated || 0) - (a.updated || 0),
        created: (a, b) => (b.created || 0) - (a.created || 0),
        release: (a, b) => (b.releaseDate || 0) - (a.releaseDate || 0)
      };
      const sorter = sorters[mode] || sorters.updated;
      return { lib: { ...s.lib, projects: [...s.lib.projects].sort(sorter) } };
    });
    get().save();
  },

  // ── folders ──
  createFolder: (name = 'untitled folder') => {
    const folder = newFolder({ name: name.trim() || 'untitled folder' });
    set(s => ({ lib: { ...s.lib, folders: [...(s.lib.folders || []), folder] } }));
    get().save();
    return folder;
  },

  updateFolder: (id, patch) => {
    set(s => ({
      lib: {
        ...s.lib,
        folders: (s.lib.folders || []).map(f => f.id === id ? { ...f, ...patch, updated: Date.now() } : f)
      }
    }));
    get().save();
  },

  deleteFolder: (id) => {
    set(s => ({
      lib: {
        ...s.lib,
        folders: (s.lib.folders || []).filter(f => f.id !== id),
        projects: s.lib.projects.map(p => p.folderId === id ? { ...p, folderId: null, updated: Date.now() } : p)
      }
    }));
    get().save();
  },

  moveProjectToFolder: (projectId, folderId) => {
    const normalized = folderId && folderId !== 'none' ? folderId : null;
    get().updateProject(projectId, { folderId: normalized });
  },

  togglePin: (id) => {
    const p = get().lib.projects.find(x => x.id === id);
    get().updateProject(id, { pinned: !p?.pinned });
  },

  toggleArchive: (id) => {
    const p = get().lib.projects.find(x => x.id === id);
    get().updateProject(id, { archived: !p?.archived });
  },

  setProjectCover: async (projectId, srcPathOrFile) => {
    const proj = get().lib.projects.find(p => p.id === projectId);
    if (!proj) return;
    let r;
    if (typeof srcPathOrFile === 'string') {
      r = await api.importPath(srcPathOrFile, 'image');
    } else {
      const buf = await srcPathOrFile.arrayBuffer();
      r = await api.importBuffer({
        buffer: new Uint8Array(buf),
        name: srcPathOrFile.name || 'cover.png',
        kind: 'image'
      });
    }
    const old = proj.coverPath;
    get().updateProject(projectId, { coverPath: r.path });
    if (old) api.deleteFile(old);
  },

  // ── tracks ──
  addTrack: (projectId, overrides = {}) => {
    const proj = get().lib.projects.find(p => p.id === projectId);
    if (!proj) return null;
    const t = newTrack(overrides);
    get().updateProject(projectId, { tracks: [...proj.tracks, t] });
    return t;
  },

  updateTrack: (projectId, trackId, patch) => {
    const proj = get().lib.projects.find(p => p.id === projectId);
    if (!proj) return;
    const tracks = proj.tracks.map(t =>
      t.id === trackId ? { ...t, ...patch, updated: Date.now() } : t
    );
    get().updateProject(projectId, { tracks });
  },

  deleteTrack: async (projectId, trackId) => {
    const proj = get().lib.projects.find(p => p.id === projectId);
    if (!proj) return;
    const t = proj.tracks.find(x => x.id === trackId);
    if (t) {
      if (t.coverPath) await api.deleteFile(t.coverPath);
      for (const v of t.versions || []) await deleteManagedFile(v);
    }
    set(s => {
      const stats = removeTrackStats(s.lib.stats, trackId);
      const projects = s.lib.projects.map(p =>
        p.id === projectId
          ? { ...p, tracks: p.tracks.filter(x => x.id !== trackId), updated: Date.now() }
          : p
      );
      return { lib: { ...s.lib, projects, stats } };
    });
    get().save();
    const playing = get().playing;
    if (playing.trackId === trackId) get().stopPlayback();
  },

  moveTrackToProject: (sourceProjectId, trackId, targetProjectId) => {
    if (!sourceProjectId || !targetProjectId || sourceProjectId === targetProjectId) return;
    const source = get().lib.projects.find(p => p.id === sourceProjectId);
    const target = get().lib.projects.find(p => p.id === targetProjectId);
    const track = source?.tracks.find(t => t.id === trackId);
    if (!source || !target || !track) return;
    set(s => {
      const stats = moveTrackStats(s.lib.stats, sourceProjectId, targetProjectId, trackId);
      const projects = s.lib.projects.map(p => {
        if (p.id === sourceProjectId) {
          return { ...p, tracks: p.tracks.filter(t => t.id !== trackId), updated: Date.now() };
        }
        if (p.id === targetProjectId) {
          return { ...p, tracks: [...p.tracks, { ...track, updated: Date.now() }], updated: Date.now() };
        }
        return p;
      });
      const playing = s.playing.trackId === trackId
        ? { ...s.playing, projectId: targetProjectId }
        : s.playing;
      return { lib: { ...s.lib, projects, stats }, playing };
    });
    get().save();
  },

  setTrackCover: async (projectId, trackId, srcPathOrFile) => {
    const track = findTrack(get(), projectId, trackId);
    if (!track) return;
    let r;
    if (typeof srcPathOrFile === 'string') {
      r = await api.importPath(srcPathOrFile, 'image');
    } else {
      const buf = await srcPathOrFile.arrayBuffer();
      r = await api.importBuffer({
        buffer: new Uint8Array(buf),
        name: srcPathOrFile.name || 'cover.png',
        kind: 'image'
      });
    }
    const old = track.coverPath;
    get().updateTrack(projectId, trackId, { coverPath: r.path });
    if (old) api.deleteFile(old);
  },

  clearTrackCover: async (projectId, trackId) => {
    const track = findTrack(get(), projectId, trackId);
    if (!track?.coverPath) return;
    const old = track.coverPath;
    get().updateTrack(projectId, trackId, { coverPath: null });
    await api.deleteFile(old);
  },

  // ── versions ──
  addVersionFromPath: async (projectId, trackId, srcPath, label) => {
    const f = await api.importPath(srcPath, 'audio');
    const v = newVersion(f, label || `v${(currentVersionsCount(get(), projectId, trackId) + 1)}`);
    addVersionInternal(get, set, projectId, trackId, v);
    probeDuration(v.path).then(dur => {
      if (dur > 0) updateVersionInternal(get, set, projectId, trackId, v.id, { duration: dur });
    });
    return v;
  },

  addVersionFromFile: async (projectId, trackId, file, label) => {
    try {
      const diskPath = api.pathForFile?.(file);
      if (diskPath) return await get().addVersionFromPath(projectId, trackId, diskPath, label);
    } catch {}

    const buf = await file.arrayBuffer();
    const f = await api.importBuffer({
      buffer: new Uint8Array(buf),
      name: file.name || 'audio',
      kind: 'audio'
    });
    const v = newVersion(f, label || `v${(currentVersionsCount(get(), projectId, trackId) + 1)}`);
    addVersionInternal(get, set, projectId, trackId, v);
    probeDuration(v.path).then(dur => {
      if (dur > 0) updateVersionInternal(get, set, projectId, trackId, v.id, { duration: dur });
    });
    return v;
  },

  replaceVersionFromPath: async (projectId, trackId, versionId, srcPath) => {
    const t = findTrack(get(), projectId, trackId);
    const old = t?.versions?.find(x => x.id === versionId);
    if (!old) return null;

    const f = await api.importPath(srcPath, 'audio');
    const patch = versionFilePatch(f);
    replaceVersionInternal(get, set, projectId, trackId, versionId, patch);

    probeDuration(patch.path).then(dur => {
      if (dur > 0) updateVersionInternal(get, set, projectId, trackId, versionId, { duration: dur });
    });

    if (old.path !== patch.path) await deleteManagedFile(old);
    return { ...old, ...patch };
  },

  replaceVersionFromFile: async (projectId, trackId, versionId, file) => {
    try {
      const diskPath = api.pathForFile?.(file);
      if (diskPath) return await get().replaceVersionFromPath(projectId, trackId, versionId, diskPath);
    } catch {}

    const t = findTrack(get(), projectId, trackId);
    const old = t?.versions?.find(x => x.id === versionId);
    if (!old) return null;

    const buf = await file.arrayBuffer();
    const f = await api.importBuffer({
      buffer: new Uint8Array(buf),
      name: file.name || 'audio',
      kind: 'audio'
    });
    const patch = versionFilePatch(f);
    replaceVersionInternal(get, set, projectId, trackId, versionId, patch);

    probeDuration(patch.path).then(dur => {
      if (dur > 0) updateVersionInternal(get, set, projectId, trackId, versionId, { duration: dur });
    });

    if (old.path !== patch.path) await deleteManagedFile(old);
    return { ...old, ...patch };
  },

  setActiveVersion: (projectId, trackId, versionId) => {
    get().updateTrack(projectId, trackId, { activeVersionId: versionId });
  },

  renameVersion: (projectId, trackId, versionId, label) => {
    const t = findTrack(get(), projectId, trackId);
    if (!t) return;
    const versions = t.versions.map(v => v.id === versionId ? { ...v, label } : v);
    get().updateTrack(projectId, trackId, { versions });
  },

  deleteVersion: async (projectId, trackId, versionId) => {
    const t = findTrack(get(), projectId, trackId);
    if (!t) return;
    if (t.versions.length <= 1) {
      alert('cannot delete the only version. delete the track instead.');
      return;
    }
    const v = t.versions.find(x => x.id === versionId);
    if (v) await deleteManagedFile(v);
    const versions = t.versions.filter(x => x.id !== versionId);
    const activeVersionId = t.activeVersionId === versionId ? versions[0]?.id : t.activeVersionId;
    get().updateTrack(projectId, trackId, { versions, activeVersionId });
  },

  // ── timestamp notes ──
  addTimestampNote: (projectId, trackId, time, text) => {
    if (trackId) {
      const t = findTrack(get(), projectId, trackId);
      if (!t) return;
      const tn = [...(t.timestampNotes || []), { id: uid(), time, text, created: Date.now() }];
      tn.sort((a, b) => a.time - b.time);
      get().updateTrack(projectId, trackId, { timestampNotes: tn });
    } else {
      const p = get().lib.projects.find(x => x.id === projectId);
      if (!p) return;
      const tn = [...(p.timestampNotes || []), { id: uid(), time, text, created: Date.now() }];
      tn.sort((a, b) => a.time - b.time);
      get().updateProject(projectId, { timestampNotes: tn });
    }
  },

  removeTimestampNote: (projectId, trackId, id) => {
    if (trackId) {
      const t = findTrack(get(), projectId, trackId);
      if (!t) return;
      get().updateTrack(projectId, trackId, { timestampNotes: (t.timestampNotes || []).filter(x => x.id !== id) });
    } else {
      const p = get().lib.projects.find(x => x.id === projectId);
      if (!p) return;
      get().updateProject(projectId, { timestampNotes: (p.timestampNotes || []).filter(x => x.id !== id) });
    }
  },

  // ── playback ──
  setPlaying: (info) => set({ playing: info }),
  setPaused: (v) => set({ isPaused: v }),
  setCurrentTime: (t) => set({ currentTime: t }),
  setDuration: (d) => set({ duration: d }),
  setVolume: (v) => {
    suppressHistory = true;
    rawSet(s => ({ volume: v, lib: { ...s.lib, settings: { ...s.lib.settings, volume: v } } }));
    suppressHistory = false;
    get().save();
  },
  setShuffleMode: (mode) => set({ shuffleMode: mode }),
  setRepeatMode: (mode) => set({ repeatMode: mode }),
  setSpeed: (v) => set({ speed: v }),
  setPreservePitch: (v) => set({ preservePitch: v }),
  setLoopA: (v) => set({ loopA: v }),
  setLoopB: (v) => set({ loopB: v }),
  setLoopOn: (v) => set({ loopOn: v }),
  resetLoop: () => set({ loopA: null, loopB: null, loopOn: false }),

  recordPlay: (projectId, trackId) => {
    if (!projectId || !trackId) return;
    suppressHistory = true;
    rawSet(s => {
      const stats = cloneStats(s.lib.stats);
      const now = Date.now();
      stats.totalPlays += 1;
      stats.projects[projectId] = bumpPlay(stats.projects[projectId], now);
      stats.tracks[trackId] = { ...bumpPlay(stats.tracks[trackId], now), projectId };
      return { lib: { ...s.lib, stats } };
    });
    suppressHistory = false;
    get().save();
  },

  recordListenSeconds: (projectId, trackId, seconds) => {
    if (!projectId || !trackId || !Number.isFinite(seconds) || seconds <= 0) return;
    const safeSeconds = Math.min(seconds, 30);
    suppressHistory = true;
    rawSet(s => {
      const stats = cloneStats(s.lib.stats);
      const now = Date.now();
      stats.totalSeconds += safeSeconds;
      stats.projects[projectId] = bumpSeconds(stats.projects[projectId], safeSeconds, now);
      stats.tracks[trackId] = { ...bumpSeconds(stats.tracks[trackId], safeSeconds, now), projectId };
      return { lib: { ...s.lib, stats } };
    });
    suppressHistory = false;
    get().save();
  },

  stopPlayback: () => set({
    playing: { projectId: null, trackId: null, versionId: null },
    isPaused: true,
    currentTime: 0,
    duration: 0,
    loopA: null, loopB: null, loopOn: false
  }),

  // ── ui ──
  setSearch: (s) => set({ search: s }),
  setFilters: (patch) => set(s => ({ filters: { ...s.filters, ...patch } })),
  toggleSidebar: () => set(s => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  // ── selection (multi-select) ──
  selectedProjectIds: [],
  selectedTrackIds: [], // {projectId, trackId} pairs flattened as `${pid}:${tid}`

  toggleProjectSelected: (id, opts = {}) => {
    suppressHistory = true;
    rawSet(s => {
      const sel = new Set(s.selectedProjectIds);
      if (opts.range && s.selectedProjectIds.length > 0) {
        const last = s.selectedProjectIds[s.selectedProjectIds.length - 1];
        const order = s.lib.projects.map(p => p.id);
        const a = order.indexOf(last);
        const b = order.indexOf(id);
        if (a >= 0 && b >= 0) {
          const [lo, hi] = a < b ? [a, b] : [b, a];
          for (let i = lo; i <= hi; i++) sel.add(order[i]);
        }
      } else if (sel.has(id)) sel.delete(id);
      else sel.add(id);
      return { selectedProjectIds: Array.from(sel) };
    });
    suppressHistory = false;
  },

  toggleTrackSelected: (projectId, trackId) => {
    const key = `${projectId}:${trackId}`;
    suppressHistory = true;
    rawSet(s => {
      const sel = new Set(s.selectedTrackIds);
      if (sel.has(key)) sel.delete(key);
      else sel.add(key);
      return { selectedTrackIds: Array.from(sel) };
    });
    suppressHistory = false;
  },

  clearSelection: () => {
    suppressHistory = true;
    rawSet({ selectedProjectIds: [], selectedTrackIds: [] });
    suppressHistory = false;
  },

  // bulk project ops
  bulkArchiveProjects: (ids, archived = true) => {
    set(s => ({
      lib: {
        ...s.lib,
        projects: s.lib.projects.map(p =>
          ids.includes(p.id) ? { ...p, archived, updated: Date.now() } : p
        )
      }
    }));
    get().save();
  },

  bulkSetProjectStatus: (ids, status) => {
    set(s => ({
      lib: {
        ...s.lib,
        projects: s.lib.projects.map(p =>
          ids.includes(p.id) ? { ...p, status, updated: Date.now() } : p
        )
      }
    }));
    get().save();
  },

  bulkMoveProjectsToFolder: (ids, folderId) => {
    const normalized = folderId && folderId !== 'none' ? folderId : null;
    set(s => ({
      lib: {
        ...s.lib,
        projects: s.lib.projects.map(p =>
          ids.includes(p.id) ? { ...p, folderId: normalized, updated: Date.now() } : p
        )
      }
    }));
    get().save();
  },

  bulkDeleteProjects: async (ids) => {
    for (const id of ids) await get().deleteProject(id);
  },

  // bulk track ops (keys are `${projectId}:${trackId}`)
  bulkSetTrackStatus: (keys, status) => {
    const map = new Map();
    keys.forEach(k => {
      const [pid, tid] = k.split(':');
      if (!map.has(pid)) map.set(pid, new Set());
      map.get(pid).add(tid);
    });
    set(s => ({
      lib: {
        ...s.lib,
        projects: s.lib.projects.map(p => {
          const set = map.get(p.id);
          if (!set) return p;
          return {
            ...p,
            tracks: p.tracks.map(t =>
              set.has(t.id) ? { ...t, status, updated: Date.now() } : t
            ),
            updated: Date.now()
          };
        })
      }
    }));
    get().save();
  },

  bulkDeleteTracks: async (keys) => {
    for (const k of keys) {
      const [pid, tid] = k.split(':');
      await get().deleteTrack(pid, tid);
    }
  },

  bulkMoveTracksToProject: (keys, targetProjectId) => {
    for (const k of keys) {
      const [pid, tid] = k.split(':');
      if (pid !== targetProjectId) get().moveTrackToProject(pid, tid, targetProjectId);
    }
  },

  // ── settings ──
  updateSettings: (patch) => {
    suppressHistory = true;
    rawSet(s => ({ lib: { ...s.lib, settings: { ...s.lib.settings, ...patch } } }));
    suppressHistory = false;
    get().save();
  },

  updateLock: (patch) => {
    suppressHistory = true;
    rawSet(s => ({
      lib: {
        ...s.lib,
        settings: {
          ...s.lib.settings,
          lock: { ...(s.lib.settings.lock || defaultSettings().lock), ...patch }
        }
      }
    }));
    suppressHistory = false;
    get().save();
  },

  // ── backup ──
  exportBackup: async () => {
    const dst = await api.saveJsonDialog('ana-backup-' + new Date().toISOString().slice(0, 10) + '.json');
    if (!dst) return false;
    await api.exportBackup(dst, get().lib);
    return true;
  },

  importBackup: async () => {
    const src = await api.pickJson();
    if (!src) return false;
    const data = await api.importBackup(src);
    if (!data || !Array.isArray(data.projects)) {
      alert('invalid backup file');
      return false;
    }
    set({ lib: normalizeLib({ ...get().lib, ...data }) });
    get().save();
    return true;
  },

  // ── undo / redo ──
  undo: () => {
    if (undoStack.length === 0) return;
    const prev = undoStack.pop();
    redoStack.push(cloneLib(get().lib));
    if (redoStack.length > HISTORY_LIMIT) redoStack.shift();
    suppressHistory = true;
    rawSet({ lib: prev, canUndo: undoStack.length > 0, canRedo: true });
    suppressHistory = false;
    get().save();
  },

  redo: () => {
    if (redoStack.length === 0) return;
    const next = redoStack.pop();
    undoStack.push(cloneLib(get().lib));
    if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
    suppressHistory = true;
    rawSet({ lib: next, canUndo: true, canRedo: redoStack.length > 0 });
    suppressHistory = false;
    get().save();
  },

  clearHistory: () => {
    undoStack = [];
    redoStack = [];
    rawSet({ canUndo: false, canRedo: false });
  }
  };
});

// helpers
function normalizeLib(data = {}) {
  const stats = Object.assign(defaultStats(), data.stats || {}, {
    projects: Object.assign({}, data.stats?.projects || {}),
    tracks: Object.assign({}, data.stats?.tracks || {})
  });
  const settings = {
    ...defaultSettings(),
    ...(data.settings || {}),
    lock: { ...defaultSettings().lock, ...(data.settings?.lock || {}) }
  };
  return {
    version: 1,
    folders: Array.isArray(data.folders) ? data.folders : [],
    projects: Array.isArray(data.projects)
      ? data.projects.map(p => ({
        ...p,
        folderId: p.folderId || null,
        tracks: Array.isArray(p.tracks) ? p.tracks.map(t => ({ coverPath: null, ...t })) : []
      }))
      : [],
    stats,
    settings
  };
}

function findTrack(state, projectId, trackId) {
  const p = state.lib.projects.find(x => x.id === projectId);
  return p?.tracks.find(t => t.id === trackId);
}

function currentVersionsCount(state, projectId, trackId) {
  return findTrack(state, projectId, trackId)?.versions?.length ?? 0;
}

async function deleteManagedFile(version) {
  if (version?.path && version.managed !== false) await api.deleteFile(version.path);
}

function cloneStats(input) {
  return Object.assign(defaultStats(), input || {}, {
    projects: Object.assign({}, input?.projects || {}),
    tracks: Object.assign({}, input?.tracks || {})
  });
}

function bumpPlay(entry, now) {
  return {
    plays: (entry?.plays || 0) + 1,
    seconds: entry?.seconds || 0,
    lastPlayed: now
  };
}

function bumpSeconds(entry, seconds, now) {
  return {
    plays: entry?.plays || 0,
    seconds: (entry?.seconds || 0) + seconds,
    lastPlayed: now
  };
}

function removeProjectStats(input, project) {
  const stats = cloneStats(input);
  delete stats.projects[project.id];
  for (const track of project.tracks || []) delete stats.tracks[track.id];
  return stats;
}

function removeTrackStats(input, trackId) {
  const stats = cloneStats(input);
  delete stats.tracks[trackId];
  return stats;
}

function moveTrackStats(input, sourceProjectId, targetProjectId, trackId) {
  const stats = cloneStats(input);
  const trackStats = stats.tracks[trackId];
  if (!trackStats) return stats;
  const seconds = trackStats.seconds || 0;
  const plays = trackStats.plays || 0;
  const sourceStats = stats.projects[sourceProjectId] || {};
  const targetStats = stats.projects[targetProjectId] || {};

  stats.projects[sourceProjectId] = {
    plays: Math.max(0, (sourceStats.plays || 0) - plays),
    seconds: Math.max(0, (sourceStats.seconds || 0) - seconds),
    lastPlayed: sourceStats.lastPlayed || 0
  };
  stats.projects[targetProjectId] = {
    plays: (targetStats.plays || 0) + plays,
    seconds: (targetStats.seconds || 0) + seconds,
    lastPlayed: Math.max(targetStats.lastPlayed || 0, trackStats.lastPlayed || 0)
  };
  stats.tracks[trackId] = { ...trackStats, projectId: targetProjectId };
  return stats;
}

function addVersionInternal(get, set, projectId, trackId, v) {
  const proj = get().lib.projects.find(p => p.id === projectId);
  if (!proj) return;
  const tracks = proj.tracks.map(t => {
    if (t.id !== trackId) return t;
    const versions = [...(t.versions || []), v];
    return { ...t, versions, activeVersionId: t.activeVersionId || v.id, updated: Date.now() };
  });
  set(s => ({
    lib: {
      ...s.lib,
      projects: s.lib.projects.map(p => p.id === projectId ? { ...p, tracks, updated: Date.now() } : p)
    }
  }));
  get().save();
}

function replaceVersionInternal(get, set, projectId, trackId, versionId, patch) {
  set(s => ({
    lib: {
      ...s.lib,
      projects: s.lib.projects.map(p => {
        if (p.id !== projectId) return p;
        const tracks = p.tracks.map(t => {
          if (t.id !== trackId) return t;
          const versions = t.versions.map(v => v.id === versionId ? { ...v, ...patch } : v);
          return { ...t, versions, updated: Date.now() };
        });
        return { ...p, tracks, updated: Date.now() };
      })
    }
  }));
  get().save();
}

function updateVersionInternal(get, set, projectId, trackId, versionId, patch) {
  set(s => ({
    lib: {
      ...s.lib,
      projects: s.lib.projects.map(p => {
        if (p.id !== projectId) return p;
        const tracks = p.tracks.map(t => {
          if (t.id !== trackId) return t;
          const versions = t.versions.map(v => v.id === versionId ? { ...v, ...patch } : v);
          return { ...t, versions };
        });
        return { ...p, tracks };
      })
    }
  }));
  get().save();
}

// selectors
export const activeVersion = (track) =>
  track?.versions?.find(v => v.id === track.activeVersionId) || track?.versions?.[0] || null;

export const projectStats = (project) => {
  const tracks = project?.tracks || [];
  const versions = tracks.reduce((s, t) => s + (t.versions?.length || 0), 0);
  const totalDur = tracks.reduce((s, t) => s + (activeVersion(t)?.duration || 0), 0);
  return { trackCount: tracks.length, versionCount: versions, totalDuration: totalDur };
};
