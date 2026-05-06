import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDownAZ, GripVertical, Play, Plus, Pin, Trash2, Image as ImageIcon, Edit3,
  Archive as ArchiveIcon, Lock, X
} from 'lucide-react';
import Topbar from '../components/Topbar.jsx';
import Cover from '../components/Cover.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useStore, activeVersion, projectStats } from '../lib/store.js';
import { playTrack } from '../lib/audio.js';
import { fmtTime, fmtDate } from '../lib/utils.js';
import { PROJECT_TYPES, STATUSES, NOTE_FIELDS, KEYS, labelOf } from '../lib/constants.js';
import Modal from '../components/Modal.jsx';
import BulkBar from '../components/BulkBar.jsx';

const api = window.api;

export default function ProjectDetail({ onAdd, onProfile, onContext }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const proj = useStore(s => s.lib.projects.find(p => p.id === id));
  const updateProject = useStore(s => s.updateProject);
  const deleteProject = useStore(s => s.deleteProject);
  const togglePin = useStore(s => s.togglePin);
  const moveProjectToTop = useStore(s => s.moveProjectToTop);
  const toggleArchive = useStore(s => s.toggleArchive);
  const setProjectCover = useStore(s => s.setProjectCover);
  const addTrack = useStore(s => s.addTrack);
  const updateTrack = useStore(s => s.updateTrack);
  const deleteTrack = useStore(s => s.deleteTrack);
  const addVersionFromPath = useStore(s => s.addVersionFromPath);
  const setActiveVersion = useStore(s => s.setActiveVersion);
  const renameVersion = useStore(s => s.renameVersion);
  const deleteVersion = useStore(s => s.deleteVersion);
  const removeTimestampNote = useStore(s => s.removeTimestampNote);
  const handle = useStore(s => s.lib.settings.handle);
  const selectedTrackIds = useStore(s => s.selectedTrackIds);
  const toggleTrackSelected = useStore(s => s.toggleTrackSelected);

  const [activeTab, setActiveTab] = useState('tracks');
  const [editingTrack, setEditingTrack] = useState(null);
  const [dragTrackId, setDragTrackId] = useState(null);

  if (!proj) {
    return (
      <>
        <Topbar title="[not found]" onAdd={onAdd} onProfile={onProfile} />
        <div className="flex-1 flex items-center justify-center text-ink-mute">project not found</div>
      </>
    );
  }

  const stats = projectStats(proj);
  const playFirst = () => proj.tracks[0] && playTrack(proj.id, proj.tracks[0].id);

  const importAudioToProject = async () => {
    const paths = await api.pickAudio();
    if (!paths?.length) return;
    for (const p of paths) {
      const t = addTrack(proj.id);
      const v = await addVersionFromPath(proj.id, t.id, p);
      if (v?.name) updateTrack(proj.id, t.id, { title: v.name });
    }
  };

  const changeCover = async () => {
    const path = await api.pickImage();
    if (!path) return;
    setProjectCover(proj.id, path);
  };

  const onDelete = async () => {
    const ok = await api.confirm({
      message: `delete "${proj.title}"?`,
      detail: `${proj.tracks.length} track(s) and all versions will be removed permanently.`,
      confirmLabel: 'delete'
    });
    if (ok) {
      await deleteProject(proj.id);
      navigate('/library');
    }
  };

  const sortTracksByTitle = () => {
    const tracks = [...proj.tracks].sort((a, b) =>
      (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' })
    );
    updateProject(proj.id, { tracks });
  };

  const moveTrack = (dragId, targetId, placement = 'before') => {
    if (!dragId || !targetId || dragId === targetId) return;
    const withoutDragged = proj.tracks.filter(t => t.id !== dragId);
    const dragged = proj.tracks.find(t => t.id === dragId);
    if (!dragged) return;

    const targetIndex = withoutDragged.findIndex(t => t.id === targetId);
    if (targetIndex < 0) return;

    const insertAt = placement === 'after' ? targetIndex + 1 : targetIndex;
    const tracks = [
      ...withoutDragged.slice(0, insertAt),
      dragged,
      ...withoutDragged.slice(insertAt)
    ];
    updateProject(proj.id, { tracks });
  };

  const onTrackDrop = (e, targetId) => {
    const draggedId = e.dataTransfer.getData('text/plain') || dragTrackId;
    const rect = e.currentTarget.getBoundingClientRect();
    const placement = e.clientY > rect.top + rect.height / 2 ? 'after' : 'before';
    e.preventDefault();
    moveTrack(draggedId, targetId, placement);
    setDragTrackId(null);
  };

  return (
    <>
      <Topbar title={`[${proj.title || 'untitled'}]`} onAdd={onAdd} onProfile={onProfile} showSearch={false} />
      <div className="flex-1 overflow-y-auto px-8 py-6 pb-32">
        <div className="flex gap-7 mb-8">
          <div className="shrink-0 w-56">
            <div onClick={changeCover} className="cursor-pointer relative group">
              <Cover src={proj.coverPath} size="lg">
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[12px] transition-opacity">
                  <ImageIcon size={16} className="mr-1.5" /> change cover
                </div>
              </Cover>
            </div>
          </div>
          <div className="flex-1 min-w-0 pt-1">
            <div className="text-[11px] uppercase tracking-[0.12em] text-ink-mute font-semibold">{labelOf(PROJECT_TYPES, proj.type)}</div>
            <input
              value={proj.title}
              onChange={(e) => updateProject(proj.id, { title: e.target.value })}
              className="text-[40px] font-bold tracking-tight w-full mt-1 mb-2 input-bare px-1 -mx-1"
              placeholder="untitled project"
            />
            <div className="flex items-center gap-2 text-ink-mute text-[13px] mb-3">
              <Lock size={11} />
              <span>{handle || 'me'}</span>
              <span>·</span>
              <span>{stats.trackCount} tracks · {fmtTime(stats.totalDuration)}</span>
              {proj.releaseDate && <><span>·</span><span>{fmtDate(proj.releaseDate)}</span></>}
            </div>

            <div className="flex items-center gap-3 mb-4">
              <StatusBadge value={proj.status} />
              {proj.tags?.map(t => (
                <span key={t} className="pill-btn">{t}</span>
              ))}
            </div>

            <textarea
              value={proj.description || ''}
              onChange={(e) => updateProject(proj.id, { description: e.target.value })}
              placeholder="description…"
              rows={2}
              className="w-full text-[13px] resize-none mb-4"
            />

            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={playFirst} className="btn-primary inline-flex items-center gap-1.5">
                <Play size={14} fill="black" /> play
              </button>
              <button onClick={importAudioToProject} className="btn inline-flex items-center gap-1.5">
                <Plus size={14} /> add tracks
              </button>
              <button onClick={() => togglePin(proj.id)} className={`btn inline-flex items-center gap-1.5 ${proj.pinned ? '!bg-bg-4' : ''}`}>
                <Pin size={14} fill={proj.pinned ? 'currentColor' : 'none'} /> {proj.pinned ? 'pinned' : 'pin'}
              </button>
              <button onClick={() => moveProjectToTop(proj.id)} className="btn inline-flex items-center gap-1.5">
                top
              </button>
              <button onClick={() => toggleArchive(proj.id)} className="btn inline-flex items-center gap-1.5">
                <ArchiveIcon size={14} /> {proj.archived ? 'unarchive' : 'archive'}
              </button>
              <select
                value={proj.type}
                onChange={(e) => updateProject(proj.id, { type: e.target.value })}
                className="btn !py-1.5 text-[13px]"
              >
                {PROJECT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              <select
                value={proj.status}
                onChange={(e) => updateProject(proj.id, { status: e.target.value })}
                className="btn !py-1.5 text-[13px]"
              >
                {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <input
                type="date"
                value={proj.releaseDate ? new Date(proj.releaseDate).toISOString().slice(0, 10) : ''}
                onChange={(e) => updateProject(proj.id, { releaseDate: e.target.value ? new Date(e.target.value).getTime() : null })}
                className="btn !py-1.5 text-[13px]"
                title="release date"
              />
              <input
                type="text"
                value={(proj.tags || []).join(', ')}
                onChange={(e) => updateProject(proj.id, { tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })}
                placeholder="tags (comma)"
                className="btn !py-1.5 text-[13px] w-44"
              />
              <button onClick={onDelete} className="btn-danger inline-flex items-center gap-1.5">
                <Trash2 size={14} /> delete
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 border-b border-line mb-5">
          {['tracks', 'notes', 'timestamps'].map(t => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`px-4 py-2 text-[13px] capitalize border-b-2 -mb-px ${activeTab === t ? 'border-white text-white' : 'border-transparent text-ink-mute hover:text-ink'}`}
            >
              {t}
            </button>
          ))}
        </div>

        {activeTab === 'tracks' && (
          <>
            {proj.tracks.length > 1 && (
              <div className="flex items-center justify-between mb-3">
                <div className="text-[11px] uppercase tracking-wider text-ink-mute font-semibold">
                  manual order
                </div>
                <button onClick={sortTracksByTitle} className="btn inline-flex items-center gap-1.5">
                  <ArrowDownAZ size={14} /> sort A-Z
                </button>
              </div>
            )}
            <div className="bg-bg-1 rounded-xl border border-line p-2">
              {proj.tracks.length === 0 ? (
                <div className="py-12 text-center text-ink-mute text-sm">
                  no tracks yet · drop audio anywhere or click + add tracks
                </div>
              ) : (
                <div className="grid grid-cols-[28px_28px_44px_1fr_120px_80px_64px_64px] gap-3 px-3 py-1.5 text-[10px] uppercase tracking-wider text-ink-mute">
                  <span></span>
                  <span>#</span>
                  <span></span>
                  <span>title</span>
                  <span>status</span>
                  <span>bpm/key</span>
                  <span>format</span>
                  <span className="text-right">length</span>
                </div>
              )}
              {proj.tracks.map((t, i) => {
                const v = activeVersion(t);
                const trackKey = `${proj.id}:${t.id}`;
                const isSelected = selectedTrackIds.includes(trackKey);
                return (
                  <div
                    key={t.id}
                    className={`grid items-center gap-3 px-3 py-2 rounded-md hover:bg-bg-2 group cursor-default ${dragTrackId === t.id ? 'opacity-55 bg-bg-3' : ''} ${isSelected ? 'bg-bg-3 ring-1 ring-white/40' : ''}`}
                    style={{ gridTemplateColumns: '28px 28px 44px 1fr 120px 80px 64px 64px' }}
                    onDragOver={(e) => {
                      if (dragTrackId && dragTrackId !== t.id) e.preventDefault();
                    }}
                    onDrop={(e) => onTrackDrop(e, t.id)}
                    onDragEnd={() => setDragTrackId(null)}
                    onDoubleClick={() => playTrack(proj.id, t.id)}
                    onClickCapture={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey) {
                        e.stopPropagation();
                        e.preventDefault();
                        toggleTrackSelected(proj.id, t.id);
                      }
                    }}
                    onContextMenu={(e) => onContext?.(e, proj, t)}
                  >
                    <button
                      draggable
                      title="drag to reorder"
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', t.id);
                        setDragTrackId(t.id);
                      }}
                      className="text-ink-mute hover:text-white w-6 h-6 flex items-center justify-center cursor-grab active:cursor-grabbing"
                    >
                      <GripVertical size={15} />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); playTrack(proj.id, t.id); }} className="text-ink-mute hover:text-white relative w-6 h-6 flex items-center justify-center">
                      <span className="font-mono text-[11px] group-hover:opacity-0">{(i + 1).toString().padStart(2, '0')}</span>
                      <Play size={14} className="absolute opacity-0 group-hover:opacity-100" />
                    </button>
                    <Cover src={t.coverPath || proj.coverPath} size="xs" />
                    <div className="min-w-0">
                      <input
                        value={t.title}
                        onChange={(e) => updateTrack(proj.id, t.id, { title: e.target.value })}
                        className="input-bare !px-1 -mx-1 text-[14px] w-full"
                      />
                      <div className="text-[11px] text-ink-mute font-mono truncate">
                        {t.versions?.length > 1 ? `v${t.versions.length} · ` : ''}
                        {t.collaborators?.length ? t.collaborators.join(', ') : ''}
                      </div>
                    </div>
                    <select value={t.status} onChange={(e) => updateTrack(proj.id, t.id, { status: e.target.value })} className="text-[12px] py-1 px-2">
                      {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                    <div className="text-[11px] text-ink-mute font-mono">
                      {t.bpm || '—'}{t.key ? ` · ${t.key}` : ''}
                    </div>
                    <div className="text-[11px] text-ink-mute font-mono">{v?.ext || ''}</div>
                    <div className="flex items-center gap-2 justify-end">
                      <span className="text-[11px] text-ink-mute font-mono">{v?.duration ? fmtTime(v.duration) : '—'}</span>
                      <button onClick={() => setEditingTrack(t.id)} className="text-ink-mute hover:text-white opacity-0 group-hover:opacity-100">
                        <Edit3 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeTab === 'notes' && (
          <div className="grid grid-cols-2 gap-4">
            {NOTE_FIELDS.map(f => (
              <div key={f.id} className="bg-bg-1 border border-line rounded-xl p-4">
                <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-2 font-semibold">{f.label}</div>
                <textarea
                  rows={6}
                  value={proj.notes?.[f.id] || ''}
                  onChange={(e) => updateProject(proj.id, { notes: { ...proj.notes, [f.id]: e.target.value } })}
                  className="w-full !bg-transparent !border-0 resize-none text-[13px]"
                  placeholder={`${f.label.toLowerCase()}…`}
                />
              </div>
            ))}
          </div>
        )}

        {activeTab === 'timestamps' && (
          <div className="bg-bg-1 border border-line rounded-xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-3">project-level timestamp notes (use the + in player to add per-track)</div>
            {(proj.timestampNotes || []).length === 0 ? (
              <div className="text-ink-mute text-sm py-8 text-center">no timestamp notes yet</div>
            ) : (
              <div className="space-y-2">
                {proj.timestampNotes.map(n => (
                  <div key={n.id} className="flex items-center gap-3 px-3 py-2 bg-bg-2 rounded-md">
                    <span className="font-mono text-[12px] text-ink-mute w-12">{fmtTime(n.time)}</span>
                    <span className="flex-1 text-[13px]">{n.text}</span>
                    <button onClick={() => removeTimestampNote(proj.id, null, n.id)} className="text-ink-mute hover:text-accent-danger"><X size={14} /></button>
                  </div>
                ))}
              </div>
            )}
            {proj.tracks.flatMap(t => (t.timestampNotes || []).map(n => ({ track: t, note: n }))).length > 0 && (
              <>
                <div className="text-[11px] uppercase tracking-wider text-ink-mute mt-6 mb-3">per-track</div>
                <div className="space-y-2">
                  {proj.tracks.flatMap(t => (t.timestampNotes || []).map(n => ({ track: t, note: n })))
                    .sort((a, b) => a.note.time - b.note.time)
                    .map(({ track, note }) => (
                      <div key={note.id} className="flex items-center gap-3 px-3 py-2 bg-bg-2 rounded-md">
                        <span className="font-mono text-[12px] text-ink-mute w-12">{fmtTime(note.time)}</span>
                        <span className="text-[12px] text-ink-mute w-32 truncate">{track.title}</span>
                        <span className="flex-1 text-[13px]">{note.text}</span>
                        <button onClick={() => playTrack(proj.id, track.id)} className="text-ink-mute hover:text-white"><Play size={14} /></button>
                        <button onClick={() => removeTimestampNote(proj.id, track.id, note.id)} className="text-ink-mute hover:text-accent-danger"><X size={14} /></button>
                      </div>
                    ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <BulkBar kind="tracks" projectId={proj.id} />

      <TrackEditor
        open={!!editingTrack}
        onClose={() => setEditingTrack(null)}
        project={proj}
        track={proj.tracks.find(t => t.id === editingTrack)}
      />
    </>
  );
}

function TrackEditor({ open, onClose, project, track }) {
  const projects = useStore(s => s.lib.projects);
  const updateTrack = useStore(s => s.updateTrack);
  const setTrackCover = useStore(s => s.setTrackCover);
  const clearTrackCover = useStore(s => s.clearTrackCover);
  const moveTrackToProject = useStore(s => s.moveTrackToProject);
  const setActiveVersion = useStore(s => s.setActiveVersion);
  const renameVersion = useStore(s => s.renameVersion);
  const deleteVersion = useStore(s => s.deleteVersion);
  const addVersionFromPath = useStore(s => s.addVersionFromPath);
  const replaceVersionFromPath = useStore(s => s.replaceVersionFromPath);
  const [targetProjectId, setTargetProjectId] = useState('');

  if (!open || !track) return null;
  const targetProjects = projects.filter(p => p.id !== project.id && !p.archived);
  const selectedTarget = targetProjectId || targetProjects[0]?.id || '';

  const addVer = async () => {
    const paths = await api.pickAudio();
    if (!paths?.length) return;
    for (const p of paths) await addVersionFromPath(project.id, track.id, p);
  };

  const replaceVer = async (versionId) => {
    const paths = await api.pickAudio();
    if (!paths?.[0]) return;
    await replaceVersionFromPath(project.id, track.id, versionId, paths[0]);
  };

  const changeCover = async () => {
    const path = await api.pickImage();
    if (!path) return;
    await setTrackCover(project.id, track.id, path);
  };

  const moveTrack = () => {
    if (!selectedTarget) return;
    moveTrackToProject(project.id, track.id, selectedTarget);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`edit · ${track.title}`} width="w-[640px]">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 flex items-center gap-3 bg-bg-2 border border-line rounded-xl p-3">
          <button onClick={changeCover} className="relative group shrink-0">
            <Cover src={track.coverPath || project.coverPath} size="sm">
              <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                <ImageIcon size={16} />
              </div>
            </Cover>
          </button>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-1 font-semibold">song cover</div>
            <div className="text-[13px] truncate">{track.coverPath ? 'custom artwork' : 'using project artwork'}</div>
          </div>
          <button onClick={changeCover} className="btn inline-flex items-center gap-1.5">
            <ImageIcon size={13} /> {track.coverPath ? 'change cover' : 'add cover'}
          </button>
          {track.coverPath && (
            <button onClick={() => clearTrackCover(project.id, track.id)} className="btn-danger">remove</button>
          )}
        </div>

        <Field label="title">
          <input value={track.title} onChange={(e) => updateTrack(project.id, track.id, { title: e.target.value })} />
        </Field>
        <Field label="status">
          <select value={track.status} onChange={(e) => updateTrack(project.id, track.id, { status: e.target.value })}>
            {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </Field>
        <Field label="bpm">
          <input type="number" value={track.bpm ?? ''} onChange={(e) => updateTrack(project.id, track.id, { bpm: e.target.value ? Number(e.target.value) : null })} />
        </Field>
        <Field label="key">
          <select value={track.key ?? ''} onChange={(e) => updateTrack(project.id, track.id, { key: e.target.value || null })}>
            <option value="">—</option>
            {KEYS.map(k => <option key={k} value={k}>{k}</option>)}
          </select>
        </Field>
        <Field label="mood">
          <input value={track.mood || ''} onChange={(e) => updateTrack(project.id, track.id, { mood: e.target.value })} />
        </Field>
        <Field label="genre">
          <input value={track.genre || ''} onChange={(e) => updateTrack(project.id, track.id, { genre: e.target.value })} />
        </Field>
        <Field label="collaborators (comma)">
          <input
            value={(track.collaborators || []).join(', ')}
            onChange={(e) => updateTrack(project.id, track.id, { collaborators: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })}
          />
        </Field>
        <Field label="">
          <span></span>
        </Field>
        <div className="col-span-2">
          <Field label="lyrics">
            <textarea rows={5} value={track.lyrics || ''} onChange={(e) => updateTrack(project.id, track.id, { lyrics: e.target.value })} />
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="notes">
            <textarea rows={3} value={track.notes || ''} onChange={(e) => updateTrack(project.id, track.id, { notes: e.target.value })} />
          </Field>
        </div>
        {targetProjects.length > 0 && (
          <div className="col-span-2 bg-bg-2 border border-line rounded-xl p-3">
            <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-2 font-semibold">move song to project</div>
            <div className="flex gap-2">
              <select
                value={selectedTarget}
                onChange={(e) => setTargetProjectId(e.target.value)}
                className="flex-1"
              >
                {targetProjects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
              <button onClick={moveTrack} className="btn">move song</button>
            </div>
          </div>
        )}
        <div className="col-span-2">
          <div className="flex items-center justify-between mb-2">
            <div className="text-[11px] uppercase tracking-wider text-ink-mute font-semibold">versions</div>
            <button onClick={addVer} className="btn inline-flex items-center gap-1.5"><Plus size={13} /> add version</button>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {(track.versions || []).map(v => (
              <div
                key={v.id}
                className={`flex items-center gap-2 p-2 rounded-md bg-bg-2 border ${v.id === track.activeVersionId ? 'border-white/40' : 'border-line'}`}
              >
                <input
                  value={v.label || ''}
                  onChange={(e) => renameVersion(project.id, track.id, v.id, e.target.value)}
                  className="!py-1 !px-2 text-[12px] w-20"
                />
                <span className="flex-1 truncate text-[13px]">{v.name}</span>
                <span className="text-[11px] text-ink-mute font-mono">{v.duration ? fmtTime(v.duration) : '—'}</span>
                <span className="text-[11px] text-ink-mute font-mono">{v.ext}</span>
                <button onClick={() => setActiveVersion(project.id, track.id, v.id)} className="btn-ghost text-[11px]">
                  {v.id === track.activeVersionId ? 'current' : 'use'}
                </button>
                <button onClick={() => replaceVer(v.id)} className="btn-ghost text-[11px]">replace</button>
                <button onClick={() => api.revealFile(v.path)} className="btn-ghost text-[11px]">reveal</button>
                <button onClick={() => deleteVersion(project.id, track.id, v.id)} className="text-ink-mute hover:text-accent-danger"><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-5 flex justify-end">
        <button onClick={onClose} className="btn-primary">done</button>
      </div>
    </Modal>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-1.5 font-semibold">{label}</div>
      {children}
    </div>
  );
}
