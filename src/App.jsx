import React, { useEffect, useState } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Plus } from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import Player from './components/Player.jsx';
import DropZone from './components/DropZone.jsx';
import Modal from './components/Modal.jsx';
import LockScreen from './components/LockScreen.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Library from './pages/Library.jsx';
import ProjectDetail from './pages/ProjectDetail.jsx';
import Tracks from './pages/Tracks.jsx';
import Notes from './pages/Notes.jsx';
import Archive from './pages/Archive.jsx';
import Settings from './pages/Settings.jsx';
import { useStore, activeVersion } from './lib/store.js';
import { getAudio, playTrack, toggle, seekRel, nextTrack, prevTrack } from './lib/audio.js';
import { PROJECT_TYPES } from './lib/constants.js';

const api = window.api;

export default function App() {
  const init = useStore(s => s.init);
  const loaded = useStore(s => s.loaded);
  const createProject = useStore(s => s.createProject);
  const updateProject = useStore(s => s.updateProject);
  const deleteProject = useStore(s => s.deleteProject);
  const togglePin = useStore(s => s.togglePin);
  const toggleArchive = useStore(s => s.toggleArchive);
  const addTrack = useStore(s => s.addTrack);
  const deleteTrack = useStore(s => s.deleteTrack);
  const setProjectCover = useStore(s => s.setProjectCover);
  const createFolder = useStore(s => s.createFolder);
  const moveProjectToFolder = useStore(s => s.moveProjectToFolder);
  const moveProjectToTop = useStore(s => s.moveProjectToTop);
  const setTrackCover = useStore(s => s.setTrackCover);
  const clearTrackCover = useStore(s => s.clearTrackCover);
  const moveTrackToProject = useStore(s => s.moveTrackToProject);
  const addVersionFromPath = useStore(s => s.addVersionFromPath);
  const addVersionFromFile = useStore(s => s.addVersionFromFile);
  const replaceVersionFromPath = useStore(s => s.replaceVersionFromPath);
  const updateSettings = useStore(s => s.updateSettings);
  const lib = useStore(s => s.lib);
  const playing = useStore(s => s.playing);

  const navigate = useNavigate();
  const location = useLocation();

  const [addOpen, setAddOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createType, setCreateType] = useState('single');
  const [createTitle, setCreateTitle] = useState('');
  const [launchLockChecked, setLaunchLockChecked] = useState(false);
  const [sessionLocked, setSessionLocked] = useState(false);
  const [folderCreateOpen, setFolderCreateOpen] = useState(false);
  const [folderCreateName, setFolderCreateName] = useState('');
  const [folderCreateProjectId, setFolderCreateProjectId] = useState(null);

  useEffect(() => {
    init();
    getAudio(); // warm up audio element
  }, [init]);

  useEffect(() => {
    if (!loaded || launchLockChecked) return;
    const launchNeedsLock = !!(lib.settings.lock?.enabled && lib.settings.lock?.pinHash);
    setSessionLocked(launchNeedsLock);
    setLaunchLockChecked(true);
  }, [launchLockChecked, lib.settings.lock, loaded]);

  // global keyboard
  useEffect(() => {
    const onKey = (e) => {
      const ae = document.activeElement;
      const tag = ae?.tagName;
      const isFormField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || ae?.isContentEditable;
      // space/enter on a focused button is a real button activation, not a global shortcut
      const isBtnActivation = tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter');
      if (isFormField || isBtnActivation) return;

      if (e.key === ' ') { e.preventDefault(); toggle(); }
      else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); useStore.getState().redo(); }
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); useStore.getState().undo(); }
      else if ((e.metaKey || e.ctrlKey) && e.key === 'ArrowRight') { e.preventDefault(); nextTrack(); }
      else if ((e.metaKey || e.ctrlKey) && e.key === 'ArrowLeft') { e.preventDefault(); prevTrack(); }
      else if (e.key === 'ArrowRight') seekRel(5);
      else if (e.key === 'ArrowLeft') seekRel(-5);
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') { e.preventDefault(); setCreateOpen(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // global drop handlers
  const handleAudioDrop = async (files) => {
    const m = location.pathname.match(/^\/project\/(\w+)/);
    const projectId = m?.[1];
    if (projectId && lib.projects.find(p => p.id === projectId)) {
      for (const f of files) {
        const t = addTrack(projectId, { title: f.name.replace(/\.[^.]+$/, '') });
        await addVersionFromFile(projectId, t.id, f);
      }
    } else {
      for (const f of files) {
        const p = createProject({
          type: 'single',
          title: f.name.replace(/\.[^.]+$/, '')
        });
        const t = addTrack(p.id, { title: f.name.replace(/\.[^.]+$/, '') });
        await addVersionFromFile(p.id, t.id, f);
      }
    }
  };

  const handleImageDrop = async (files) => {
    const m = location.pathname.match(/^\/project\/(\w+)/);
    const projectId = m?.[1];
    if (projectId) await setProjectCover(projectId, files[0]);
  };

  const handleAdd = () => setAddOpen(true);
  const handleProfile = () => setProfileOpen(true);

  // context menu handlers
  const onProjectContext = async (e, project) => {
    e.preventDefault();
    e.stopPropagation?.();
    const folders = lib.folders || [];
    const choice = await api.contextMenu([
      { id: 'open', label: 'Open' },
      { id: 'play', label: 'Play' },
      { type: 'separator' },
      { id: 'top', label: 'Move to top' },
      { id: 'loose', label: 'Keep loose', enabled: !!project.folderId },
      ...folders.map(f => ({ id: `folder:${f.id}`, label: `Move to ${f.name}` })),
      { id: 'new-folder', label: 'New folder…' },
      { type: 'separator' },
      { id: 'pin', label: project.pinned ? 'Unpin' : 'Pin' },
      { id: 'archive', label: project.archived ? 'Unarchive' : 'Archive' },
      { id: 'cover', label: 'Change cover…' },
      { type: 'separator' },
      { id: 'delete', label: 'Delete' }
    ]);
    if (choice === 'open') navigate(`/project/${project.id}`);
    else if (choice === 'play') {
      const t = project.tracks[0];
      if (t) playTrack(project.id, t.id);
    } else if (choice === 'top') {
      moveProjectToTop(project.id);
    } else if (choice === 'loose') {
      moveProjectToFolder(project.id, null);
    } else if (choice?.startsWith?.('folder:')) {
      moveProjectToFolder(project.id, choice.slice('folder:'.length));
    } else if (choice === 'new-folder') {
      setFolderCreateProjectId(project.id);
      setFolderCreateName('');
      setFolderCreateOpen(true);
    } else if (choice === 'pin') togglePin(project.id);
    else if (choice === 'archive') toggleArchive(project.id);
    else if (choice === 'cover') {
      const path = await api.pickImage();
      if (path) setProjectCover(project.id, path);
    } else if (choice === 'delete') {
      const ok = await api.confirm({
        message: `delete "${project.title}"?`,
        detail: `${project.tracks.length} track(s) and all versions will be removed permanently.`,
        confirmLabel: 'delete'
      });
      if (ok) await deleteProject(project.id);
    }
  };

  const onTrackContext = async (e, project, track) => {
    e.preventDefault();
    e.stopPropagation?.();
    const v = activeVersion(track);
    const targetProjects = lib.projects.filter(p => p.id !== project.id && !p.archived);
    const choice = await api.contextMenu([
      { id: 'play', label: 'Play' },
      { type: 'separator' },
      { id: 'add-version', label: 'Add version…' },
      { id: 'replace-version', label: 'Replace current version…', enabled: !!v },
      { id: 'cover', label: track.coverPath ? 'Change cover…' : 'Add cover…' },
      { id: 'remove-cover', label: 'Remove cover', enabled: !!track.coverPath },
      { id: 'reveal', label: 'Reveal in Finder', enabled: !!v },
      ...(targetProjects.length ? [{ type: 'separator' }, ...targetProjects.map(p => ({ id: `move:${p.id}`, label: `Move to ${p.title}` }))] : []),
      { type: 'separator' },
      { id: 'delete', label: 'Delete track' }
    ]);
    if (choice === 'play') playTrack(project.id, track.id);
    else if (choice === 'add-version') {
      const paths = await api.pickAudio();
      if (paths?.length) for (const p of paths) await addVersionFromPath(project.id, track.id, p);
    } else if (choice === 'replace-version' && v) {
      const paths = await api.pickAudio();
      if (paths?.[0]) await replaceVersionFromPath(project.id, track.id, v.id, paths[0]);
    } else if (choice === 'cover') {
      const path = await api.pickImage();
      if (path) await setTrackCover(project.id, track.id, path);
    } else if (choice === 'remove-cover') {
      await clearTrackCover(project.id, track.id);
    } else if (choice?.startsWith?.('move:')) {
      moveTrackToProject(project.id, track.id, choice.slice('move:'.length));
    } else if (choice === 'reveal' && v) api.revealFile(v.path);
    else if (choice === 'delete') {
      const ok = await api.confirm({
        message: `delete "${track.title}"?`,
        detail: 'all versions will be removed permanently.',
        confirmLabel: 'delete'
      });
      if (ok) await deleteTrack(project.id, track.id);
    }
  };

  const importStandaloneAudio = async () => {
    const paths = await api.pickAudio();
    if (!paths?.length) return;
    for (const path of paths) {
      const name = path.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') || 'untitled audio';
      const p = createProject({ type: 'single', title: name });
      const t = addTrack(p.id, { title: name });
      const v = await addVersionFromPath(p.id, t.id, path);
      if (v?.name && v.name !== name) updateProject(p.id, { title: v.name });
    }
  };

  if (!loaded) {
    return (
      <div className="h-full flex items-center justify-center text-ink-mute">loading…</div>
    );
  }

  const lock = lib.settings.lock || {};
  if (launchLockChecked && sessionLocked) {
    return <LockScreen lock={lock} onUnlock={() => setSessionLocked(false)} />;
  }

  return (
    <div className="h-full flex">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 relative">
        <Routes>
          <Route path="/" element={<Dashboard onAdd={handleAdd} onProfile={handleProfile} />} />
          <Route path="/library" element={<Library mode="library" onAdd={handleAdd} onProfile={handleProfile} onContext={onProjectContext} />} />
          <Route path="/projects" element={<Library mode="projects" onAdd={handleAdd} onProfile={handleProfile} onContext={onProjectContext} />} />
          <Route path="/project/:id" element={<ProjectDetail onAdd={handleAdd} onProfile={handleProfile} onContext={onTrackContext} />} />
          <Route path="/tracks" element={<Tracks onAdd={handleAdd} onProfile={handleProfile} onContext={onTrackContext} />} />
          <Route path="/notes" element={<Notes onAdd={handleAdd} onProfile={handleProfile} />} />
          <Route path="/archive" element={<Archive onAdd={handleAdd} onProfile={handleProfile} onContext={onProjectContext} />} />
          <Route path="/settings" element={<Settings onAdd={handleAdd} onProfile={handleProfile} />} />
        </Routes>
      </main>

      <Player />
      <DropZone onAudio={handleAudioDrop} onImage={handleImageDrop} />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add" width="w-[360px]">
        <div className="flex flex-col gap-1 -mx-2">
          {PROJECT_TYPES.map(t => (
            <button
              key={t.value}
              onClick={() => { setAddOpen(false); setCreateType(t.value); setCreateTitle(''); setCreateOpen(true); }}
              className="text-left px-3 py-2.5 rounded-md hover:bg-bg-2 text-[14px]"
            >
              <span className="text-white">New {t.label}</span>
              <span className="text-ink-mute text-[11px] block">create empty project</span>
            </button>
          ))}
          <div className="my-1 h-px bg-line" />
          <button
            onClick={() => { setAddOpen(false); importStandaloneAudio(); }}
            className="text-left px-3 py-2.5 rounded-md hover:bg-bg-2 text-[14px]"
          >
            <span className="text-white">Import audio…</span>
            <span className="text-ink-mute text-[11px] block">creates one project per file</span>
          </button>
        </div>
      </Modal>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={`New ${PROJECT_TYPES.find(t => t.value === createType)?.label}`}
        width="w-[420px]"
        footer={
          <>
            <button onClick={() => setCreateOpen(false)} className="btn">cancel</button>
            <button
              onClick={() => {
                const p = createProject({ type: createType, title: createTitle.trim() || `untitled ${createType}` });
                setCreateOpen(false);
                navigate(`/project/${p.id}`);
              }}
              className="btn-primary"
            >create</button>
          </>
        }
      >
        <label className="block">
          <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-1.5 font-semibold">Title</div>
          <input
            autoFocus
            value={createTitle}
            onChange={(e) => setCreateTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const p = createProject({ type: createType, title: createTitle.trim() || `untitled ${createType}` });
                setCreateOpen(false);
                navigate(`/project/${p.id}`);
              }
            }}
            placeholder="untitled"
            className="w-full"
          />
        </label>
      </Modal>

      <Modal open={profileOpen} onClose={() => setProfileOpen(false)} title="Profile" width="w-[420px]">
        <div className="space-y-3">
          <label className="block">
            <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-1.5 font-semibold">Library name</div>
            <input
              value={lib.settings.libraryName || ''}
              onChange={(e) => updateSettings({ libraryName: e.target.value })}
              className="w-full"
            />
          </label>
          <label className="block">
            <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-1.5 font-semibold">Handle</div>
            <input
              value={lib.settings.handle || ''}
              onChange={(e) => updateSettings({ handle: e.target.value })}
              placeholder="your name"
              className="w-full"
            />
          </label>
        </div>
        <div className="flex justify-end mt-5">
          <button onClick={() => setProfileOpen(false)} className="btn-primary">done</button>
        </div>
      </Modal>

      <Modal
        open={folderCreateOpen}
        onClose={() => setFolderCreateOpen(false)}
        title="New folder"
        width="w-[420px]"
        footer={
          <>
            <button onClick={() => setFolderCreateOpen(false)} className="btn">cancel</button>
            <button
              onClick={() => {
                const name = folderCreateName.trim();
                if (!name) return;
                const folder = createFolder(name);
                if (folderCreateProjectId) moveProjectToFolder(folderCreateProjectId, folder.id);
                setFolderCreateOpen(false);
                setFolderCreateName('');
                setFolderCreateProjectId(null);
              }}
              className="btn-primary"
            >create</button>
          </>
        }
      >
        <label className="block">
          <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-1.5 font-semibold">Folder name</div>
          <input
            autoFocus
            value={folderCreateName}
            onChange={(e) => setFolderCreateName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && folderCreateName.trim()) {
                const folder = createFolder(folderCreateName.trim());
                if (folderCreateProjectId) moveProjectToFolder(folderCreateProjectId, folder.id);
                setFolderCreateOpen(false);
                setFolderCreateName('');
                setFolderCreateProjectId(null);
              }
            }}
            placeholder="Folder"
            className="w-full"
          />
        </label>
      </Modal>
    </div>
  );
}
