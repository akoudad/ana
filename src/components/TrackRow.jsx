import React from 'react';
import { Play, Pause, MoreHorizontal } from 'lucide-react';
import Cover from './Cover.jsx';
import StatusBadge from './StatusBadge.jsx';
import { fmtTime } from '../lib/utils.js';
import { activeVersion, useStore } from '../lib/store.js';
import { playTrack, toggle } from '../lib/audio.js';

export default function TrackRow({ project, track, idx, showProject = false, onContext }) {
  const playing = useStore(s => s.playing);
  const isPaused = useStore(s => s.isPaused);
  const isCurrent = playing.trackId === track.id;
  const isPlayingNow = isCurrent && !isPaused;
  const v = activeVersion(track);

  const handlePlay = (e) => {
    e.stopPropagation();
    if (isCurrent) toggle();
    else playTrack(project.id, track.id);
  };

  return (
    <div
      onContextMenu={(e) => onContext?.(e, project, track)}
      className={`group grid items-center gap-3 px-3 py-2 rounded-md hover:bg-bg-2 ${isCurrent ? 'bg-bg-3' : ''}`}
      style={{ gridTemplateColumns: '28px 44px 1fr 90px 60px 64px 30px' }}
      onDoubleClick={() => playTrack(project.id, track.id)}
    >
      <button onClick={handlePlay} className="text-ink-mute hover:text-ink flex items-center justify-center">
        {isPlayingNow ? <Pause size={14} /> : <Play size={14} className="opacity-0 group-hover:opacity-100" />}
        {!isPlayingNow && <span className="font-mono text-[11px] absolute opacity-100 group-hover:opacity-0">{(idx + 1).toString().padStart(2, '0')}</span>}
      </button>
      <Cover src={track.coverPath || project.coverPath} size="xs" />
      <div className="min-w-0">
        <div className={`text-[14px] truncate ${isCurrent ? 'text-white font-medium' : ''}`}>
          {track.title || v?.name || '(untitled)'}
        </div>
        <div className="text-[11px] text-ink-mute font-mono truncate">
          {showProject && project.title}
          {showProject && track.versions?.length > 1 ? ' · ' : ''}
          {track.versions?.length > 1 ? `v${track.versions.length}` : ''}
          {track.bpm ? ` · ${track.bpm} BPM` : ''}
          {track.key ? ` · ${track.key}` : ''}
        </div>
      </div>
      <div><StatusBadge value={track.status} /></div>
      <div className="text-ink-mute text-[11px] font-mono">{v?.ext || ''}</div>
      <div className="text-ink-mute text-[11px] font-mono text-right">{v?.duration ? fmtTime(v.duration) : '—'}</div>
      <button
        className="opacity-0 group-hover:opacity-100 text-ink-mute hover:text-ink"
        onClick={(e) => onContext?.(e, project, track)}
      >
        <MoreHorizontal size={16} />
      </button>
    </div>
  );
}
