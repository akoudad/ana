import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Library as LibraryIcon, FolderOpen, Music2, FileText, Archive, Pin, Settings as SettingsIcon
} from 'lucide-react';
import { useStore } from '../lib/store.js';
import Cover from './Cover.jsx';

export default function Sidebar() {
  const lib = useStore(s => s.lib);
  const navigate = useNavigate();

  const pinned = lib.projects.filter(p => p.pinned && !p.archived);

  return (
    <aside className="w-[248px] shrink-0 bg-bg-1 border-r border-line flex flex-col h-full overflow-hidden">
      <div className="h-14 shrink-0 drag-region flex items-center pl-20 pr-4">
        <div className="text-[15px] font-semibold tracking-wider">ANA</div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 pb-24 no-drag">
        <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <LayoutDashboard size={18} /> <span>Dashboard</span>
        </NavLink>
        <NavLink to="/library" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <LibraryIcon size={18} /> <span>Library</span>
        </NavLink>
        <NavLink to="/projects" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <FolderOpen size={18} /> <span>Projects</span>
        </NavLink>
        <NavLink to="/tracks" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Music2 size={18} /> <span>Tracks</span>
        </NavLink>
        <NavLink to="/notes" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <FileText size={18} /> <span>Notes</span>
        </NavLink>
        <NavLink to="/archive" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Archive size={18} /> <span>Archive</span>
        </NavLink>

        {pinned.length > 0 && (
          <>
            <div className="section-title px-3 pt-5 pb-2 flex items-center gap-1.5">
              <Pin size={11} /> Pinned
            </div>
            <div className="flex flex-col gap-0.5">
              {pinned.map(p => (
                <button
                  key={p.id}
                  onClick={() => navigate(`/project/${p.id}`)}
                  className="flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-bg-2 text-left"
                >
                  <Cover src={p.coverPath} size="xs" />
                  <span className="truncate text-[13px] text-ink-dim">{p.title}</span>
                </button>
              ))}
            </div>
          </>
        )}

        <div className="section-title px-3 pt-5 pb-2">Library</div>
        <div className="flex flex-col gap-0.5">
          {lib.projects.filter(p => !p.archived).slice(0, 60).map(p => (
            <button
              key={p.id}
              onClick={() => navigate(`/project/${p.id}`)}
              className="flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-bg-2 text-left"
            >
              <Cover src={p.coverPath} size="xs" />
              <div className="flex-1 min-w-0">
                <div className="truncate text-[13px] text-ink">{p.title}</div>
                <div className="text-[10px] text-ink-mute uppercase tracking-wide">{p.type}</div>
              </div>
            </button>
          ))}
          {lib.projects.length === 0 && (
            <div className="text-ink-mute text-xs px-3 py-2">no projects yet</div>
          )}
        </div>

        <div className="mt-6">
          <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <SettingsIcon size={18} /> <span>Settings</span>
          </NavLink>
        </div>
      </nav>
    </aside>
  );
}
