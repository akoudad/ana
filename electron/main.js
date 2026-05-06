const { app, BrowserWindow, ipcMain, dialog, shell, Menu, nativeTheme, nativeImage, systemPreferences } = require('electron');
const path = require('path');
const fs = require('fs');

const isDev = !!process.env.ANA_DEV || !app.isPackaged;
const appName = 'ANA';
const appIconPath = path.join(__dirname, '..', 'ANA.png');
const appIcon = nativeImage.createFromPath(appIconPath);
app.setName(appName);
nativeTheme.themeSource = 'dark';

const userData = app.getPath('userData');
const audioDir = path.join(userData, 'audio');
const coverDir = path.join(userData, 'covers');
const backupDir = path.join(userData, 'backups');
const libPath = path.join(userData, 'library.json');

for (const d of [audioDir, coverDir, backupDir]) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function defaultLib() {
  return {
    version: 1,
    folders: [],
    projects: [],
    stats: { totalPlays: 0, totalSeconds: 0, projects: {}, tracks: {} },
    settings: {
      volume: 0.9,
      libraryName: 'ANA',
      handle: '',
      lock: { enabled: false, pinHash: '', touchId: false }
    }
  };
}

function loadLib() {
  try {
    const raw = fs.readFileSync(libPath, 'utf8');
    const data = JSON.parse(raw);
    return Object.assign(defaultLib(), data, {
      folders: Array.isArray(data.folders) ? data.folders : [],
      stats: Object.assign(defaultLib().stats, data.stats || {}, {
        projects: Object.assign({}, data.stats?.projects || {}),
        tracks: Object.assign({}, data.stats?.tracks || {})
      }),
      settings: Object.assign(defaultLib().settings, data.settings || {})
    });
  } catch {
    return defaultLib();
  }
}

function saveLib(data) {
  const tmp = libPath + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, libPath);
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(libPath, path.join(backupDir, `library-${stamp}.json`));
    const files = fs.readdirSync(backupDir).filter(f => f.startsWith('library-')).sort();
    while (files.length > 12) fs.unlinkSync(path.join(backupDir, files.shift()));
  } catch {}
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1000,
    minHeight: 640,
    backgroundColor: '#050505',
    icon: appIconPath,
    title: appName,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 14 },
    vibrancy: 'under-window',
    visualEffectState: 'followWindow',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // webSecurity must stay false for direct file:// audio playback in renderer.
      // sandbox is on so any compromised renderer cannot pull in fs/path/etc.
      webSecurity: false,
      sandbox: true
    }
  });

  if (isDev) {
    win.loadURL('http://localhost:5173');
    // win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function insideManagedStorage(targetPath) {
  if (!targetPath) return false;
  const resolved = path.resolve(targetPath);
  return [audioDir, coverDir, backupDir].some(dir => {
    const root = path.resolve(dir);
    return resolved === root || resolved.startsWith(root + path.sep);
  });
}

app.whenReady().then(() => {
  app.setAboutPanelOptions({
    applicationName: appName,
    applicationVersion: app.getVersion(),
    iconPath: appIconPath
  });
  if (process.platform === 'darwin' && !appIcon.isEmpty()) {
    app.dock.setIcon(appIcon);
  }
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('lib:load', () => loadLib());
ipcMain.handle('lib:save', (_, data) => { saveLib(data); return true; });
ipcMain.handle('app:userData', () => userData);
ipcMain.handle('auth:touchIdAvailable', () => {
  try {
    return process.platform === 'darwin' && systemPreferences.canPromptTouchID();
  } catch {
    return false;
  }
});
ipcMain.handle('auth:promptTouchId', async (_, reason) => {
  if (process.platform !== 'darwin') return false;
  try {
    await systemPreferences.promptTouchID(reason || 'Unlock ANA');
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('file:pickAudio', async () => {
  const r = await dialog.showOpenDialog({
    properties: ['openFile', 'multiSelections'],
    filters: [{
      name: 'Audio',
      extensions: ['mp3', 'wav', 'm4a', 'flac', 'aif', 'aiff', 'ogg', 'opus']
    }]
  });
  return r.canceled ? [] : r.filePaths;
});

ipcMain.handle('file:pickImage', async () => {
  const r = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'Image', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'heic'] }]
  });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('file:pickJson', async () => {
  const r = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('file:saveJson', async (_, suggestedName) => {
  const r = await dialog.showSaveDialog({
    defaultPath: suggestedName || 'ana-backup.json',
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  return r.canceled ? null : r.filePath;
});

ipcMain.handle('file:importPath', (_, srcPath, kind) => {
  if (!fs.existsSync(srcPath)) throw new Error('source missing');
  const ext = (path.extname(srcPath) || '').toLowerCase();
  if (kind === 'audio') {
    const stat = fs.statSync(srcPath);
    return {
      id: uid(),
      path: srcPath,
      originalPath: srcPath,
      name: path.basename(srcPath, ext),
      ext: ext.replace(/^\./, ''),
      size: stat.size,
      managed: false,
      importedAt: Date.now()
    };
  }
  const id = uid();
  const dir = kind === 'image' ? coverDir : audioDir;
  const dst = path.join(dir, id + ext);
  fs.copyFileSync(srcPath, dst);
  return {
    id,
    path: dst,
    originalPath: srcPath,
    name: path.basename(srcPath, ext),
    ext: ext.replace(/^\./, ''),
    size: fs.statSync(dst).size,
    managed: true,
    importedAt: Date.now()
  };
});

ipcMain.handle('file:importBuffer', (_, payload) => {
  const { buffer, name, kind } = payload || {};
  if (!buffer || !name) throw new Error('invalid payload');
  const ext = (path.extname(name) || '').toLowerCase();
  const id = uid();
  const dir = kind === 'image' ? coverDir : audioDir;
  const dst = path.join(dir, id + ext);
  fs.writeFileSync(dst, Buffer.from(buffer));
  return {
    id,
    path: dst,
    originalPath: null,
    name: path.basename(name, ext),
    ext: ext.replace(/^\./, ''),
    size: fs.statSync(dst).size,
    managed: true,
    importedAt: Date.now()
  };
});

ipcMain.handle('file:reveal', (_, p) => { try { shell.showItemInFolder(p); } catch {} });
ipcMain.handle('file:delete', (_, p) => {
  try {
    if (insideManagedStorage(p)) fs.unlinkSync(p);
  } catch {}
});
ipcMain.handle('file:exists', (_, p) => { try { return fs.existsSync(p); } catch { return false; } });

ipcMain.handle('backup:export', async (_, dst, data) => {
  fs.writeFileSync(dst, JSON.stringify(data, null, 2));
  return true;
});
ipcMain.handle('backup:import', async (_, srcPath) => {
  const raw = fs.readFileSync(srcPath, 'utf8');
  return JSON.parse(raw);
});

ipcMain.handle('menu:context', (_, items) => {
  return new Promise(resolve => {
    const win = BrowserWindow.getFocusedWindow();
    const tpl = items.map(i =>
      i.type === 'separator'
        ? { type: 'separator' }
        : { label: i.label, click: () => resolve(i.id), enabled: i.enabled !== false }
    );
    const m = Menu.buildFromTemplate(tpl);
    m.popup({ window: win, callback: () => setTimeout(() => resolve(null), 50) });
  });
});

ipcMain.handle('confirm', async (_, opts) => {
  const r = await dialog.showMessageBox({
    type: 'warning',
    buttons: ['Cancel', opts.confirmLabel || 'Delete'],
    defaultId: 0,
    cancelId: 0,
    message: opts.message,
    detail: opts.detail || ''
  });
  return r.response === 1;
});
