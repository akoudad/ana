import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Disc3, Music2, ListMusic, Sparkles, Clock3, Trophy } from 'lucide-react';
import Topbar from '../components/Topbar.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useStore } from '../lib/store.js';
import { cssUrl, fmtRel, fmtTime } from '../lib/utils.js';
import { playTrack } from '../lib/audio.js';

export default function Dashboard({ onAdd, onProfile }) {
  const lib = useStore(s => s.lib);
  const navigate = useNavigate();

  const projects = lib.projects.filter(p => !p.archived);
  const recent = projects.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 6);
  const active = projects.filter(p => ['writing', 'recording', 'mixing', 'mastering'].includes(p.status));
  const releaseWindow = Date.now() + 45 * 86_400_000;
  const closeToRelease = projects.filter(p =>
    ['mastering', 'ready'].includes(p.status) ||
    (p.releaseDate && p.releaseDate <= releaseWindow && p.releaseDate >= Date.now())
  );
  const recentTracks = [];
  projects.forEach(p => p.tracks.forEach(t => recentTracks.push({ project: p, track: t })));
  recentTracks.sort((a, b) => (b.track.updated || 0) - (a.track.updated || 0));
  const tracksTop = recentTracks.slice(0, 8);
  const unfinishedTracks = recentTracks
    .filter(({ track }) => !['ready', 'released', 'archived'].includes(track.status))
    .slice(0, 8);

  const totalTracks = projects.reduce((s, p) => s + p.tracks.length, 0);
  const totalAlbums = projects.filter(p => p.type === 'album').length;
  const totalEPs = projects.filter(p => p.type === 'ep').length;
  const totalCompleted = projects.filter(p => p.status === 'released' || p.status === 'ready').length;
  const wrapped = buildWrapped(projects, lib.stats);

  return (
    <>
      <Topbar
        title={lib.settings.libraryName ? `[${lib.settings.libraryName}]` : ''}
        onAdd={onAdd}
        onProfile={onProfile}
      />
      <div className="flex-1 overflow-y-auto px-8 py-6 pb-32">
        {projects.length === 0 ? (
          <EmptyState
            icon={<Sparkles size={42} />}
            title="welcome"
            hint="your private music studio. create your first project and start organizing your work."
            action={<button onClick={onAdd} className="btn-primary inline-flex items-center gap-1.5"><Plus size={14} /> create project</button>}
          />
        ) : (
          <>
            <div className="grid grid-cols-4 gap-3 mb-8">
              <Stat label="Tracks" value={totalTracks} icon={<Music2 size={16} />} />
              <Stat label="Albums" value={totalAlbums} icon={<Disc3 size={16} />} />
              <Stat label="EPs" value={totalEPs} icon={<ListMusic size={16} />} />
              <Stat label="Completed" value={totalCompleted} icon={<Sparkles size={16} />} />
            </div>

            <Section title="Wrapped">
              <div className="grid grid-cols-[1.1fr_1fr_1.2fr] gap-4">
                <div className="bg-bg-1 border border-line rounded-xl p-4">
                  <div className="flex items-center gap-2 text-ink-mute text-[11px] uppercase tracking-wider mb-3">
                    <Clock3 size={15} /> listening
                  </div>
                  <div className="text-3xl font-bold tracking-tight">{formatListenTime(wrapped.totalSeconds)}</div>
                  <div className="text-[11px] text-ink-mute font-mono mt-1">{wrapped.totalPlays} plays recorded locally</div>
                </div>

                <div className="bg-bg-1 border border-line rounded-xl p-4">
                  <div className="flex items-center gap-2 text-ink-mute text-[11px] uppercase tracking-wider mb-3">
                    <Trophy size={15} /> top project
                  </div>
                  {wrapped.topProject ? (
                    <button
                      onClick={() => navigate(`/project/${wrapped.topProject.project.id}`)}
                      className="flex items-center gap-3 text-left w-full hover:text-white"
                    >
                      <div
                        className="w-12 h-12 rounded-md bg-bg-3 bg-cover bg-center shrink-0"
                        style={{ backgroundImage: wrapped.topProject.project.coverPath ? cssUrl(wrapped.topProject.project.coverPath) : '' }}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{wrapped.topProject.project.title}</div>
                        <div className="text-[11px] text-ink-mute font-mono">{formatListenTime(wrapped.topProject.seconds)} · {wrapped.topProject.plays} plays</div>
                      </div>
                    </button>
                  ) : (
                    <div className="text-ink-mute text-sm">play music to build stats</div>
                  )}
                </div>

                <div className="bg-bg-1 border border-line rounded-xl p-4">
                  <div className="flex items-center gap-2 text-ink-mute text-[11px] uppercase tracking-wider mb-3">
                    <Music2 size={15} /> top songs
                  </div>
                  {wrapped.topTracks.length ? (
                    <div className="space-y-2">
                      {wrapped.topTracks.slice(0, 4).map((item, i) => (
                        <button
                          key={item.track.id}
                          onClick={() => playTrack(item.project.id, item.track.id)}
                          className="grid items-center gap-2 w-full text-left hover:bg-bg-2 rounded-md p-1"
                          style={{ gridTemplateColumns: '18px 32px 1fr auto' }}
                        >
                          <span className="text-[11px] text-ink-mute font-mono">{i + 1}</span>
                          <div
                            className="w-8 h-8 rounded bg-bg-3 bg-cover bg-center"
                            style={{ backgroundImage: item.track.coverPath || item.project.coverPath ? cssUrl(item.track.coverPath || item.project.coverPath) : '' }}
                          />
                          <span className="truncate text-[13px]">{item.track.title}</span>
                          <span className="text-[11px] text-ink-mute font-mono">{formatListenTime(item.seconds)}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-ink-mute text-sm">no listening history yet</div>
                  )}
                </div>
              </div>
            </Section>

            <Section title="Recent" link="/library" linkLabel="See all">
              {recent.length ? (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
                  {recent.map(p => <ProjectCard key={p.id} project={p} />)}
                </div>
              ) : (
                <div className="text-ink-mute text-sm">nothing yet</div>
              )}
            </Section>

            <Section title="Active projects">
              {active.length ? (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
                  {active.map(p => <ProjectCard key={p.id} project={p} />)}
                </div>
              ) : (
                <div className="text-ink-mute text-sm">no active projects</div>
              )}
            </Section>

            <Section title="Unfinished songs" link="/tracks" linkLabel="Open tracks">
              {unfinishedTracks.length ? (
                <TrackList items={unfinishedTracks} navigate={navigate} />
              ) : (
                <div className="text-ink-mute text-sm">no unfinished songs</div>
              )}
            </Section>

            <Section title="Close to release">
              {closeToRelease.length ? (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
                  {closeToRelease.map(p => <ProjectCard key={p.id} project={p} />)}
                </div>
              ) : (
                <div className="text-ink-mute text-sm">no projects ready</div>
              )}
            </Section>

            <Section title="Recent tracks" link="/tracks" linkLabel="See all">
              {tracksTop.length ? (
                <TrackList items={tracksTop} navigate={navigate} />
              ) : (
                <div className="text-ink-mute text-sm">no tracks yet</div>
              )}
            </Section>
          </>
        )}
      </div>
    </>
  );
}

function TrackList({ items, navigate }) {
  return (
    <div className="bg-bg-1 rounded-xl border border-line p-2">
      {items.map(({ project, track }, i) => (
        <div
          key={track.id}
          onClick={() => playTrack(project.id, track.id)}
          onDoubleClick={() => navigate(`/project/${project.id}`)}
          className="grid items-center gap-3 px-3 py-2 rounded-md hover:bg-bg-2 cursor-pointer"
          style={{ gridTemplateColumns: '24px 40px 1fr 120px auto auto' }}
        >
          <span className="text-ink-mute font-mono text-[11px]">{(i + 1).toString().padStart(2, '0')}</span>
          <div
            className="w-10 h-10 rounded-md bg-bg-3 bg-cover bg-center"
            style={{ backgroundImage: track.coverPath || project.coverPath ? cssUrl(track.coverPath || project.coverPath) : '' }}
          />
          <div className="min-w-0">
            <div className="text-[14px] truncate">{track.title}</div>
            <div className="text-[11px] text-ink-mute font-mono truncate">{project.title}</div>
          </div>
          <StatusBadge value={track.status} />
          <div className="text-[11px] text-ink-mute font-mono">{fmtRel(track.updated)}</div>
          <div className="text-[11px] text-ink-mute font-mono">
            {track.versions?.[0]?.duration ? fmtTime(track.versions[0].duration) : '—'}
          </div>
        </div>
      ))}
    </div>
  );
}

function buildWrapped(projects, stats = {}) {
  const projectStats = stats.projects || {};
  const trackStats = stats.tracks || {};
  const projectById = new Map(projects.map(p => [p.id, p]));
  const trackItems = [];

  for (const project of projects) {
    for (const track of project.tracks || []) {
      const entry = trackStats[track.id];
      if (!entry) continue;
      trackItems.push({
        project,
        track,
        plays: entry.plays || 0,
        seconds: entry.seconds || 0,
        lastPlayed: entry.lastPlayed || 0
      });
    }
  }

  const projectItems = Object.entries(projectStats)
    .map(([projectId, entry]) => ({
      project: projectById.get(projectId),
      plays: entry?.plays || 0,
      seconds: entry?.seconds || 0,
      lastPlayed: entry?.lastPlayed || 0
    }))
    .filter(item => item.project);

  projectItems.sort((a, b) => (b.seconds || b.plays) - (a.seconds || a.plays));
  trackItems.sort((a, b) => (b.seconds || b.plays) - (a.seconds || a.plays));

  return {
    totalPlays: stats.totalPlays || 0,
    totalSeconds: stats.totalSeconds || 0,
    topProject: projectItems[0] || null,
    topProjects: projectItems,
    topTracks: trackItems
  };
}

function formatListenTime(seconds = 0) {
  if (!seconds) return '0m';
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0) return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
  if (minutes > 0) return `${minutes}m`;
  return `${total}s`;
}

function Stat({ label, value, icon }) {
  return (
    <div className="bg-bg-1 border border-line rounded-xl p-4">
      <div className="flex items-center gap-2 text-ink-mute text-[11px] uppercase tracking-wider">
        {icon} {label}
      </div>
      <div className="text-3xl font-bold mt-2 tracking-tight">{value}</div>
    </div>
  );
}

function Section({ title, children, link, linkLabel }) {
  return (
    <section className="mb-9">
      <div className="flex items-baseline justify-between mb-3.5">
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {link && <Link to={link} className="text-[12px] text-ink-mute hover:text-ink">{linkLabel || 'See all'}</Link>}
      </div>
      {children}
    </section>
  );
}
