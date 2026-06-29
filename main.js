const { app, BrowserWindow, ipcMain, dialog, shell, desktopCapturer, session } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const RECORDINGS_DIR = path.join(os.homedir(), 'Videos', 'CueStudio');

let mainWindow;

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Cue Studio',
    icon: path.join(__dirname, 'icon.ico'),
    backgroundColor: '#0b1326',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
    autoHideMenuBar: true,
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  // Grant display-capture and media permissions
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media' || permission === 'display-capture') {
      callback(true);
    } else {
      callback(false);
    }
  });
  createWindow();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

// ---- IPC Handlers ----

// Save a recording blob to disk
ipcMain.handle('save-recording', async (event, { buffer, fileName }) => {
  ensureDir(RECORDINGS_DIR);
  const filePath = path.join(RECORDINGS_DIR, fileName);
  fs.writeFileSync(filePath, Buffer.from(buffer));
  return filePath;
});

// List all saved recordings
ipcMain.handle('get-recordings', async () => {
  ensureDir(RECORDINGS_DIR);
  try {
    const files = fs.readdirSync(RECORDINGS_DIR).filter(f => f.endsWith('.webm') || f.endsWith('.mp4'));
    return files.map(f => {
      const p = path.join(RECORDINGS_DIR, f);
      const stat = fs.statSync(p);
      return {
        id: f.replace(/\.(webm|mp4)$/, ''),
        fileName: f,
        filePath: p,
        size: stat.size,
        createdAt: stat.birthtime.toISOString(),
        modifiedAt: stat.mtime.toISOString(),
      };
    }).sort((a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt));
  } catch {
    return [];
  }
});

// Delete a recording
ipcMain.handle('delete-recording', async (event, fileName) => {
  const filePath = path.join(RECORDINGS_DIR, fileName);
  try {
    fs.unlinkSync(filePath);
    return true;
  } catch {
    return false;
  }
});

// Open file in explorer
ipcMain.handle('open-in-explorer', async (event, filePath) => {
  shell.showItemInFolder(filePath);
});

// Show save dialog for export
ipcMain.handle('show-save-dialog', async (event, { defaultName }) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: path.join(RECORDINGS_DIR, defaultName),
    filters: [{ name: 'Video', extensions: ['webm', 'mp4'] }],
  });
  return result;
});

// Write exported file
ipcMain.handle('write-file', async (event, { filePath, buffer }) => {
  fs.writeFileSync(filePath, Buffer.from(buffer));
  return filePath;
});

// Get recordings directory
ipcMain.handle('get-recordings-dir', async () => {
  ensureDir(RECORDINGS_DIR);
  return RECORDINGS_DIR;
});

// Get screen/window sources via desktopCapturer
ipcMain.handle('get-sources', async (event, options) => {
  try {
    const sources = await desktopCapturer.getSources({
      types: options?.types || ['screen', 'window'],
      thumbnailSize: { width: 320, height: 200 },
      fetchWindowIcons: true,
    });
    return sources.map(s => ({
      id: s.id,
      name: s.name,
      appIcon: s.appIcon?.toDataURL(),
      thumbnail: s.thumbnail?.toDataURL(),
      display_id: s.display_id || '',
    }));
  } catch (e) {
    return { error: e.message };
  }
});

// Read file as data URL for playback
ipcMain.handle('read-file-data-url', async (event, filePath) => {
  try {
    const data = fs.readFileSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mime = ext === '.mp4' ? 'video/mp4' : 'video/webm';
    return `data:${mime};base64,${data.toString('base64')}`;
  } catch { return null; }
});
