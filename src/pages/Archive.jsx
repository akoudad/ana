import React from 'react';
import Topbar from '../components/Topbar.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useStore } from '../lib/store.js';
import { bySearch } from '../lib/utils.js';

export default function Archive({ onAdd, onProfile, onContext }) {
  const lib = useStore(s => s.lib);
  const search = useStore(s => s.search);
  const projects = lib.projects.filter(p => p.archived).filter(p => bySearch(p, search, ['title', 'tags']));

  return (
    <>
      <Topbar title="[Archive]" onAdd={onAdd} onProfile={onProfile} />
      <div className="flex-1 overflow-y-auto px-8 py-6 pb-32">
        {projects.length === 0 ? (
          <EmptyState title="archive empty" hint="archived projects show up here. they keep all data but stay out of the main library." />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
            {projects.map(p => <ProjectCard key={p.id} project={p} onContext={onContext} />)}
          </div>
        )}
      </div>
    </>
  );
}
