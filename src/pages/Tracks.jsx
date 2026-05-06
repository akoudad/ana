import React from 'react';
import Topbar from '../components/Topbar.jsx';
import { useStore, activeVersion } from '../lib/store.js';
import { bySearch, sortBy, fmtTime, fmtRel, cssUrl } from '../lib/utils.js';
import { STATUSES, labelOf } from '../lib/constants.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { Play } from 'lucide-react';
import { playTrack } from '../lib/audio.js';
import { useNavigate } from 'react-router-dom';

export default function Tracks({ onAdd, onProfile, onContext }) {
  const lib = useStore(s => s.lib);
  const search = useStore(s => s.search);
  const filters = useStore(s => s.filters);
  const setFilters = useStore(s => s.setFilters);
  const navigate = useNavigate();

  const all = [];
  lib.projects.filter(p => !p.archived).forEach(p => p.tracks.forEach(t => all.push({ project: p, track: t })));

  const filtered = all.filter(({ project, track }) => {
    if (filters.status !== 'all' && track.status !== filters.status) return false;
    return bySearch(track, search, ['title', 'status', 'mood', 'genre', 'lyrics', 'notes', 'collaborators'])
      || bySearch(project, search, ['title', 'status', 'type', 'tags']);
  });

  const sortKey = filters.sort === 'title' ? 'title' : 'updated';
  const sortDir = sortKey === 'title' ? 'asc' : 'desc';
  const ordered = sortBy(filtered.map(x => ({ ...x, ...x.track })), sortKey, sortDir).map(x => ({ project: x.project, track: x.track }));

  return (
    <>
      <Topbar title="[Tracks]" onAdd={onAdd} onProfile={onProfile} />
      <div className="flex-1 overflow-y-auto px-8 py-6 pb-32">
        <div className="flex items-center gap-2 flex-wrap mb-5">
          <Filter label="Status" value={filters.status} onChange={(v) => setFilters({ status: v })} options={[
            { value: 'all', label: 'All' }, ...STATUSES
          ]} />
          <Filter label="Sort" value={filters.sort} onChange={(v) => setFilters({ sort: v })} options={[
            { value: 'updated', label: 'Recently updated' }, { value: 'title', label: 'Title' }
          ]} />
          <span className="text-ink-mute text-[12px] ml-2">{ordered.length} tracks</span>
        </div>

        <div className="bg-bg-1 rounded-xl border border-line p-2">
          {ordered.length === 0 && (
            <div className="py-12 text-center text-ink-mute text-sm">no tracks</div>
          )}
          {ordered.map(({ project, track }, i) => {
            const v = activeVersion(track);
            return (
              <div
                key={track.id}
                className="grid items-center gap-3 px-3 py-2 rounded-md hover:bg-bg-2 group cursor-default"
                style={{ gridTemplateColumns: '28px 44px 1fr 140px 100px 64px 64px' }}
                onDoubleClick={() => playTrack(project.id, track.id)}
                onContextMenu={(e) => onContext?.(e, project, track)}
              >
                <button onClick={(e) => { e.stopPropagation(); playTrack(project.id, track.id); }} className="text-ink-mute hover:text-white relative w-6 h-6 flex items-center justify-center">
                  <span className="font-mono text-[11px] group-hover:opacity-0">{(i + 1).toString().padStart(2, '0')}</span>
                  <Play size={14} className="absolute opacity-0 group-hover:opacity-100" />
                </button>
                <div
                  className="w-10 h-10 rounded-md bg-bg-3 bg-cover bg-center cursor-pointer"
                  style={{ backgroundImage: track.coverPath || project.coverPath ? cssUrl(track.coverPath || project.coverPath) : '' }}
                  onClick={() => navigate(`/project/${project.id}`)}
                />
                <div className="min-w-0">
                  <div className="text-[14px] truncate">{track.title}</div>
                  <div className="text-[11px] text-ink-mute font-mono truncate">
                    <span className="hover:text-ink cursor-pointer" onClick={() => navigate(`/project/${project.id}`)}>{project.title}</span>
                    {track.versions?.length > 1 ? ` · v${track.versions.length}` : ''}
                    {track.bpm ? ` · ${track.bpm} BPM` : ''}
                    {track.key ? ` · ${track.key}` : ''}
                  </div>
                </div>
                <div><StatusBadge value={track.status} /></div>
                <div className="text-[11px] text-ink-mute font-mono truncate">{track.mood || track.genre || '—'}</div>
                <div className="text-[11px] text-ink-mute font-mono">{v?.ext || ''}</div>
                <div className="text-[11px] text-ink-mute font-mono text-right">{v?.duration ? fmtTime(v.duration) : '—'}</div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function Filter({ label, value, onChange, options }) {
  return (
    <label className="flex items-center gap-2 text-[12px] text-ink-mute">
      <span className="uppercase tracking-wider">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="text-[12px] py-1 px-2">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
