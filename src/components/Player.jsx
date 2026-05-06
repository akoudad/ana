import React, { useState } from 'react';
import { FileText, ListMusic, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, Volume2, X } from 'lucide-react';
import { useStore, activeVersion } from '../lib/store.js';
import { cycleRepeatMode, cycleShuffleMode, nextTrack, prevTrack, seek, setVolume, stopPlayback, toggle } from '../lib/audio.js';
import { fmtTime } from '../lib/utils.js';
import Cover from './Cover.jsx';
import Modal from './Modal.jsx';
import Waveform from './Waveform.jsx';
import QueuePanel from './QueuePanel.jsx';

const api = window.api;

export default function Player() {
  const playing = useStore(s => s.playing);
  const lib = useStore(s => s.lib);
  const isPaused = useStore(s => s.isPaused);
  const currentTime = useStore(s => s.currentTime);
  const duration = useStore(s => s.duration);
  const volume = useStore(s => s.volume);
  const shuffleMode = useStore(s => s.shuffleMode);
  const repeatMode = useStore(s => s.repeatMode);
  const updateTrack = useStore(s => s.updateTrack);
  const setTrackCover = useStore(s => s.setTrackCover);
  const setProjectCover = useStore(s => s.setProjectCover);

  const [coverOpen, setCoverOpen] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [lyricsEditing, setLyricsEditing] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);

  if (!playing.trackId) return null;

  const project = lib.projects.find(item => item.id === playing.projectId);
  const track = project?.tracks.find(item => item.id === playing.trackId);
  if (!track) return null;

  const version = activeVersion(track);
  const progress = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const volumeProgress = Math.min(100, Math.max(0, volume * 100));
  const shuffleLabel = shuffleMode === 'project' ? 'proj' : shuffleMode === 'all' ? 'all' : '';
  const lyrics = track.lyrics || '';
  const hasLyrics = lyrics.trim().length > 0;
  const metaLine = [
    track.collaborators?.length ? track.collaborators.join(', ') : null,
    project?.title || null,
    version?.label || null,
    version?.ext ? version.ext.toUpperCase() : null
  ].filter(Boolean).join(' · ');

  const openLyrics = () => {
    setLyricsEditing(!hasLyrics);
    setLyricsOpen(true);
  };

  const closeLyrics = () => {
    setLyricsOpen(false);
    setLyricsEditing(false);
  };

  const changeSongCover = async () => {
    const path = await api.pickImage();
    if (!path) return;
    await setTrackCover(project.id, track.id, path);
  };

  const changeProjectCover = async () => {
    const path = await api.pickImage();
    if (!path) return;
    await setProjectCover(project.id, path);
  };

  const onScrub = (e) => {
    if (!duration) return;
    seek(parseFloat(e.target.value));
  };

  return (
    <>
      <div className="fixed left-[260px] right-3 bottom-3 z-40 no-drag">
        <div
          className="bg-black/95 backdrop-blur-xl border border-line-2 rounded-[30px] shadow-pop px-5 py-4 grid items-center gap-6"
          style={{ gridTemplateColumns: 'minmax(260px, 340px) minmax(420px, 1fr) minmax(260px, 320px)' }}
        >
          <button
            onClick={() => setCoverOpen(true)}
            className="min-w-0 flex items-center gap-3 text-left group"
            title="open cover"
          >
            <Cover src={track.coverPath || project?.coverPath} size="sm" className="!w-14 !h-14 !rounded-md shrink-0" />
            <div className="min-w-0">
              <div className="text-[15px] font-semibold tracking-tight truncate group-hover:text-white">{track.title || version?.name}</div>
              <div className="text-[12px] text-ink-dim truncate">{metaLine || 'local audio file'}</div>
            </div>
          </button>

          <div className="min-w-0 max-w-[720px] w-full justify-self-center">
            <div className="flex items-center justify-center gap-2 mb-2.5">
              <div className="w-14 flex items-center justify-center gap-1">
                <button
                  onClick={cycleShuffleMode}
                  className={`icon-btn !w-8 !h-8 ${shuffleMode !== 'off' ? '!text-accent-ok' : ''}`}
                  title={`shuffle: ${shuffleMode === 'off' ? 'off' : shuffleMode === 'project' ? 'current project' : 'all projects'}`}
                >
                  <Shuffle size={15} />
                </button>
                <span className={`w-6 text-[9px] font-mono uppercase ${shuffleLabel ? 'text-accent-ok' : 'text-transparent'}`}>
                  {shuffleLabel || 'off'}
                </span>
              </div>

              <button className="icon-btn !w-8 !h-8" onClick={prevTrack} title="previous track">
                <SkipBack size={16} />
              </button>
              <button
                onClick={toggle}
                className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center hover:bg-neutral-200"
                title={isPaused ? 'play' : 'pause'}
              >
                {isPaused ? <Play size={18} fill="black" /> : <Pause size={18} fill="black" />}
              </button>
              <button className="icon-btn !w-8 !h-8" onClick={nextTrack} title="next track">
                <SkipForward size={16} />
              </button>

              <div className="w-10 flex justify-center relative">
                <button
                  onClick={cycleRepeatMode}
                  className={`icon-btn !w-8 !h-8 ${repeatMode !== 'off' ? '!text-accent-ok' : ''}`}
                  title={`repeat: ${repeatMode === 'off' ? 'off' : repeatMode === 'all' ? 'queue' : 'current song'}`}
                >
                  <Repeat size={15} />
                </button>
                {repeatMode === 'one' && (
                  <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 text-[9px] font-semibold text-accent-ok">1</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-3">
              <span className="text-[11px] text-ink-mute font-mono text-right">{fmtTime(currentTime)}</span>
              <Waveform
                path={version?.path}
                duration={duration}
                currentTime={currentTime}
                onSeek={seek}
                fallbackProgress={progress}
                onFallbackChange={onScrub}
              />
              <span className="text-[11px] text-ink-mute font-mono">{fmtTime(duration)}</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              onClick={() => setQueueOpen(v => !v)}
              className={`btn !px-3 !py-1.5 inline-flex items-center gap-1.5 ${queueOpen ? '!bg-bg-4 !text-white' : ''}`}
              title="queue"
            >
              <ListMusic size={14} /> queue
            </button>

            <button
              onClick={openLyrics}
              className={`btn !px-3 !py-1.5 inline-flex items-center gap-1.5 ${hasLyrics ? '!border-accent-ok/40 !text-white' : ''}`}
              title="lyrics"
            >
              <FileText size={14} /> lyrics
            </button>

            <div className="flex items-center gap-2 w-[150px]">
              <Volume2 size={15} className="text-ink-mute shrink-0" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="slider w-full"
                style={{ '--slider-progress': `${volumeProgress}%` }}
              />
            </div>

            <button onClick={stopPlayback} className="icon-btn !w-8 !h-8" title="clear player">
              <X size={16} />
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={coverOpen}
        onClose={() => setCoverOpen(false)}
        title="Cover"
        width="w-[780px]"
        footer={
          <>
            <button onClick={() => setCoverOpen(false)} className="btn">close</button>
            <button onClick={changeSongCover} className="btn">song cover…</button>
            <button onClick={changeProjectCover} className="btn-primary">project cover…</button>
          </>
        }
      >
        <div className="grid grid-cols-[360px_minmax(0,1fr)] gap-6 items-start">
          <Cover src={track.coverPath || project?.coverPath} size="sm" className="!w-[360px] !h-[360px] !rounded-2xl" />
          <div className="pt-1 min-w-0">
            <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-2">{track.coverPath ? 'song artwork' : 'project artwork'}</div>
            <div className="text-[30px] font-semibold tracking-tight mb-2">{track.title || version?.name}</div>
            <div className="text-[14px] text-ink-dim mb-4">{metaLine || 'local audio file'}</div>
            <div className="space-y-2 text-[13px] text-ink-dim">
              <div>{track.coverPath ? 'This song is using its own artwork.' : 'This song is currently using the project artwork.'}</div>
              <div>{project?.title || 'Current project'}</div>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={lyricsOpen}
        onClose={closeLyrics}
        title="Lyrics"
        width="w-[820px]"
        footer={
          <>
            <button onClick={closeLyrics} className="btn">close</button>
            {hasLyrics && !lyricsEditing ? (
              <button onClick={() => setLyricsEditing(true)} className="btn-primary">edit lyrics</button>
            ) : (
              <button onClick={() => setLyricsEditing(false)} className="btn-primary">done</button>
            )}
          </>
        }
      >
        <div className="mb-4">
          <div className="text-[24px] font-semibold tracking-tight">{track.title || version?.name}</div>
          <div className="text-[13px] text-ink-dim">{project?.title || 'untitled project'}</div>
        </div>

        {hasLyrics && !lyricsEditing ? (
          <div className="max-h-[56vh] overflow-y-auto pr-2 whitespace-pre-wrap text-[18px] leading-8 text-ink">
            {lyrics}
          </div>
        ) : (
          <textarea
            autoFocus
            rows={16}
            value={lyrics}
            onChange={(e) => updateTrack(project.id, track.id, { lyrics: e.target.value })}
            placeholder="write lyrics here…"
            className="w-full !bg-bg-2 min-h-[420px] resize-none text-[16px] leading-8"
          />
        )}
      </Modal>

      <QueuePanel open={queueOpen} onClose={() => setQueueOpen(false)} />
    </>
  );
}
