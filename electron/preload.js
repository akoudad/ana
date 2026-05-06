const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  loadLib: () => ipcRenderer.invoke('lib:load'),
  saveLib: (data) => ipcRenderer.invoke('lib:save', data),
  userData: () => ipcRenderer.invoke('app:userData'),
  touchIdAvailable: () => ipcRenderer.invoke('auth:touchIdAvailable'),
  promptTouchId: (reason) => ipcRenderer.invoke('auth:promptTouchId', reason),

  pickAudio: () => ipcRenderer.invoke('file:pickAudio'),
  pickImage: () => ipcRenderer.invoke('file:pickImage'),
  pickJson: () => ipcRenderer.invoke('file:pickJson'),
  saveJsonDialog: (name) => ipcRenderer.invoke('file:saveJson', name),

  importPath: (p, kind) => ipcRenderer.invoke('file:importPath', p, kind),
  importBuffer: (payload) => ipcRenderer.invoke('file:importBuffer', payload),
  pathForFile: (file) => webUtils.getPathForFile(file),

  revealFile: (p) => ipcRenderer.invoke('file:reveal', p),
  deleteFile: (p) => ipcRenderer.invoke('file:delete', p),
  fileExists: (p) => ipcRenderer.invoke('file:exists', p),

  exportBackup: (dst, data) => ipcRenderer.invoke('backup:export', dst, data),
  importBackup: (src) => ipcRenderer.invoke('backup:import', src),

  contextMenu: (items) => ipcRenderer.invoke('menu:context', items),
  confirm: (opts) => ipcRenderer.invoke('confirm', opts)
});
