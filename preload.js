const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cueStudio', {
  // Recording file I/O
  saveRecording: (buffer, fileName) =>
    ipcRenderer.invoke('save-recording', { buffer: Array.from(new Uint8Array(buffer)), fileName }),
  getRecordings: () => ipcRenderer.invoke('get-recordings'),
  deleteRecording: (fileName) => ipcRenderer.invoke('delete-recording', fileName),
  openInExplorer: (filePath) => ipcRenderer.invoke('open-in-explorer', filePath),
  showSaveDialog: (defaultName) => ipcRenderer.invoke('show-save-dialog', { defaultName }),
  writeFile: (filePath, buffer) =>
    ipcRenderer.invoke('write-file', { filePath, buffer: Array.from(new Uint8Array(buffer)) }),
  getRecordingsDir: () => ipcRenderer.invoke('get-recordings-dir'),

  // Read file as data URL for playback
  readFileDataUrl: (filePath) => ipcRenderer.invoke('read-file-data-url', filePath),

  // Get screen/window sources for capture
  getSources: (options) => ipcRenderer.invoke('get-sources', options),

  // Platform info
  platform: process.platform,
});
