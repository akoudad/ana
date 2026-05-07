import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Edit3, Folder, FolderOpen, FolderPlus, GripVertical, LayoutGrid, List, Plus, Trash2
} from 'lucide-react';
import Topbar from '../components/Topbar.jsx';
import Modal from '../components/Modal.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import Cover from '../components/Cover.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import EmptyState from '../components/EmptyState.jsx';
import BulkBar from '../components/BulkBar.jsx';
import { useStore } from '../lib/store.js';
import { bySearch, fmtRel, sortBy } from '../lib/utils.js';
import { PROJECT_TYPES, STATUSES, labelOf } from '../lib/constants.js';

export default function Library({ onAdd, onProfile, onContext, mode = 'library' }) {
  const navigate = useNavigate();
  const isLibraryMode = mode === 'library';

  const lib = useStore(s => s.lib);
  const search = useStore(s => s.search);
  const filters = useStore(s => s.filters);
  const setFilters = useStore(s => s.setFilters);
  const createFolder = useStore(s => s.createFolder);
  const updateFolder = useStore(s => s.updateFolder);
  const deleteFolder = useStore(s => s.deleteFolder);
  const moveProjectToFolder = useStore(s => s.moveProjectToFolder);
  const moveProjectToTop = useStore(s => s.moveProjectToTop);
  const reorderProjects = useStore(s => s.reorderProjects);
  const reorderAndMoveProject = useStore(s => s.reorderAndMoveProject);
  const selectedProjectIds = useStore(s => s.selectedProjectIds);
  const toggleProjectSelected = useStore(s => s.toggleProjectSelected);
  const clearSelection = useStore(s => s.clearSelection);

  const [dragProjectId, setDragProjectId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [dropFolderId, setDropFolderId] = useState(null);
  const [libraryFolderId, setLibraryFolderId] = useState('all');
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderModalMode, setFolderModalMode] = useState('create');
  const [folderName, setFolderName] = useState('');

  const folders = lib.folders || [];
  const folderIds = useMemo(() => new Set(folders.map(folder => folder.id)), [folders]);
  const viewMode = filters.view || 'grid';
  const sortMode = filters.sort || 'updated';
  const projectsFolderFilter = filters.folder || 'all';
  const activeFolderId = isLibraryMode ? libraryFolderId : projectsFolderFilter;
  const activeFolder = folders.find(folder => folder.id === activeFolderId) || null;
  const searchText = search.trim().toLowerCase();

  const sortedProjects = useMemo(() => {
    const searchable = lib.projects
      .filter(project => !project.archived)
      .filter(project => bySearch(project, search, ['title', 'description', 'tags', 'status', 'type']));

    if (sortMode === 'custom') return searchable;

    const sortKey = sortMode === 'title'
      ? 'title'
      : sortMode === 'release'
        ? 'releaseDate'
        : sortMode === 'created'
          ? 'created'
          : 'updated';
    const sortDir = sortMode === 'title' ? 'asc' : 'desc';
    return sortBy(searchable, sortKey, sortDir);
  }, [lib.projects, search, sortMode]);

  const looseProjects = useMemo(
    () => sortedProjects.filter(project => !project.folderId || !folderIds.has(project.folderId)),
    [folderIds, sortedProjects]
  );

  const visibleFolders = useMemo(() => {
    return folders.filter(folder => !searchText || folder.name.toLowerCase().includes(searchText));
  }, [folders, searchText]);

  const visibleProjects = useMemo(() => {
    if (isLibraryMode) {
      if (activeFolder) return sortedProjects.filter(project => project.folderId === activeFolder.id);
      return looseProjects;
    }

    return sortedProjects.filter(project => {
      if (filters.type !== 'all' && project.type !== filters.type) return false;
      if (filters.status !== 'all' && project.status !== filters.status) return false;
      if (projectsFolderFilter !== 'all' && project.folderId !== projectsFolderFilter) return false;
      return true;
    });
  }, [
    activeFolder,
    filters.status,
    filters.type,
    isLibraryMode,
    looseProjects,
    projectsFolderFilter,
    sortedProjects
  ]);

  const folderCounts = useMemo(() => {
    const counts = {};
    for (const folder of folders) counts[folder.id] = 0;
    for (const project of lib.projects.filter(item => !item.archived)) {
      if (project.folderId && counts[project.folderId] != null) counts[project.folderId] += 1;
    }
    return counts;
  }, [folders, lib.projects]);

  const closeFolderModal = () => {
    setFolderModalOpen(false);
    setFolderModalMode('create');
    setFolderName('');
  };

  const openCreateFolder = () => {
    setFolderModalMode('create');
    setFolderName('');
    setFolderModalOpen(true);
  };

  const openRenameFolder = () => {
    if (!activeFolder) return;
    setFolderModalMode('rename');
    setFolderName(activeFolder.name);
    setFolderModalOpen(true);
  };

  const submitFolderModal = () => {
    const name = folderName.trim();
    if (!name) return;

    if (folderModalMode === 'rename' && activeFolder) {
      updateFolder(activeFolder.id, { name });
    } else {
      const folder = createFolder(name);
      if (isLibraryMode) setLibraryFolderId(folder.id);
      else setFilters({ folder: folder.id });
    }

    closeFolderModal();
  };

  const deleteCurrentFolder = async () => {
    if (!activeFolder) return;
    const ok = await window.api.confirm({
      message: `delete folder "${activeFolder.name}"?`,
      detail: 'projects stay in your library and keep their order.',
      confirmLabel: 'delete folder'
    });
    if (!ok) return;

    deleteFolder(activeFolder.id);
    if (isLibraryMode) setLibraryFolderId('all');
    else setFilters({ folder: 'all' });
  };

  const clearDragState = () => {
    setDragProjectId(null);
    setDropTarget(null);
    setDropFolderId(null);
  };

  const getPlacement = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    // grid view items are wider than tall, so use x-axis; list rows use y-axis.
    if (rect.width > rect.height * 1.2) {
      return e.clientX > rect.left + rect.width / 2 ? 'after' : 'before';
    }
    return e.clientY > rect.top + rect.height / 2 ? 'after' : 'before';
  };

  const onProjectDragStart = (e, projectId) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', projectId);
    setDragProjectId(projectId);
    setDropTarget(null);
    setDropFolderId(null);
  };

  const onProjectDragOver = (e, targetProjectId) => {
    if (!dragProjectId || dragProjectId === targetProjectId) return;
    e.preventDefault();
    setDropFolderId(null);
    setDropTarget({ targetId: targetProjectId, placement: getPlacement(e) });
  };

  const onProjectDrop = (e, targetProject) => {
    const draggedId = e.dataTransfer.getData('text/plain') || dragProjectId;
    if (!draggedId || draggedId === targetProject.id) return;

    e.preventDefault();
    const placement = dropTarget?.targetId === targetProject.id
      ? dropTarget.placement
      : getPlacement(e);

    // single atomic operation — folder change + reposition + save in one set().
    reorderAndMoveProject(draggedId, targetProject.id, placement);
    setFilters({ sort: 'custom' });
    clearDragState();
  };

  const onFolderDragOver = (e, folderId) => {
    if (!dragProjectId) return;
    e.preventDefault();
    setDropTarget(null);
    setDropFolderId(folderId);
  };

  const onFolderDrop = (e, folderId) => {
    const draggedId = e.dataTransfer.getData('text/plain') || dragProjectId;
    if (!draggedId) return;
    e.preventDefault();
    moveProjectToFolder(draggedId, folderId);
    setFilters({ sort: 'custom' });
    clearDragState();
  };

  const onSortChange = (value) => {
    if (value === 'custom') setFilters({ sort: 'custom', view: 'list' });
    else setFilters({ sort: value });
  };

  const onLibraryContext = async (e) => {
    e.preventDefault();
    const choice = await window.api.contextMenu([
      { id: 'new-folder', label: 'New folder…' },
      { type: 'separator' },
      { id: 'grid', label: 'Grid view' },
      { id: 'list', label: 'List view' }
    ]);

    if (choice === 'new-folder') openCreateFolder();
    else if (choice === 'grid' || choice === 'list') setFilters({ view: choice });
  };

  const emptyRoot = isLibraryMode && !activeFolder && visibleFolders.length === 0 && looseProjects.length === 0;
  const emptyProjects = !isLibraryMode && visibleProjects.length === 0;
  const emptyFolder = isLibraryMode && !!activeFolder && visibleProjects.length === 0;

  return (
    <>
      <Topbar
        title={activeFolder && isLibraryMode ? `[Library / ${activeFolder.name}]` : isLibraryMode ? '[Library]' : '[Projects]'}
        onAdd={onAdd}
        onProfile={onProfile}
      />

      <div className="flex-1 overflow-y-auto px-8 py-6 pb-32" onContextMenu={onLibraryContext}>
        <div className="flex items-center gap-2 flex-wrap mb-4">
          {isLibraryMode && activeFolder && (
            <button onClick={() => setLibraryFolderId('all')} className="btn inline-flex items-center gap-1.5">
              <ArrowLeft size={14} /> back
            </button>
          )}

          {!isLibraryMode && (
            <>
              <Filter
                label="Type"
                value={filters.type}
                onChange={(value) => setFilters({ type: value })}
                options={[{ value: 'all', label: 'All types' }, ...PROJECT_TYPES]}
              />
              <Filter
                label="Status"
                value={filters.status}
                onChange={(value) => setFilters({ status: value })}
                options={[{ value: 'all', label: 'All statuses' }, ...STATUSES]}
              />
              <Filter
                label="Folder"
                value={projectsFolderFilter}
                onChange={(value) => setFilters({ folder: value })}
                options={[
                  { value: 'all', label: 'All folders' },
                  ...folders.map(folder => ({ value: folder.id, label: folder.name }))
                ]}
              />
            </>
          )}

          <Filter
            label="Sort"
            value={sortMode}
            onChange={onSortChange}
            options={[
              { value: 'custom', label: 'Custom order' },
              { value: 'updated', label: 'Recently updated' },
              { value: 'created', label: 'Date created' },
              { value: 'title', label: 'Title' },
              { value: 'release', label: 'Release date' }
            ]}
          />

          <button onClick={openCreateFolder} className="btn inline-flex items-center gap-1.5">
            <FolderPlus size={14} /> new folder
          </button>

          <div className="flex items-center bg-bg-2 border border-line rounded-full p-0.5">
            <button
              onClick={() => setFilters({ view: 'grid' })}
              className={`w-8 h-7 rounded-full flex items-center justify-center ${viewMode === 'grid' ? 'bg-white text-black' : 'text-ink-mute hover:text-white'}`}
              title="grid view"
            >
              <LayoutGrid size={14} />
            </button>
            <button
              onClick={() => setFilters({ view: 'list' })}
              className={`w-8 h-7 rounded-full flex items-center justify-center ${viewMode === 'list' ? 'bg-white text-black' : 'text-ink-mute hover:text-white'}`}
              title="list view"
            >
              <List size={14} />
            </button>
          </div>

          {activeFolder && (
            <>
              <button onClick={openRenameFolder} className="btn inline-flex items-center gap-1.5">
                <Edit3 size={13} /> rename
              </button>
              <button onClick={deleteCurrentFolder} className="btn-danger inline-flex items-center gap-1.5">
                <Trash2 size={13} /> delete
              </button>
            </>
          )}
        </div>

        {!isLibraryMode && folders.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap mb-6">
            <FolderChip
              active={projectsFolderFilter === 'all'}
              label="All folders"
              count={lib.projects.filter(project => !project.archived).length}
              onClick={() => setFilters({ folder: 'all' })}
            />
            {folders.map(folder => (
              <FolderChip
                key={folder.id}
                active={projectsFolderFilter === folder.id}
                label={folder.name}
                count={folderCounts[folder.id] || 0}
                onClick={() => setFilters({ folder: folder.id })}
                onDragOver={(e) => onFolderDragOver(e, folder.id)}
                onDrop={(e) => onFolderDrop(e, folder.id)}
                dropping={dropFolderId === folder.id}
              />
            ))}
          </div>
        )}

        {emptyRoot && (
          <EmptyState
            title="nothing in library"
            hint="create a folder or add a new project"
            action={<button onClick={onAdd} className="btn-primary inline-flex items-center gap-1.5"><Plus size={14} /> new project</button>}
          />
        )}

        {emptyFolder && (
          <EmptyState
            title="folder is empty"
            hint="drag a project here or use the project menu to move it into this folder"
            action={<button onClick={() => setLibraryFolderId('all')} className="btn">back to library</button>}
          />
        )}

        {emptyProjects && (
          <EmptyState
            title="nothing to show"
            hint="try clearing filters or create a new project"
            action={<button onClick={onAdd} className="btn-primary inline-flex items-center gap-1.5"><Plus size={14} /> new project</button>}
          />
        )}

        {isLibraryMode && !activeFolder && !emptyRoot && (
          <div className="space-y-9">
            {visibleFolders.length > 0 && (
              <section>
                <SectionHeader title="Folders" count={visibleFolders.length} />
                {viewMode === 'grid' ? (
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
                    {visibleFolders.map(folder => (
                      <FolderTile
                        key={folder.id}
                        folder={folder}
                        count={folderCounts[folder.id] || 0}
                        onOpen={() => setLibraryFolderId(folder.id)}
                        onDragOver={(e) => onFolderDragOver(e, folder.id)}
                        onDrop={(e) => onFolderDrop(e, folder.id)}
                        dropping={dropFolderId === folder.id}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="bg-bg-1 border border-line rounded-xl p-2">
                    {visibleFolders.map(folder => (
                      <FolderListRow
                        key={folder.id}
                        folder={folder}
                        count={folderCounts[folder.id] || 0}
                        onOpen={() => setLibraryFolderId(folder.id)}
                        onDragOver={(e) => onFolderDragOver(e, folder.id)}
                        onDrop={(e) => onFolderDrop(e, folder.id)}
                        dropping={dropFolderId === folder.id}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {looseProjects.length > 0 && (
              <section>
                <SectionHeader title="Projects" count={looseProjects.length} />
                <ProjectCollection
                  projects={looseProjects}
                  viewMode={viewMode}
                  dragProjectId={dragProjectId}
                  dropTarget={dropTarget}
                  onContext={onContext}
                  onOpen={(projectId) => navigate(`/project/${projectId}`)}
                  onMoveToTop={(projectId) => moveProjectToTop(projectId)}
                  onProjectDragStart={onProjectDragStart}
                  onProjectDragOver={onProjectDragOver}
                  onProjectDrop={onProjectDrop}
                  onDragEnd={clearDragState}
                  selectedIds={selectedProjectIds}
                  onToggleSelect={(id, range) => toggleProjectSelected(id, { range })}
                />
              </section>
            )}
          </div>
        )}

        {((isLibraryMode && activeFolder && !emptyFolder) || (!isLibraryMode && !emptyProjects)) && (
          <ProjectCollection
            projects={visibleProjects}
            viewMode={viewMode}
            dragProjectId={dragProjectId}
            dropTarget={dropTarget}
            onContext={onContext}
            onOpen={(projectId) => navigate(`/project/${projectId}`)}
            onMoveToTop={(projectId) => moveProjectToTop(projectId)}
            onProjectDragStart={onProjectDragStart}
            onProjectDragOver={onProjectDragOver}
            onProjectDrop={onProjectDrop}
            onDragEnd={clearDragState}
            selectedIds={selectedProjectIds}
            onToggleSelect={(id, range) => toggleProjectSelected(id, { range })}
          />
        )}
      </div>

      <BulkBar kind="projects" />

      <Modal
        open={folderModalOpen}
        onClose={closeFolderModal}
        title={folderModalMode === 'rename' ? 'Rename folder' : 'New folder'}
        width="w-[420px]"
        footer={
          <>
            <button onClick={closeFolderModal} className="btn">cancel</button>
            <button onClick={submitFolderModal} className="btn-primary" disabled={!folderName.trim()}>
              {folderModalMode === 'rename' ? 'save' : 'create'}
            </button>
          </>
        }
      >
        <label className="block">
          <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-1.5 font-semibold">Folder name</div>
          <input
            autoFocus
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && folderName.trim()) submitFolderModal();
            }}
            placeholder="Folder"
            className="w-full"
          />
        </label>
      </Modal>
    </>
  );
}

function ProjectCollection({
  projects,
  viewMode,
  dragProjectId,
  dropTarget,
  onContext,
  onOpen,
  onMoveToTop,
  onProjectDragStart,
  onProjectDragOver,
  onProjectDrop,
  onDragEnd,
  selectedIds = [],
  onToggleSelect
}) {
  const selectedSet = new Set(selectedIds);
  if (viewMode === 'grid') {
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
        {projects.map(project => (
          <ProjectTile
            key={project.id}
            project={project}
            onContext={onContext}
            onOpen={() => onOpen(project.id)}
            onMoveToTop={() => onMoveToTop(project.id)}
            onDragStart={(e) => onProjectDragStart(e, project.id)}
            onDragOver={(e) => onProjectDragOver(e, project.id)}
            onDrop={(e) => onProjectDrop(e, project)}
            onDragEnd={onDragEnd}
            dragging={dragProjectId === project.id}
            dropPlacement={dropTarget?.targetId === project.id ? dropTarget.placement : null}
            selected={selectedSet.has(project.id)}
            onToggleSelect={onToggleSelect}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="bg-bg-1 border border-line rounded-xl p-2">
      {projects.map(project => (
        <ProjectListRow
          key={project.id}
          project={project}
          onContext={onContext}
          onMoveToTop={() => onMoveToTop(project.id)}
          onDragStart={(e) => onProjectDragStart(e, project.id)}
          onDragOver={(e) => onProjectDragOver(e, project.id)}
          onDrop={(e) => onProjectDrop(e, project)}
          onDragEnd={onDragEnd}
          dragging={dragProjectId === project.id}
          dropPlacement={dropTarget?.targetId === project.id ? dropTarget.placement : null}
          onOpen={() => onOpen(project.id)}
          selected={selectedSet.has(project.id)}
          onToggleSelect={onToggleSelect}
        />
      ))}
    </div>
  );
}

function ProjectTile({
  project, onContext, onOpen, onMoveToTop,
  onDragStart, onDragOver, onDrop, onDragEnd, dragging, dropPlacement,
  selected, onToggleSelect
}) {
  const handleClick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) {
      e.stopPropagation();
      e.preventDefault();
      onToggleSelect?.(project.id, e.shiftKey);
    }
  };
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onDoubleClick={onOpen}
      onClickCapture={handleClick}
      className={`relative rounded-xl ${dragging ? 'opacity-55' : ''} ${selected ? 'ring-2 ring-white ring-offset-2 ring-offset-bg-0 rounded-xl' : ''}`}
    >
      {dropPlacement === 'before' && (
        <div className="absolute -left-3 top-2 bottom-16 w-[3px] rounded-full bg-white pointer-events-none" />
      )}
      {dropPlacement === 'after' && (
        <div className="absolute -right-3 top-2 bottom-16 w-[3px] rounded-full bg-white pointer-events-none" />
      )}
      <ProjectCard project={project} onContext={onContext} onMoveToTop={onMoveToTop} />
    </div>
  );
}

function ProjectListRow({
  project,
  onContext,
  onMoveToTop,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  dragging,
  dropPlacement,
  onOpen,
  selected,
  onToggleSelect
}) {
  const handleClick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) {
      e.stopPropagation();
      e.preventDefault();
      onToggleSelect?.(project.id, e.shiftKey);
    }
  };
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onContextMenu={(e) => onContext?.(e, project)}
      onDoubleClick={onOpen}
      onClickCapture={handleClick}
      className={`relative grid items-center gap-3 px-3 py-2 rounded-md hover:bg-bg-2 cursor-grab active:cursor-grabbing ${dragging ? 'opacity-55 bg-bg-3' : ''} ${selected ? 'bg-bg-3 ring-1 ring-white/40' : ''}`}
      style={{ gridTemplateColumns: '24px 44px minmax(0,1fr) 120px 130px 56px' }}
    >
      {dropPlacement === 'before' && <div className="absolute left-3 right-3 top-0 h-[2px] rounded-full bg-white" />}
      {dropPlacement === 'after' && <div className="absolute left-3 right-3 bottom-0 h-[2px] rounded-full bg-white" />}

      <GripVertical size={15} className="text-ink-mute" />
      <Cover src={project.coverPath} size="xs" />
      <div className="min-w-0">
        <div className="text-[14px] font-medium truncate">{project.title}</div>
        <div className="text-[11px] text-ink-mute font-mono truncate">{project.tracks?.length || 0} tracks · {fmtRel(project.updated)}</div>
      </div>
      <StatusBadge value={project.status} />
      <div className="text-[11px] text-ink-mute uppercase tracking-wide">{labelOf(PROJECT_TYPES, project.type)}</div>
      <button
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onMoveToTop?.();
        }}
        className="justify-self-end px-2 py-1 rounded-full bg-bg-3 border border-line text-[10px] font-semibold uppercase tracking-wide text-ink-mute hover:text-white hover:border-line-2"
        title="move project to top"
      >
        top
      </button>
    </div>
  );
}

function FolderTile({ folder, count, onOpen, onDragOver, onDrop, dropping }) {
  return (
    <button
      onClick={onOpen}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`text-left rounded-xl border p-4 min-h-[228px] bg-bg-1 hover:bg-bg-2 transition-colors ${dropping ? 'border-white bg-bg-2' : 'border-line'}`}
    >
      <div className="w-12 h-12 rounded-xl bg-bg-3 border border-line flex items-center justify-center mb-4">
        <FolderOpen size={22} />
      </div>
      <div className="text-[15px] font-semibold truncate">{folder.name}</div>
      <div className="text-[11px] text-ink-mute font-mono mt-1">{count} project{count === 1 ? '' : 's'}</div>
      <div className="text-[12px] text-ink-dim mt-6">Open folder</div>
    </button>
  );
}

function FolderListRow({ folder, count, onOpen, onDragOver, onDrop, dropping }) {
  return (
    <button
      onClick={onOpen}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`w-full text-left grid items-center gap-3 px-3 py-2 rounded-md hover:bg-bg-2 ${dropping ? 'bg-bg-2 border border-white' : ''}`}
      style={{ gridTemplateColumns: '44px minmax(0,1fr) 120px' }}
    >
      <div className="w-11 h-11 rounded-lg bg-bg-3 border border-line flex items-center justify-center">
        <Folder size={18} className="text-ink-mute" />
      </div>
      <div className="min-w-0">
        <div className="text-[14px] font-medium truncate">{folder.name}</div>
        <div className="text-[11px] text-ink-mute font-mono truncate">{count} project{count === 1 ? '' : 's'}</div>
      </div>
      <div className="text-[11px] text-ink-mute uppercase tracking-wide">Folder</div>
    </button>
  );
}

function FolderChip({ active, label, count, onClick, onDragOver, onDrop, dropping }) {
  return (
    <button
      onClick={onClick}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`pill-btn ${active ? '!bg-bg-4 !text-white' : ''} ${dropping ? '!border-white !text-white' : ''}`}
    >
      <span className="truncate max-w-[180px]">{label}</span>
      <span className="font-mono text-[10px] text-ink-mute">{count}</span>
    </button>
  );
}

function SectionHeader({ title, count }) {
  return (
    <div className="flex items-baseline justify-between mb-3">
      <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
      <span className="text-[11px] text-ink-mute font-mono">{count} item{count === 1 ? '' : 's'}</span>
    </div>
  );
}

function Filter({ label, value, onChange, options }) {
  return (
    <label className="flex items-center gap-2 text-[12px] text-ink-mute">
      <span className="uppercase tracking-wider">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="text-[12px] py-1 px-2"
      >
        {options.map(option => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}
