import { useStore, activeVersion } from './store.js';
import { toFileUrl } from './utils.js';

let audio = null;
let lastStatsTime = 0;
let lastStatsKey = '';
let playbackHistory = [];
let shufflePool = [];

function recordStats(force = false) {
  if (!audio || (!force && audio.paused)) return;
  const { playing } = useStore.getState();
  if (!playing.projectId || !playing.trackId) return;

  const key = `${playing.projectId}:${playing.trackId}:${playing.versionId || ''}`;
  if (key !== lastStatsKey) {
    lastStatsKey = key;
    lastStatsTime = audio.currentTime || 0;
    return;
  }

  const now = audio.currentTime || 0;
  const delta = now - lastStatsTime;
  if (delta <= 0 || delta > 15) {
    lastStatsTime = now;
    return;
  }

  if (force || delta >= 5) {
    useStore.getState().recordListenSeconds(playing.projectId, playing.trackId, delta);
    lastStatsTime = now;
  }
}

function resetStatsClock() {
  lastStatsTime = audio?.currentTime || 0;
  lastStatsKey = '';
}

function entryKey(entry) {
  return entry ? `${entry.projectId}:${entry.trackId}` : '';
}

function currentEntryFromState(state = useStore.getState()) {
  if (!state.playing.projectId || !state.playing.trackId) return null;
  return { projectId: state.playing.projectId, trackId: state.playing.trackId };
}

function shuffleEntries(entries) {
  const list = [...entries];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function resetNavigation() {
  playbackHistory = [];
  shufflePool = [];
}

function rememberHistory(entry) {
  if (!entry) return;
  const key = entryKey(entry);
  if (!key) return;
  if (entryKey(playbackHistory[playbackHistory.length - 1]) === key) return;
  playbackHistory.push(entry);
  if (playbackHistory.length > 100) playbackHistory.shift();
}

function buildProjectQueue(lib, projectId) {
  const project = lib.projects.find(item => item.id === projectId);
  if (!project) return [];
  return project.tracks
    .filter(track => (track.versions || []).length > 0)
    .map(track => ({ projectId: project.id, trackId: track.id }));
}

function buildAllQueue(lib) {
  return lib.projects
    .filter(project => !project.archived)
    .flatMap(project => project.tracks
      .filter(track => (track.versions || []).length > 0)
      .map(track => ({ projectId: project.id, trackId: track.id })));
}

function getQueue(state, currentEntry = currentEntryFromState(state)) {
  if (!currentEntry) return [];
  if (state.shuffleMode === 'all') return buildAllQueue(state.lib);
  return buildProjectQueue(state.lib, currentEntry.projectId);
}

function ensureShufflePool(state, currentEntry) {
  if (state.shuffleMode === 'off' || !currentEntry) return;
  if (shufflePool.length > 0) return;

  const pool = getQueue(state, currentEntry)
    .filter(entry => entryKey(entry) !== entryKey(currentEntry));
  shufflePool = shuffleEntries(pool);
}

function setShufflePoolForCurrent() {
  const state = useStore.getState();
  const currentEntry = currentEntryFromState(state);
  shufflePool = [];
  ensureShufflePool(state, currentEntry);
}

function startPlayback(projectId, trackId, versionId = null, { resetQueue = false } = {}) {
  const a = getAudio();
  const state = useStore.getState();
  const { lib, volume, speed, preservePitch } = state;
  const project = lib.projects.find(item => item.id === projectId);
  const track = project?.tracks.find(item => item.id === trackId);
  if (!track) return false;

  const version = versionId
    ? track.versions.find(item => item.id === versionId)
    : activeVersion(track);
  if (!version) return false;

  if (resetQueue) resetNavigation();

  a.src = toFileUrl(version.path);
  a.volume = volume;
  a.preservesPitch = preservePitch;
  a.playbackRate = speed;
  a.play().catch(err => console.error(err));

  useStore.setState({
    playing: { projectId, trackId, versionId: version.id },
    isPaused: false,
    currentTime: 0,
    duration: 0,
    loopA: null,
    loopB: null,
    loopOn: false
  });

  if (useStore.getState().shuffleMode !== 'off') {
    setShufflePoolForCurrent();
  }

  useStore.getState().recordPlay(projectId, trackId);
  lastStatsKey = `${projectId}:${trackId}:${version.id}`;
  lastStatsTime = a.currentTime || 0;
  return true;
}

function resolveSequentialEntry(state, currentEntry, direction = 'next') {
  const queue = getQueue(state, currentEntry);
  const index = queue.findIndex(entry => entryKey(entry) === entryKey(currentEntry));
  if (index < 0) return queue[0] || null;

  if (direction === 'prev') {
    if (index > 0) return queue[index - 1];
    if (state.repeatMode === 'all') return queue[queue.length - 1] || null;
    return null;
  }

  if (index < queue.length - 1) return queue[index + 1];
  if (state.repeatMode === 'all') return queue[0] || null;
  return null;
}

function resolveShuffledEntry(state, currentEntry, { fromEnded = false } = {}) {
  if (state.repeatMode === 'one' && fromEnded) return currentEntry;

  ensureShufflePool(state, currentEntry);
  if (shufflePool.length > 0) return shufflePool.shift();

  if (state.repeatMode !== 'all') return null;
  shufflePool = [];
  ensureShufflePool(state, currentEntry);
  return shufflePool.shift() || currentEntry;
}

function advanceTrack({ fromEnded = false } = {}) {
  const state = useStore.getState();
  const currentEntry = currentEntryFromState(state);
  if (!currentEntry) return false;

  const nextEntry = state.shuffleMode === 'off'
    ? (state.repeatMode === 'one' && fromEnded ? currentEntry : resolveSequentialEntry(state, currentEntry, 'next'))
    : resolveShuffledEntry(state, currentEntry, { fromEnded });

  if (!nextEntry) {
    if (fromEnded) stopPlayback();
    return false;
  }

  if (entryKey(nextEntry) !== entryKey(currentEntry)) rememberHistory(currentEntry);
  return startPlayback(nextEntry.projectId, nextEntry.trackId, null, { resetQueue: false });
}

export function getAudio() {
  if (audio) return audio;

  audio = new Audio();
  audio.preload = 'metadata';

  audio.addEventListener('play', () => {
    useStore.setState({ isPaused: false });
    lastStatsTime = audio.currentTime || 0;
  });

  audio.addEventListener('pause', () => {
    recordStats(true);
    useStore.setState({ isPaused: true });
  });

  audio.addEventListener('ended', () => {
    recordStats(true);
    advanceTrack({ fromEnded: true });
  });

  audio.addEventListener('loadedmetadata', () => {
    useStore.setState({ duration: audio.duration || 0 });
  });

  audio.addEventListener('timeupdate', () => {
    useStore.setState({ currentTime: audio.currentTime });
    recordStats(false);
  });

  return audio;
}

export function playTrack(projectId, trackId, versionId = null) {
  return startPlayback(projectId, trackId, versionId, { resetQueue: true });
}

export function pause() {
  getAudio().pause();
}

export function resume() {
  getAudio().play().catch(() => {});
}

export function toggle() {
  const a = getAudio();
  if (!a.src) return;
  if (a.paused) a.play().catch(() => {});
  else a.pause();
}

export function seek(time) {
  const a = getAudio();
  if (!a.duration) return;
  a.currentTime = Math.max(0, Math.min(a.duration, time));
  resetStatsClock();
}

export function seekRel(delta) {
  const a = getAudio();
  if (!a.duration) return;
  a.currentTime = Math.max(0, Math.min(a.duration, a.currentTime + delta));
  resetStatsClock();
}

export function setVolume(volume) {
  getAudio().volume = volume;
  useStore.getState().setVolume(volume);
}

export function setSpeed(speed) {
  getAudio().playbackRate = speed;
  useStore.getState().setSpeed(speed);
}

export function setPreservePitch(enabled) {
  getAudio().preservesPitch = enabled;
  useStore.getState().setPreservePitch(enabled);
}

export function setShuffleMode(mode) {
  useStore.getState().setShuffleMode(mode);
  resetNavigation();
  if (mode !== 'off') setShufflePoolForCurrent();
}

export function cycleShuffleMode() {
  const modes = ['off', 'project', 'all'];
  const current = useStore.getState().shuffleMode || 'off';
  const next = modes[(modes.indexOf(current) + 1) % modes.length];
  setShuffleMode(next);
  return next;
}

export function setRepeatMode(mode) {
  useStore.getState().setRepeatMode(mode);
}

export function cycleRepeatMode() {
  const modes = ['off', 'all', 'one'];
  const current = useStore.getState().repeatMode || 'off';
  const next = modes[(modes.indexOf(current) + 1) % modes.length];
  setRepeatMode(next);
  return next;
}

export function nowTime() {
  return getAudio().currentTime || 0;
}

export function nextTrack() {
  return advanceTrack({ fromEnded: false });
}

export function prevTrack() {
  const a = getAudio();
  if (a.duration && a.currentTime > 3) {
    seek(0);
    return true;
  }

  const state = useStore.getState();
  const currentEntry = currentEntryFromState(state);
  if (!currentEntry) return false;

  if (state.shuffleMode !== 'off' && playbackHistory.length > 0) {
    const previousEntry = playbackHistory.pop();
    if (previousEntry) {
      if (!shufflePool.some(entry => entryKey(entry) === entryKey(currentEntry))) {
        shufflePool.unshift(currentEntry);
      }
      return startPlayback(previousEntry.projectId, previousEntry.trackId, null, { resetQueue: false });
    }
  }

  const previousEntry = resolveSequentialEntry(state, currentEntry, 'prev');
  if (!previousEntry) {
    seek(0);
    return false;
  }

  return startPlayback(previousEntry.projectId, previousEntry.trackId, null, { resetQueue: false });
}

export function stopPlayback() {
  const a = getAudio();
  recordStats(true);
  a.pause();
  a.removeAttribute('src');
  a.load();
  resetNavigation();
  useStore.getState().stopPlayback();
}

// returns next-up entries based on current shuffle/repeat mode.
// shuffle:off → linear queue from current position.
// shuffle:project|all → upcoming shuffle pool snapshot.
export function peekUpcoming(limit = 20) {
  const state = useStore.getState();
  const currentEntry = currentEntryFromState(state);
  if (!currentEntry) return [];

  if (state.shuffleMode !== 'off') {
    ensureShufflePool(state, currentEntry);
    return shufflePool.slice(0, limit);
  }

  const queue = getQueue(state, currentEntry);
  const idx = queue.findIndex(e => entryKey(e) === entryKey(currentEntry));
  if (idx < 0) return queue.slice(0, limit);
  const after = queue.slice(idx + 1);
  if (state.repeatMode === 'all' && after.length < limit) {
    return after.concat(queue.slice(0, limit - after.length)).slice(0, limit);
  }
  return after.slice(0, limit);
}

export function peekHistory(limit = 20) {
  return playbackHistory.slice(-limit).reverse();
}
