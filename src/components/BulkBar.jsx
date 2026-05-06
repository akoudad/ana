import React, { useState } from 'react';
import { Archive as ArchiveIcon, Trash2, FolderInput, Tag, X, ChevronDown } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { STATUSES } from '../lib/constants.js';

const api = window.api;

export default function BulkBar({ kind, projectId }) {
  const selectedProjectIds = useStore(s => s.selectedProjectIds);
  const selectedTrackIds = useStore(s => s.selectedTrackIds);
  const folders = useStore(s => s.lib.folders || []);
  const projects = useStore(s => s.lib.projects);
  const clearSelection = useStore(s => s.clearSelection);
  const bulkArchiveProjects = useStore(s => s.bulkArchiveProjects);
  const bulkSetProjectStatus = useStore(s => s.bulkSetProjectStatus);
  const bulkMoveProjectsToFolder = useStore(s => s.bulkMoveProjectsToFolder);
  const bulkDeleteProjects = useStore(s => s.bulkDeleteProjects);
  const bulkSetTrackStatus = useStore(s => s.bulkSetTrackStatus);
  const bulkDeleteTracks = useStore(s => s.bulkDeleteTracks);
  const bulkMoveTracksToProject = useStore(s => s.bulkMoveTracksToProject);

  const [folderOpen, setFolderOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);

  const ids = kind === 'projects' ? selectedProjectIds : selectedTrackIds;
  if (ids.length === 0) return null;

  const onDelete = async () => {
    const ok = await api.confirm({
      message: `delete ${ids.length} ${kind === 'projects' ? 'project' : 'track'}${ids.length > 1 ? 's' : ''}?`,
      detail: 'all versions and audio files in managed storage will be removed permanently.',
      confirmLabel: 'delete'
    });
    if (!ok) return;
    if (kind === 'projects') await bulkDeleteProjects(ids);
    else await bulkDeleteTracks(ids);
    clearSelection();
  };

  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-24 z-[80] no-drag">
      <div className="bg-bg-2/95 backdrop-blur-xl border border-line-2 rounded-full shadow-pop px-3 py-2 flex items-center gap-1.5">
        <span className="px-2 text-[12px] text-ink-dim">{ids.length} selected</span>

        <div className="w-px h-5 bg-line" />

        {/* status */}
        <div className="relative">
          <button onClick={() => { setStatusOpen(v => !v); setFolderOpen(false); setMoveOpen(false); }} className="px-3 py-1.5 rounded-full hover:bg-bg-3 text-[12px] inline-flex items-center gap-1.5">
            <Tag size={13} /> status <ChevronDown size={11} />
          </button>
          {statusOpen && (
            <div className="absolute bottom-full mb-1 left-0 bg-bg-2 border border-line-2 rounded-lg p-1 min-w-[160px] shadow-pop">
              {STATUSES.map(s => (
                <button
                  key={s.value}
                  onClick={() => {
                    if (kind === 'projects') bulkSetProjectStatus(ids, s.value);
                    else bulkSetTrackStatus(ids, s.value);
                    setStatusOpen(false);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded hover:bg-bg-3 text-[12px]"
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* folder (projects only) */}
        {kind === 'projects' && (
          <div className="relative">
            <button onClick={() => { setFolderOpen(v => !v); setStatusOpen(false); setMoveOpen(false); }} className="px-3 py-1.5 rounded-full hover:bg-bg-3 text-[12px] inline-flex items-center gap-1.5">
              <FolderInput size={13} /> folder <ChevronDown size={11} />
            </button>
            {folderOpen && (
              <div className="absolute bottom-full mb-1 left-0 bg-bg-2 border border-line-2 rounded-lg p-1 min-w-[180px] shadow-pop max-h-64 overflow-y-auto">
                <button
                  onClick={() => { bulkMoveProjectsToFolder(ids, null); setFolderOpen(false); }}
                  className="w-full text-left px-2 py-1.5 rounded hover:bg-bg-3 text-[12px]"
                >
                  No folder
                </button>
                {folders.map(f => (
                  <button
                    key={f.id}
                    onClick={() => { bulkMoveProjectsToFolder(ids, f.id); setFolderOpen(false); }}
                    className="w-full text-left px-2 py-1.5 rounded hover:bg-bg-3 text-[12px]"
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* move tracks to project */}
        {kind === 'tracks' && (
          <div className="relative">
            <button onClick={() => { setMoveOpen(v => !v); setStatusOpen(false); setFolderOpen(false); }} className="px-3 py-1.5 rounded-full hover:bg-bg-3 text-[12px] inline-flex items-center gap-1.5">
              <FolderInput size={13} /> move to <ChevronDown size={11} />
            </button>
            {moveOpen && (
              <div className="absolute bottom-full mb-1 left-0 bg-bg-2 border border-line-2 rounded-lg p-1 min-w-[200px] shadow-pop max-h-64 overflow-y-auto">
                {projects.filter(p => !p.archived && p.id !== projectId).map(p => (
                  <button
                    key={p.id}
                    onClick={() => { bulkMoveTracksToProject(ids, p.id); setMoveOpen(false); clearSelection(); }}
                    className="w-full text-left px-2 py-1.5 rounded hover:bg-bg-3 text-[12px]"
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {kind === 'projects' && (
          <button
            onClick={() => bulkArchiveProjects(ids, true)}
            className="px-3 py-1.5 rounded-full hover:bg-bg-3 text-[12px] inline-flex items-center gap-1.5"
          >
            <ArchiveIcon size={13} /> archive
          </button>
        )}

        <button
          onClick={onDelete}
          className="px-3 py-1.5 rounded-full hover:bg-bg-3 text-[12px] text-accent-danger inline-flex items-center gap-1.5"
        >
          <Trash2 size={13} /> delete
        </button>

        <div className="w-px h-5 bg-line" />
        <button onClick={clearSelection} className="px-2 py-1.5 rounded-full hover:bg-bg-3 text-ink-mute" title="clear selection">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
