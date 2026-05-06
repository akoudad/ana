import React, { useEffect, useState } from 'react';
import { X, Play } from 'lucide-react';
import { useStore, activeVersion } from '../lib/store.js';
import { peekUpcoming, peekHistory, playTrack } from '../lib/audio.js';
import { fmtTime } from '../lib/utils.js';
import Cover from './Cover.jsx';

export default function QueuePanel({ open, onClose }) {
  const lib = useStore(s => s.lib);
  const playing = useStore(s => s.playing);
  const isPaused = useStore(s => s.isPaused);
  const currentTime = useStore(s => s.currentTime);
  const shuffleMode = useStore(s => s.shuffleMode);
  const repeatMode = useStore(s => s.repeatMode);
  const [tab, setTab] = useState('next');
  const [tick, setTick] = useState(0);

  // refresh on play/pause/track change
  useEffect(() => { setTick(t => t + 1); }, [playing.trackId, shuffleMode, repeatMode, isPaused]);

  if (!open) return null;

  const upcoming = peekUpcoming(20);
  const history = peekHistory(20);

  const currentProject = playing.projectId ? lib.projects.find(p => p.id === playing.projectId) : null;
  const currentTrack = currentProject?.tracks.find(t => t.id === playing.trackId);
  const currentVer = currentTrack ? activeVersion(currentTrack) : null;

  const resolveEntry = (entry) => {
    const project = lib.projects.find(p => p.id === entry.projectId);
    const track = project?.tracks.find(t => t.id === entry.trackId);
    if (!project || !track) return null;
    return { project, track, version: activeVersion(track) };
  };

  return (
    <div className="fixed top-14 right-3 bottom-[110px] w-[360px] z-[60] no-drag animate-fade-in">
      <div className="h-full bg-bg-1/97 backdrop-blur-xl border border-line-2 rounded-2xl shadow-pop flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
          <div className="text-[14px] font-semibold tracking-tight">Queue</div>
          <button onClick={onClose} className="icon-btn !w-7 !h-7"><X size={14} /></button>
        </div>

        <div className="flex items-center gap-1 px-3 mb-2">
          {[['next', 'Next up'], ['history', 'History']].map(([id, lbl]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-1 rounded-full text-[12px] ${tab === id ? 'bg-bg-3 text-white' : 'text-ink-mute hover:text-white'}`}
            >
              {lbl}
            </button>
          ))}
          <span className="ml-auto text-[10px] text-ink-mute font-mono uppercase tracking-wider">
            {shuffleMode !== 'off' ? `shuffle ${shuffleMode}` : 'linear'}
            {repeatMode !== 'off' ? ` · repeat ${repeatMode}` : ''}
          </span>
        </div>

        {currentTrack && tab === 'next' && (
          <div className="px-3 pb-2">
            <div className="text-[10px] uppercase tracking-wider text-ink-mute mb-1.5">Now playing</div>
            <div className="flex items-center gap-2.5 p-2 rounded-md bg-bg-3">
              <Cover src={currentTrack.coverPath || currentProject.coverPath} size="xs" />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold truncate">{currentTrack.title}</div>
                <div className="text-[11px] text-ink-mute font-mono truncate">{currentProject.title}</div>
              </div>
              <div className="text-[11px] font-mono text-ink-dim">{fmtTime(currentTime)}{currentVer?.duration ? ` / ${fmtTime(currentVer.duration)}` : ''}</div>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-3 pb-3">
          {tab === 'next' && (
            <>
              <div className="text-[10px] uppercase tracking-wider text-ink-mute mb-1.5 mt-2">Up next ({upcoming.length})</div>
              {upcoming.length === 0 && <div className="text-ink-mute text-sm py-8 text-center">queue empty</div>}
              {upcoming.map((entry, i) => {
                const r = resolveEntry(entry);
                if (!r) return null;
                return <QueueRow key={`${entry.projectId}:${entry.trackId}:${i}`} {...r} idx={i + 1} />;
              })}
            </>
          )}
          {tab === 'history' && (
            <>
              <div className="text-[10px] uppercase tracking-wider text-ink-mute mb-1.5 mt-2">Recently played ({history.length})</div>
              {history.length === 0 && <div className="text-ink-mute text-sm py-8 text-center">no history</div>}
              {history.map((entry, i) => {
                const r = resolveEntry(entry);
                if (!r) return null;
                return <QueueRow key={`${entry.projectId}:${entry.trackId}:${i}`} {...r} idx={i + 1} />;
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function QueueRow({ project, track, version, idx }) {
  return (
    <div
      onDoubleClick={() => playTrack(project.id, track.id)}
      className="group grid items-center gap-2 px-2 py-1.5 rounded-md hover:bg-bg-2 cursor-pointer"
      style={{ gridTemplateColumns: '20px 36px 1fr 40px' }}
      onClick={() => playTrack(project.id, track.id)}
    >
      <span className="text-[10px] text-ink-mute font-mono">{idx}</span>
      <Cover src={track.coverPath || project.coverPath} size="xs" />
      <div className="min-w-0">
        <div className="text-[13px] truncate">{track.title}</div>
        <div className="text-[10px] text-ink-mute font-mono truncate">{project.title}</div>
      </div>
      <span className="text-[10px] text-ink-mute font-mono text-right">{version?.duration ? fmtTime(version.duration) : '—'}</span>
    </div>
  );
}
