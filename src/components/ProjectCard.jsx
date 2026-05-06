import React from 'react';
import { Play, Pin, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Cover from './Cover.jsx';
import StatusBadge from './StatusBadge.jsx';
import { labelOf, PROJECT_TYPES } from '../lib/constants.js';
import { fmtRel } from '../lib/utils.js';
import { useStore } from '../lib/store.js';
import { playTrack } from '../lib/audio.js';

export default function ProjectCard({ project, onContext, onMoveToTop }) {
  const navigate = useNavigate();
  const handle = useStore(s => s.lib.settings.handle);

  const play = (e) => {
    e.stopPropagation();
    const t = project.tracks?.[0];
    if (t) playTrack(project.id, t.id);
  };

  const moveToTop = (e) => {
    e.stopPropagation();
    onMoveToTop?.();
  };

  return (
    <div
      className="group cursor-pointer card-hover"
      onClick={() => navigate(`/project/${project.id}`)}
      onContextMenu={(e) => onContext?.(e, project)}
    >
      <Cover src={project.coverPath}>
        {onMoveToTop && (
          <button
            onClick={moveToTop}
            className="absolute top-2.5 left-2.5 px-2 py-1 rounded-full bg-black/65 backdrop-blur-md text-[10px] font-semibold uppercase tracking-wide text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/85"
          >
            top
          </button>
        )}
        <button
          onClick={play}
          className="absolute right-2.5 bottom-2.5 w-11 h-11 rounded-xl bg-black/70 backdrop-blur-md text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all translate-y-1 group-hover:translate-y-0 hover:bg-black/90"
        >
          <Play size={18} fill="white" />
        </button>
        {project.pinned && (
          <div className="absolute top-2.5 right-2.5 text-white/90">
            <Pin size={14} fill="currentColor" />
          </div>
        )}
        {!project.coverPath && (
          <div className="absolute inset-0 flex items-center justify-center text-ink-mute text-[11px] font-mono uppercase tracking-wider">
            {labelOf(PROJECT_TYPES, project.type)}
          </div>
        )}
      </Cover>
      <div className="mt-2.5">
        <div className="text-[15px] font-semibold truncate">{project.title || 'untitled'}</div>
        <div className="flex items-center gap-1.5 text-ink-mute text-xs mt-0.5">
          <Lock size={11} />
          <span className="truncate">{handle || 'me'}</span>
          <span>·</span>
          <span className="uppercase tracking-wide">{labelOf(PROJECT_TYPES, project.type)}</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <StatusBadge value={project.status} />
          <span className="text-ink-mute text-[10px] font-mono">{fmtRel(project.updated)}</span>
        </div>
      </div>
    </div>
  );
}
