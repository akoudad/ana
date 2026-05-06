import React from 'react';
import Topbar from '../components/Topbar.jsx';
import { useStore } from '../lib/store.js';
import { useNavigate } from 'react-router-dom';
import { fmtTime, fmtRel, bySearch } from '../lib/utils.js';
import { NOTE_FIELDS } from '../lib/constants.js';
import { Play, X } from 'lucide-react';
import { playTrack } from '../lib/audio.js';
import EmptyState from '../components/EmptyState.jsx';

export default function Notes({ onAdd, onProfile }) {
  const lib = useStore(s => s.lib);
  const search = useStore(s => s.search);
  const removeTimestampNote = useStore(s => s.removeTimestampNote);
  const navigate = useNavigate();

  const projectsWithNotes = lib.projects.filter(p =>
    NOTE_FIELDS.some(f => (p.notes?.[f.id] || '').trim()) ||
    (p.timestampNotes || []).length > 0 ||
    p.tracks.some(t => (t.lyrics || '').trim() || (t.notes || '').trim() || (t.timestampNotes || []).length > 0)
  );

  const filtered = projectsWithNotes.filter(p => {
    if (!search) return true;
    if (bySearch(p, search, ['title', 'description', 'tags'])) return true;
    if (NOTE_FIELDS.some(f => (p.notes?.[f.id] || '').toLowerCase().includes(search.toLowerCase()))) return true;
    if ((p.timestampNotes || []).some(n => n.text.toLowerCase().includes(search.toLowerCase()))) return true;
    return p.tracks.some(t =>
      bySearch(t, search, ['title', 'lyrics', 'notes']) ||
      (t.timestampNotes || []).some(n => n.text.toLowerCase().includes(search.toLowerCase()))
    );
  });

  return (
    <>
      <Topbar title="[Notes]" onAdd={onAdd} onProfile={onProfile} />
      <div className="flex-1 overflow-y-auto px-8 py-6 pb-32">
        {filtered.length === 0 ? (
          <EmptyState title="no notes yet" hint="add lyrics, notes, or timestamp annotations to projects and tracks." />
        ) : (
          <div className="space-y-6">
            {filtered.map(p => (
              <div key={p.id} className="bg-bg-1 border border-line rounded-xl p-5">
                <div className="flex items-baseline justify-between mb-3">
                  <button className="text-[18px] font-semibold tracking-tight hover:text-white" onClick={() => navigate(`/project/${p.id}`)}>
                    {p.title}
                  </button>
                  <span className="text-[11px] text-ink-mute font-mono">{fmtRel(p.updated)}</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {NOTE_FIELDS.map(f => {
                    const v = (p.notes?.[f.id] || '').trim();
                    if (!v) return null;
                    return (
                      <div key={f.id} className="bg-bg-2 rounded-md p-3">
                        <div className="text-[10px] uppercase tracking-wider text-ink-mute mb-1.5">{f.label}</div>
                        <div className="text-[13px] whitespace-pre-wrap line-clamp-6">{v}</div>
                      </div>
                    );
                  })}
                </div>

                {(p.timestampNotes || []).length > 0 && (
                  <div className="mt-4">
                    <div className="text-[10px] uppercase tracking-wider text-ink-mute mb-2">timestamps (project)</div>
                    {p.timestampNotes.map(n => (
                      <div key={n.id} className="flex items-center gap-3 px-2 py-1.5 hover:bg-bg-2 rounded-md">
                        <span className="font-mono text-[12px] text-ink-mute w-12">{fmtTime(n.time)}</span>
                        <span className="flex-1 text-[13px]">{n.text}</span>
                        <button onClick={() => removeTimestampNote(p.id, null, n.id)} className="text-ink-mute hover:text-accent-danger"><X size={14} /></button>
                      </div>
                    ))}
                  </div>
                )}

                {p.tracks.some(t => (t.lyrics || t.notes || (t.timestampNotes || []).length)) && (
                  <div className="mt-4">
                    <div className="text-[10px] uppercase tracking-wider text-ink-mute mb-2">tracks</div>
                    <div className="space-y-3">
                      {p.tracks.map(t => {
                        const has = (t.lyrics || '').trim() || (t.notes || '').trim() || (t.timestampNotes || []).length > 0;
                        if (!has) return null;
                        return (
                          <div key={t.id} className="bg-bg-2 rounded-md p-3">
                            <div className="flex items-center gap-2 mb-2">
                              <button onClick={() => playTrack(p.id, t.id)} className="icon-btn !w-7 !h-7"><Play size={12} /></button>
                              <span className="text-[14px] font-medium">{t.title}</span>
                              <span className="text-[11px] text-ink-mute font-mono">{t.bpm ? `${t.bpm} BPM` : ''} {t.key ? `· ${t.key}` : ''}</span>
                            </div>
                            {(t.lyrics || '').trim() && (
                              <div className="mb-2">
                                <div className="text-[10px] uppercase tracking-wider text-ink-mute mb-1">lyrics</div>
                                <div className="text-[13px] whitespace-pre-wrap line-clamp-8">{t.lyrics}</div>
                              </div>
                            )}
                            {(t.notes || '').trim() && (
                              <div className="mb-2">
                                <div className="text-[10px] uppercase tracking-wider text-ink-mute mb-1">notes</div>
                                <div className="text-[13px] whitespace-pre-wrap">{t.notes}</div>
                              </div>
                            )}
                            {(t.timestampNotes || []).length > 0 && (
                              <div>
                                <div className="text-[10px] uppercase tracking-wider text-ink-mute mb-1">timestamps</div>
                                {t.timestampNotes.map(n => (
                                  <div key={n.id} className="flex items-center gap-3 px-2 py-1 hover:bg-bg-3 rounded-md">
                                    <span className="font-mono text-[12px] text-ink-mute w-12">{fmtTime(n.time)}</span>
                                    <span className="flex-1 text-[13px]">{n.text}</span>
                                    <button onClick={() => removeTimestampNote(p.id, t.id, n.id)} className="text-ink-mute hover:text-accent-danger"><X size={14} /></button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
