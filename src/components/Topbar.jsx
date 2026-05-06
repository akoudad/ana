import React from 'react';
import { Search, Plus, Bell, User } from 'lucide-react';
import { useStore } from '../lib/store.js';

export default function Topbar({ title, onAdd, onSearch, onProfile, showSearch = true }) {
  const search = useStore(s => s.search);
  const setSearch = useStore(s => s.setSearch);

  return (
    <header className="h-14 shrink-0 px-6 flex items-center gap-4 drag-region border-b border-line">
      <div className="flex-1 text-[18px] font-semibold tracking-tight">{title}</div>

      {showSearch && (
        <div className="relative no-drag w-[280px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="search…"
            className="w-full pl-8 pr-3 py-1.5 text-[13px] rounded-lg bg-bg-2 border border-line focus:border-line-2"
          />
        </div>
      )}

      {onAdd && (
        <button onClick={onAdd} className="btn-primary inline-flex items-center gap-1.5">
          <Plus size={14} /> Add
        </button>
      )}

      <div className="flex items-center gap-1 no-drag">
        <button className="icon-btn" title="notifications">
          <Bell size={17} />
        </button>
        <button className="icon-btn" title="profile" onClick={onProfile}>
          <User size={17} />
        </button>
      </div>
    </header>
  );
}
